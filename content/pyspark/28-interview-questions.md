---
title: "PySpark Interview Questions (With Code Answers)"
description: "Prepare for data engineering interviews: core PySpark questions, Spark 4 topics (AQE, Spark Connect, ANSI mode) and scenario questions, with runnable code answers."
order: 28
module: "interview-prep"
module_title: "Interview Prep & Next Steps"
tags: ["pyspark", "interview questions", "data engineer", "career", "reference"]
prev_slug: "production-pyspark"
next_slug: "performance-tuning-cheatsheet"
---

# PySpark Interview Questions

## What You'll Learn
- Short, accurate answers to the core PySpark questions, with code
- The Spark 4-era topics interviewers now probe: AQE, Spark Connect, ANSI mode, table formats
- How to answer scenario questions ("this job got slow, what do you do?")
- Which lesson covers each topic in depth

A good interview answer is two or three sentences, one example, and the trade-off. The answers below follow that shape. The code uses the employee table from Lesson 10:

```python
from pyspark.sql import SparkSession
import pyspark.sql.functions as F
from pyspark.sql.functions import col
from pyspark.sql.window import Window

spark = SparkSession.builder.appName("Interview").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

df = spark.createDataFrame([
    ("Alice", "Engineering", 120000), ("Bob", "Marketing", 95000),
    ("Charlie", "Engineering", 130000), ("Diana", "Sales", 88000),
    ("Eve", "Marketing", 92000), ("Frank", "Engineering", 145000),
    ("Grace", "Sales", 97000), ("Henry", "Marketing", 105000),
], ["name", "department", "salary"])
```

## Core Questions

### 1. What is PySpark and how does it differ from pandas?

PySpark is the Python API for Apache Spark, a distributed engine that runs on the JVM. pandas works in one machine's memory and runs each step immediately; Spark DataFrames are immutable, lazily evaluated and split across executors. If the data fits comfortably on one machine, pandas, Polars or DuckDB are usually simpler and faster; Spark pays off when it doesn't, or when the platform is already Spark. *(Lessons 1–2)*

### 2. What is a SparkSession?

The entry point for DataFrames, SQL and configuration. `getOrCreate()` returns the existing session if there is one, so libraries and notebooks don't create duplicates.

```python
spark = SparkSession.builder.appName("MyApp").getOrCreate()
print(spark.version)
```

### Expected Output
```
4.3.0
```

*(Lesson 4)*

### 3. `filter()` vs `where()`?

No difference: `where()` is an alias of `filter()` and both produce the same plan. *(Lesson 8)*

### 4. How do you handle nulls?

```python
df.dropna(subset=["salary"])                       # drop rows with a null salary
df.fillna({"salary": 0, "department": "Unknown"})  # fill per column
df.filter(col("salary").isNull())                  # find them
```

Use `isNull()`, never `== None`: comparing with null gives null, so the filter matches nothing. With ANSI mode on (Spark 4 default), also know `try_cast` for dirty strings (question 20). *(Lesson 11)*

### 5. What join types exist?

Inner, left, right, full outer, left semi (left rows that have a match, left columns only), left anti (left rows with no match) and cross.

```python
depts = spark.createDataFrame([("Engineering", "Bangalore"), ("Sales", "Chennai")], ["department", "office"])
print(df.join(depts, on="department", how="left_anti").select("name").count())
```

### Expected Output
```
3
```

The three Marketing employees have no office row. *(Lesson 15)*

### 6. What is lazy evaluation, and transformations vs actions?

Transformations (`filter`, `select`, `join`, `groupBy`) only add steps to a plan. Actions (`show`, `count`, `collect`, `write`) run it. Waiting lets the Catalyst optimizer see the whole query before running anything. Each action re-runs the plan from the source unless the data is cached. *(Lesson 18)*

### 7. What is a partition, and how many are there?

A partition is a chunk of rows processed by one task. File reads pack data into partitions of up to `spark.sql.files.maxPartitionBytes` (128 MB), combining small files. After a shuffle, Spark starts from `spark.sql.shuffle.partitions` (200), and AQE then merges small ones toward `spark.sql.adaptive.advisoryPartitionSizeInBytes` (64 MB). A sensible target is roughly 64–200 MB per partition: much bigger risks spills and out-of-memory errors. *(Lesson 19)*

### 8. What is a shuffle, and why is it expensive?

Moving rows between executors so equal keys meet, caused by `groupBy`, joins (except broadcast joins), `distinct`, `orderBy` and `repartition`. It costs disk writes, network transfer and serialization, and it ends a stage. *(Lesson 20)*

### 9. Narrow vs wide transformations?

Narrow (`filter`, `select`, `withColumn`) work within each partition. Wide (`groupBy`, `join`, `orderBy`) need rows from many partitions, so they shuffle and start a new stage. *(Lesson 20)*

### 10. `repartition()` vs `coalesce()`?

`repartition(n)` shuffles into n roughly equal partitions (up or down, optionally by column). `coalesce(n)` only merges existing partitions, without a shuffle, so it can only go down and may be uneven. *(Lesson 22)*

