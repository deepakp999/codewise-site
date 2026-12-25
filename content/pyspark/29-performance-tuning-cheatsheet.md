---
title: "PySpark Performance Tuning Cheat Sheet"
description: "A one-page PySpark tuning reference for Spark 4: the AQE-era defaults, join and partition rules, caching, UDFs, skew, and which settings go in spark-submit vs spark.conf.set."
order: 29
module: "interview-prep"
module_title: "Interview Prep & Next Steps"
tags: ["pyspark", "performance", "optimization", "cheat sheet", "AQE", "reference"]
prev_slug: "interview-questions"
next_slug: "where-to-go-next"
---

# PySpark Performance Tuning Cheat Sheet

## What This Page Is

A one-page reference, not a lesson. Come back to it when a job is slow. Each rule points to the lesson that explains it. Defaults are for Spark 4.3 and come from the [performance tuning guide](https://spark.apache.org/docs/latest/sql-performance-tuning.html) and the [configuration guide](https://spark.apache.org/docs/latest/configuration.html).

The big change from older cheat sheets: **Adaptive Query Execution (AQE) is on by default** (since Spark 3.2). It already does much of what people used to tune by hand, so the first rule is to check what Spark is doing before changing settings.

## Where Settings Go

Spark has two kinds of settings, and mixing them up is a common tuning mistake.

**Launch-time settings** (memory, cores, executors, serializer) size the JVMs. They must be set *before* the session starts: on the `spark-submit` command line, in `spark-defaults.conf`, or in the builder of a brand-new session.

```bash
spark-submit \
    --driver-memory 2g \
    --executor-memory 4g \
    --executor-cores 4 \
    --conf spark.executor.memoryOverhead=1g \
    --conf spark.dynamicAllocation.enabled=true \
    my_job.py
```

```python
from pyspark.sql import SparkSession
import pyspark.sql.functions as F

# The builder works too, but only when it creates the session.
# On a cluster, prefer spark-submit so the code doesn't override ops' settings.
spark = (SparkSession.builder
         .appName("TuningCheatSheet")
         .config("spark.executor.memory", "4g")
         .config("spark.executor.cores", "4")
         .getOrCreate())
spark.sparkContext.setLogLevel("ERROR")
```

**Runtime SQL settings** (`spark.sql.*`) can be changed on a running session with `spark.conf.set`. Trying that with a launch-time setting fails:

```python
spark.conf.set("spark.sql.shuffle.partitions", "64")        # fine: runtime SQL setting
print(spark.conf.get("spark.sql.shuffle.partitions"))

for key, value in [("spark.executor.memory", "8g"),
                   ("spark.serializer", "org.apache.spark.serializer.KryoSerializer")]:
    try:
        spark.conf.set(key, value)
    except Exception as e:
        print(str(e).split(" SQLSTATE")[0])

spark.conf.unset("spark.sql.shuffle.partitions")            # back to the default
```

### Expected Output
```
64
[CANNOT_MODIFY_CONFIG] Cannot modify the value of the Spark config: "spark.executor.memory".
See also 'https://spark.apache.org/docs/latest/sql-migration-guide.html#ddl-statements'.
[CANNOT_MODIFY_CONFIG] Cannot modify the value of the Spark config: "spark.serializer".
See also 'https://spark.apache.org/docs/latest/sql-migration-guide.html#ddl-statements'.
```

Settings in code win over `spark-submit --conf`, which win over `spark-defaults.conf`. Serverless platforms (Databricks serverless, Free Edition) allow only a short list of runtime settings ([serverless limitations](https://docs.databricks.com/aws/en/compute/serverless/limitations)).

## The Defaults You Already Get

```python
for key in [
    "spark.sql.adaptive.enabled",
    "spark.sql.adaptive.coalescePartitions.enabled",
    "spark.sql.adaptive.advisoryPartitionSizeInBytes",
    "spark.sql.adaptive.skewJoin.enabled",
    "spark.sql.autoBroadcastJoinThreshold",
    "spark.sql.shuffle.partitions",
    "spark.sql.files.maxPartitionBytes",
    "spark.sql.ansi.enabled",
    "spark.sql.execution.arrow.pyspark.enabled",
    "spark.sql.execution.pythonUDF.arrow.enabled",
]:
    print(f"{key} = {spark.conf.get(key)}")
```

### Expected Output
```
spark.sql.adaptive.enabled = true
spark.sql.adaptive.coalescePartitions.enabled = true
spark.sql.adaptive.advisoryPartitionSizeInBytes = 67108864b
spark.sql.adaptive.skewJoin.enabled = true
spark.sql.autoBroadcastJoinThreshold = 10485760b
spark.sql.shuffle.partitions = 200
spark.sql.files.maxPartitionBytes = 134217728b
spark.sql.ansi.enabled = true
spark.sql.execution.arrow.pyspark.enabled = true
spark.sql.execution.pythonUDF.arrow.enabled = true
```

What that means in practice:

| Setting | Default | What it does for you |
|---|---|---|
| AQE | on | Re-plans the query using real shuffle sizes |
| Coalesce partitions | on | Merges the 200 initial shuffle partitions into fewer, toward 64 MB each |
| Skew join | on | Splits a sort-merge join partition that is > 5× the median and > 256 MB |
| Auto-broadcast | 10 MB | Broadcasts join sides under 10 MB; AQE can also switch at runtime |
| File partitions | 128 MB | Packs files into read partitions of up to 128 MB, combining small files |
| ANSI mode | on (since 4.0) | Bad casts and overflows raise errors instead of returning null |
| Arrow for pandas and Python UDFs | on (since 4.2) | Faster `toPandas()`, `createDataFrame(pandas_df)` and Python UDFs ([upgrade guide](https://spark.apache.org/docs/latest/api/python/migration_guide/pyspark_upgrade.html)) |

Don't paste `spark.sql.adaptive.enabled=true` into every job: it's already on.

## Rule 1: Do Less Shuffling (Lesson 20)

- **One `agg()` for several aggregations.** `groupBy("dept").agg(F.count("*"), F.avg("salary"))` is one shuffle; two separate queries are two.
- **Sort only at the end, and only if a consumer needs it.** `orderBy` is a full shuffle.
- **Don't `repartition()` "just in case".** Each call is a shuffle. AQE already sizes shuffle partitions.
- **Filters and column selection:** Catalyst pushes them down for you in DataFrame code (Lesson 21). They matter most around things it can't see through: UDFs, `cache()`d DataFrames, and RDD code.

## Rule 2: Get the Right Join (Lesson 25)

```python
from pyspark.sql.functions import broadcast
# result = large_df.join(broadcast(small_df), on="key")
```

- Read `explain()`: `BroadcastHashJoin` = no shuffle of the big side; `SortMergeJoin` with `Exchange` on both sides = shuffle join.
- Tables built from Python lists or RDDs have no size estimate, so they don't auto-broadcast at planning time. Add `broadcast()` when you know they're small.
- Raising `spark.sql.autoBroadcastJoinThreshold` is a runtime setting; keep forced broadcasts to tables that fit easily in executor memory.

## Rule 3: Let AQE Size Partitions (Lessons 19, 22)

- **Leave `spark.sql.shuffle.partitions` at 200 unless you have a reason.** AQE coalesces it. On very large jobs, raise the *initial* number so AQE has room to merge down.
- **Target roughly 64–200 MB per partition.** Much larger risks spills and out-of-memory errors.
- **On busy shared clusters**, the guide suggests setting `spark.sql.adaptive.coalescePartitions.parallelismFirst=false`, so AQE respects the 64 MB advisory size instead of maximizing parallelism.
- **Too many small output files?** Use the `REBALANCE` hint (or `df.coalesce(n)`) before writing, and the `maxRecordsPerFile` write option to cap file size. As the output below shows, with the default `parallelismFirst=true` AQE keeps as many files as there are cores (4 on the machine used here); with `false` it packs them toward 64 MB, giving 1 file for this small table.

```python
import os

df = spark.range(1_000_000).withColumn("bucket", F.col("id") % 10)
print(df.rdd.getNumPartitions())            # classic Spark only; no .rdd on Spark Connect

def files_written(path):
    return len([f for f in os.listdir(path) if f.endswith(".parquet")])

df.hint("rebalance").write.mode("overwrite").parquet("out/rebalanced")
print("default:", files_written("out/rebalanced"))

spark.conf.set("spark.sql.adaptive.coalescePartitions.parallelismFirst", "false")
df.hint("rebalance").write.mode("overwrite").parquet("out/rebalanced")
print("parallelismFirst=false:", files_written("out/rebalanced"))
spark.conf.unset("spark.sql.adaptive.coalescePartitions.parallelismFirst")
```

### Expected Output
```
4
default: 4
parallelismFirst=false: 1
```

## Rule 4: Cache Only What's Reused (Lesson 24)

```python
expensive = df.groupBy("bucket").count().cache()
expensive.count()       # materialize once
# ... use `expensive` several times ...
expensive.unpersist()   # free the memory
```

Cache when a DataFrame is expensive **and** used more than once. Don't cache one-off results or tables bigger than the cluster's memory. The DataFrame default is `MEMORY_AND_DISK_DESER`. On Databricks serverless, `cache()` needs a recent environment version and `CACHE TABLE` isn't supported.

## Rule 5: Prefer Built-in Functions (Lesson 17)

```python
emails = spark.createDataFrame([("alice@meridian.com",), ("bob@techmart.in",)], ["email"])
emails.withColumn("domain", F.split_part("email", F.lit("@"), F.lit(2))).show()
```

### Expected Output
```
+------------------+------------+
|             email|      domain|
+------------------+------------+
|alice@meridian.com|meridian.com|
|   bob@techmart.in| techmart.in|
+------------------+------------+
```

Order of preference: built-in function → SQL UDF → `pandas_udf` (vectorized) → plain `udf`. Since Spark 4.2, plain Python UDFs use Arrow batches by default, which makes them faster than before, but they still run Python per row and hide the logic from Catalyst.

## Rule 6: Use Columnar Formats (Lessons 12, 23)

- **Parquet** for files, and **Delta Lake** or **Apache Iceberg** for tables you update (atomic writes, `MERGE`, time travel).
- CSV and JSON only at the edges: ingesting from or exporting to other systems.
- `partitionBy` on low-cardinality columns you filter by (date, country), never on IDs.

## Rule 7: Give Schemas Explicitly (Lesson 7)

`inferSchema=True` reads the data an extra time to guess types, and may guess wrong. A schema string skips that pass:

```python
# spark.read.csv("data.csv", header=True, schema="id INT, name STRING, salary DOUBLE, hire_date DATE")
```

## Rule 8: Handle Skew (Lesson 26)

- Measure first: `groupBy(key).count()` ordered descending, and max vs median task time in the Spark UI.
- Joins: AQE's skew join is on by default; confirm `SortMergeJoin(skew=true)` in the final plan.
- Built-in aggregations (`sum`, `count`, `avg`) pre-aggregate before the shuffle, so they rarely need help.
- Top-N windows (`row_number() <= N`): Spark already trims each key before the shuffle (`WindowGroupLimit` in the plan).
- Other windows, `collect_list`, per-group Python, or joins AQE doesn't catch: split the hot key off, or salt it where the work can be combined in pieces.

## Debugging Checklist

When a job is slow:

1. **Open the Spark UI** (`http://localhost:4040` locally; on Databricks serverless use the query profile, since there's no Spark UI).
2. **Find the slowest stage.** Is it a shuffle stage?
3. **Compare max vs median task time.** A big gap means skew.
4. **Check shuffle read/write and spill sizes.** Spill means partitions are too big for memory.
5. **Run `explain()` after the query has run** (`isFinalPlan=true`): which join did AQE end up with?
6. **Look for Python UDFs** (`BatchEvalPython` or `ArrowEvalPython` in the plan): can a built-in replace them?
7. **Look for recomputation:** is an expensive DataFrame used several times without `cache()`?
8. **Only then change settings**, one at a time, and measure again.

## Next Lesson

You've gone from zero to production PySpark. In **Lesson 30: Where to Go Next**, we map out what to learn next: Structured Streaming, table formats, cloud platforms and certifications.