### 11. What is a broadcast join?

The small table is copied to every executor, so the large table isn't shuffled. Spark does it automatically below `spark.sql.autoBroadcastJoinThreshold` (10 MB), AQE can switch to it at runtime, and `broadcast(df)` forces it. *(Lesson 25)*

### 12. What are window functions?

Calculations over rows related to the current row, without collapsing them like `groupBy` does: rankings, running totals, differences from the group average.

```python
by_dept = Window.partitionBy("department").orderBy(col("salary").desc())
df.withColumn("rank", F.rank().over(by_dept)).filter(col("rank") == 1).orderBy("department").show()
```

### Expected Output
```
+-----+-----------+------+----+
| name| department|salary|rank|
+-----+-----------+------+----+
|Frank|Engineering|145000|   1|
|Henry|  Marketing|105000|   1|
|Grace|      Sales| 97000|   1|
+-----+-----------+------+----+
```

*(Lesson 10)*

### 13. What does the Catalyst optimizer do?

It turns your query into a logical plan, optimizes it with rules (predicate pushdown, column pruning, constant folding), then picks a physical plan. Cost-based join reordering exists but is off by default and needs table statistics from `ANALYZE TABLE`. Python UDFs are opaque to it. *(Lesson 21)*

### 14. Why are Python UDFs slower than built-in functions?

Rows have to leave the JVM, go to a Python worker and come back, and Catalyst can't optimize inside the function. Since Spark 4.2, regular Python UDFs use Arrow batches by default ([upgrade guide](https://spark.apache.org/docs/latest/api/python/migration_guide/pyspark_upgrade.html)), which cuts the transfer cost but not the Python execution or the lost optimization. Order of preference: built-in function, then a SQL UDF (stays in the JVM, since 4.0), then `pandas_udf` (vectorized), then plain `udf`. *(Lesson 17)*

### 15. `cache()` vs `persist()`?

`cache()` uses the default storage level; `persist(level)` lets you choose one. For DataFrames the default is `MEMORY_AND_DISK_DESER` (shown below as *Disk Memory Deserialized*). PySpark has no `MEMORY_ONLY_SER`-style levels: the [RDD guide](https://spark.apache.org/docs/latest/rdd-programming-guide.html) notes that Python objects are always stored serialized.

```python
from pyspark import StorageLevel

cached = df.cache()
print(cached.storageLevel)
print(df.select("name").persist(StorageLevel.DISK_ONLY).storageLevel)
```

### Expected Output
```
Disk Memory Deserialized 1x Replicated
Disk Serialized 1x Replicated
```

Cache only what is expensive *and* reused, and `unpersist()` when done. *(Lesson 24)*

### 16. Job → stage → task?

Each action starts one or more jobs. A job splits into stages at shuffle boundaries. Each stage runs one task per partition on executor cores. With AQE, a job can gain or lose stages as it re-plans. *(Lesson 5)*

### 17. How do you submit a PySpark application?

```bash
spark-submit --master yarn --deploy-mode cluster \
    --executor-memory 4g --executor-cores 4 --num-executors 10 \
    daily_etl.py --date 2026-12-01
```

`cluster` mode for scheduled jobs, so the driver doesn't depend on the submitting machine. *(Lesson 27)*

## Spark 4-Era Questions

### 18. What is Adaptive Query Execution (AQE)?

Re-planning during execution, using real statistics from finished shuffle stages. It merges small shuffle partitions, switches sort-merge joins to broadcast joins when one side turns out small, and splits skewed join partitions. It has been on by default since Spark 3.2:

```python
print(spark.conf.get("spark.sql.adaptive.enabled"))
```

### Expected Output
```
true
```

In `explain()`, look for `AdaptiveSparkPlan isFinalPlan=true` after the query has run. *(Lessons 18, 25, 26)*

### 19. What is Spark Connect?

A client-server mode (since Spark 3.4): your Python process sends unresolved plans over gRPC to a remote Spark server and gets Arrow batches back. You connect with `SparkSession.builder.remote("sc://host")`, or install only the light `pyspark-client` package. Per the [Spark Connect overview](https://spark.apache.org/docs/latest/spark-connect-overview.html), RDDs and `SparkContext` aren't available, so `spark.sparkContext.setLogLevel(...)` and `df.rdd` fail. Databricks serverless and Free Edition run this way.

```python
# not-run: needs a running Spark Connect server
spark = SparkSession.builder.remote("sc://localhost:15002").getOrCreate()
```

### 20. What changed with ANSI mode in Spark 4?

`spark.sql.ansi.enabled` is `true` by default since 4.0. Invalid casts and arithmetic overflow now raise errors instead of silently returning null or wrapping around. The `try_*` functions keep the old tolerant behaviour where you want it:

```python
dirty = spark.createDataFrame([("42",), ("n/a",)], ["raw"])
dirty.select("raw", F.expr("try_cast(raw AS INT)").alias("as_int")).show()

try:
    dirty.select(col("raw").cast("int")).collect()
except Exception as e:
    print(type(e).__name__)
    print(str(e).split(". ")[0])
```

### Expected Output
```
+---+------+
|raw|as_int|
+---+------+
| 42|    42|
|n/a|  NULL|
+---+------+

NumberFormatException
[CAST_INVALID_INPUT] The value 'n/a' of the type "STRING" cannot be cast to "INT" because it is malformed
```

Fix the data or use `try_cast`; don't switch ANSI off globally to make an error go away. *(Lesson 11; [ANSI compliance](https://spark.apache.org/docs/latest/sql-ref-ansi-compliance.html))*

### 21. Why Delta Lake or Apache Iceberg instead of plain Parquet?

They add a transaction log on top of Parquet files: atomic commits (readers never see half a write), `MERGE` for upserts, schema enforcement and evolution, and time travel. Plain Parquet overwrites delete files first, so a failed job can leave a gap. *(Lessons 23, 27, 30)*

### 22. What is Structured Streaming?

The DataFrame API on unbounded data. Spark runs the query as a series of small incremental batches, tracks progress in a checkpoint folder, and can recover after a failure. Key terms: output modes (append, update, complete), watermarks for late data, and triggers. *(Lesson 30)*

### 23. Executors keep dying with out-of-memory errors. What do you check?

Two kinds. **JVM heap** errors (`OutOfMemoryError`): too much data per task, so use smaller partitions, fix skew, avoid huge broadcasts. **Container killed for exceeding memory limits**: off-heap use, often Python workers, ran past the overhead allowance, which defaults to 10% of executor memory (minimum 384 MB, per the [configuration guide](https://spark.apache.org/docs/latest/configuration.html)). Raise `spark.executor.memoryOverhead` or give each executor fewer cores. Also: never `collect()` a big DataFrame to the driver.

### 24. What is dynamic allocation?

Spark adds executors when tasks queue up and removes idle ones. It's off by default in open-source Spark (`spark.dynamicAllocation.enabled`) and needs either an external shuffle service or shuffle tracking, so shuffle files aren't lost when an executor is removed. Managed platforms usually handle this for you.

## Scenario Questions

Many interviews include questions like these, where the interviewer describes a situation and listens to how you reason. Lead with measuring, then the fix.

### S1. A daily job went from 20 minutes to 2 hours. The code didn't change.

Ask what did change: data volume, a skewed key, a small table that grew past the broadcast threshold, or the cluster. Then open the Spark UI: find the slowest stage, compare max and median task time (skew), check shuffle and spill sizes, and run `explain()` to see whether a `BroadcastHashJoin` became a `SortMergeJoin`. Fix the cause you found, not all of them.

### S2. A join of 2 billion orders with 50 million customers has one task running for an hour.

Classic skew. Check the key distribution (`groupBy(key).count()` ordered descending). AQE's skew join should split the partition if it's over 5× the median and 256 MB; confirm with `SortMergeJoin(skew=true)` in the final plan. If AQE doesn't catch it, salt the hot keys, or split them off and handle them separately. If the hot key is a null or a placeholder like `"UNKNOWN"`, filter it out. *(Lesson 26)*

### S3. After moving from Spark 3.5 to Spark 4, a job fails with `CAST_INVALID_INPUT`.

ANSI mode is now on, and a column has values that can't be cast, such as `"n/a"` in a number column. Find the bad values, then use `try_cast` (returns null) where nulls are acceptable, or clean the data upstream. Turning `spark.sql.ansi.enabled` off hides the problem everywhere.

### S4. A notebook works on a classic cluster but fails on serverless with an error about `sparkContext`.

Serverless runs on Spark Connect, where `SparkContext` and RDDs don't exist. Replace `sc.parallelize` with `spark.createDataFrame`, drop `setLogLevel`, and replace RDD code with DataFrame code.

## Common Mistakes

- **Reciting definitions without an example.** Name the plan node you'd look for, a config's default, or a time you used it.
- **Quoting pre-AQE rules.** "Always set shuffle partitions to 2–3× your cores" and "every join shuffles" are out of date. Say what AQE does, then when you'd still tune by hand.
- **Not mentioning the Spark UI and `explain()`.** For any performance question, measuring first is the answer interviewers look for.
- **Saying "I'd use a UDF".** Mention the built-in function first, then a SQL UDF or `pandas_udf` if there isn't one.

## Key Takeaways

- Know the core model cold: lazy evaluation, partitions, shuffles, stages, joins.
- Spark 4 changed defaults that matter in interviews: ANSI mode on, Arrow-optimized Python UDFs (4.2), and AQE everywhere.
- Know what Spark Connect removes (RDDs, `SparkContext`), because serverless platforms use it.
- For scenarios, measure first (Spark UI, `explain()`, key counts), then fix the specific cause.
- Every answer here links back to a lesson; reread that lesson for the depth behind it.

## Next Lesson

For a one-page reference to keep open at work, see **Lesson 29: Performance Tuning Cheat Sheet**.
