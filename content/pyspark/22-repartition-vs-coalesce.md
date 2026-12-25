---
title: "Repartition vs Coalesce — When to Use Which"
description: "Compare repartition, coalesce and repartitionByRange in PySpark with real partition counts, and control output file counts with REBALANCE and maxRecordsPerFile."
order: 22
module: "spark-internals"
module_title: "Spark Internals"
tags: ["pyspark", "repartition", "coalesce", "repartitionByRange", "rebalance", "small files", "intermediate"]
prev_slug: "catalyst-optimizer"
next_slug: "etl-pipeline"
---

# Repartition vs Coalesce — When to Use Which

## What You'll Learn
- What `repartition` and `coalesce` actually do, measured on real partitions
- The hidden cost of `coalesce(1)`: it can shrink the work *before* it, too
- Repartitioning by column and by range
- How to control the number and size of output files with `REBALANCE` and `maxRecordsPerFile`

Lesson 19 covered where partition counts come from. This lesson is about changing them on purpose.

## The One-Line Answer

- **`repartition(n)`**: a full shuffle into exactly `n` evenly filled partitions. It can increase or decrease the count.
- **`coalesce(n)`**: merges existing partitions without a shuffle. It can only decrease the count, and the result is only as even as the input.

```python
import glob
import json
import urllib.request
from pyspark.sql import SparkSession
from pyspark.sql.functions import col, spark_partition_id, count, min as spark_min, max as spark_max

spark = SparkSession.builder.appName("RepartitionVsCoalesce").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

data = [(i, f"user_{i}", i * 10, f"dept_{i % 3}") for i in range(1000)]
df = spark.createDataFrame(data, ["id", "name", "score", "department"])

def rows_per_partition(frame):
    # glom() turns each partition into a list, so empty partitions show up as 0
    return frame.rdd.glom().map(len).collect()

print("Partitions:", df.rdd.getNumPartitions(), rows_per_partition(df))
```

### Expected Output
```
Partitions: 4 [250, 250, 250, 250]
```

(4 partitions because this ran on a 4-core machine; see Lesson 19.)

## Repartition and Coalesce Side by Side

```python
print("repartition(2): ", rows_per_partition(df.repartition(2)))
print("repartition(8): ", rows_per_partition(df.repartition(8)))
print("coalesce(2):    ", rows_per_partition(df.coalesce(2)))
print("coalesce(16) gives", df.coalesce(16).rdd.getNumPartitions(), "partitions")
```

### Expected Output
```
repartition(2):  [500, 500]
repartition(8):  [125, 125, 126, 126, 124, 124, 125, 125]
coalesce(2):     [500, 500]
coalesce(16) gives 4 partitions
```

- `repartition` spreads rows round-robin, so partitions come out even.
- `coalesce(2)` merged pairs of neighbouring partitions. Here the input was even, so the output is even too.
- `coalesce(16)` silently stays at 4: it can't add partitions.

In a plan, the difference is the `Exchange`:

```python
df.repartition(2).explain()
df.coalesce(2).explain()
```

### Expected Output
```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- Exchange RoundRobinPartitioning(2), REPARTITION_BY_NUM, [plan_id=64]
   +- Scan ExistingRDD[id#0L,name#1,score#2L,department#3]


== Physical Plan ==
Coalesce 2
+- *(1) Scan ExistingRDD[id#0L,name#1,score#2L,department#3]
```

## When Coalesce Gives Uneven Partitions

Coalesce only glues neighbours together. After a filter that empties some partitions, that shows. `spark.range` with 4 partitions puts ids 0–249 in the first, 250–499 in the second, and so on:

```python
ids = spark.range(0, 1000, numPartitions=4)
kept = ids.filter((col("id") < 100) | (col("id") >= 750))

print("After filter: ", rows_per_partition(kept))
print("coalesce(2):  ", rows_per_partition(kept.coalesce(2)))
print("repartition(2):", rows_per_partition(kept.repartition(2)))
```

### Expected Output
```
After filter:  [100, 0, 0, 250]
coalesce(2):   [100, 250]
repartition(2): [175, 175]
```

Two partitions were left empty by the filter. `coalesce(2)` merged neighbours and got one partition with 100 rows and one with 250. `repartition(2)` paid for a shuffle and got 175 each. On real data that difference decides whether all tasks finish together or one straggler holds up the stage.

## The Hidden Cost of coalesce(1)

`coalesce` is a narrow transformation, so Spark puts it into the *same stage* as the work before it. `coalesce(1)` then means that whole stage runs as one task. `repartition(1)` adds a shuffle, so the earlier work keeps its parallelism and only the final step is single-threaded. We can count tasks per stage with the Spark UI's REST API (this works locally, not on Spark Connect or Databricks serverless):

```python
sc = spark.sparkContext

def tasks_per_new_stage(action):
    url = f"{sc.uiWebUrl}/api/v1/applications/{sc.applicationId}/stages"
    seen = {s["stageId"] for s in json.load(urllib.request.urlopen(url))}
    action()
    stages = json.load(urllib.request.urlopen(url))
    return sorted((s["stageId"], s["numTasks"]) for s in stages
                  if s["stageId"] not in seen and s["status"] != "SKIPPED")

big = spark.range(0, 2_000_000, numPartitions=8).withColumn("square", col("id") * col("id"))

print("coalesce(1):   ", tasks_per_new_stage(lambda: big.coalesce(1).write.mode("overwrite").parquet("data/squares_c")))
print("repartition(1):", tasks_per_new_stage(lambda: big.repartition(1).write.mode("overwrite").parquet("data/squares_r")))
```

### Expected Output
```
coalesce(1):    [(13, 1)]
repartition(1): [(14, 8), (16, 1)]
```

Each pair is `(stage id, number of tasks)`, leaving out stages Spark skipped because it could reuse earlier shuffle output. With `coalesce(1)` the computation and the write ran in one stage with a single task. With `repartition(1)` the 8 partitions were computed in parallel by 8 tasks, then shuffled into one task for the write. If the work before the write is heavy, prefer `repartition(1)`, or better, ask whether you need a single file at all.

## Repartitioning by Column

`repartition("department")` hash-partitions by a column, so all rows with the same value end up in the same partition. Its most useful job is before a partitioned write:

```python
def files(path):
    return len(glob.glob(f"{path}/**/part-*.parquet", recursive=True))

df.write.mode("overwrite").partitionBy("department").parquet("data/users_by_dept")
print("partitionBy only:              ", files("data/users_by_dept"), "files")

df.repartition("department").write.mode("overwrite").partitionBy("department").parquet("data/users_by_dept_r")
print("repartition + partitionBy:     ", files("data/users_by_dept_r"), "files")
```

### Expected Output
```
partitionBy only:               12 files
repartition + partitionBy:      3 files
```

Without the repartition, each of the 4 input partitions wrote its own file into each of the 3 folders: 12 files. With it, each department's rows sit in one partition: one file per folder. On a real table with 200 input partitions and 365 date folders, that's the difference between 73,000 files and 365.

## Repartitioning by Range

`repartitionByRange(n, col)` sorts rows into `n` partitions that each cover a range of values:

```python
by_range = df.repartitionByRange(4, "score")
by_range.groupBy(spark_partition_id().alias("partition")) \
    .agg(spark_min("score").alias("min_score"), spark_max("score").alias("max_score"), count("*").alias("rows")) \
    .orderBy("partition").show()
```

### Expected Output
```
+---------+---------+---------+----+
|partition|min_score|max_score|rows|
+---------+---------+---------+----+
|        0|        0|     2490| 250|
|        1|     2500|     4990| 250|
|        2|     5000|     7490| 250|
|        3|     7500|     9990| 250|
+---------+---------+---------+----+
```

Each partition holds a contiguous slice of scores. Writing data this way clusters similar values in the same files, so the min/max statistics in each Parquet file are narrow and filter pushdown (Lesson 21) can skip more files. Spark picks the range boundaries by sampling, so on real data the counts are close to equal but not exact.

## Controlling Output Files

Each partition you write becomes at least one file. Three tools control that:

```python
df.write.mode("overwrite").parquet("data/out_plain")
print("plain write:          ", files("data/out_plain"))

df.coalesce(1).write.mode("overwrite").parquet("data/out_one")
print("coalesce(1):          ", files("data/out_one"))

df.hint("rebalance").write.mode("overwrite").parquet("data/out_rebalance")
print("REBALANCE hint:       ", files("data/out_rebalance"))

df.coalesce(1).write.mode("overwrite").option("maxRecordsPerFile", 300).parquet("data/out_capped")
print("maxRecordsPerFile=300:", files("data/out_capped"))
```

### Expected Output
```
plain write:           4
coalesce(1):           1
REBALANCE hint:        1
maxRecordsPerFile=300: 4
```

- **`REBALANCE`** (`df.hint("rebalance")`, or `/*+ REBALANCE */` in SQL) asks for a shuffle whose partition sizes AQE then evens out toward its target size (64 MB by default), splitting big ones and merging small ones. It's the modern answer to "not too many, not too few files", and it works only with AQE on ([performance tuning guide](https://spark.apache.org/docs/latest/sql-performance-tuning.html)). Our 1,000 rows fit in one file. `REBALANCE(department)` does the same while keeping each department together, like `repartition("department")`.
- **`maxRecordsPerFile`** caps rows per file, so one huge partition is written as several files: 1,000 rows at 300 per file gave 4.
- **`coalesce(n)`** is fine for small results, with the cost described above.

## The Decision Matrix

```
Situation                                   Use
──────────────────────────────────────────  ───────────────────────────────
Fewer partitions, data already even         coalesce(n)
Fewer partitions after a filter emptied     repartition(n)
  some, or heavy work before a single file  
More partitions for parallelism             repartition(n)
One file per folder in a partitioned write  repartition(col) or REBALANCE(col)
Sensibly sized output files                 REBALANCE hint, maxRecordsPerFile
Files clustered by value for pruning        repartitionByRange(n, col)
Small final result as one file              coalesce(1)
```

## Common Mistakes

- **`coalesce(1)` on big data.** It funnels everything, often including the work before it, into one task.
- **`repartition` when `coalesce` would do.** Going from 200 even partitions to 50, `coalesce` avoids a shuffle.
- **`coalesce` after a filter that emptied most partitions.** You keep the unevenness; `repartition` fixes it.
- **Shrinking `spark.sql.shuffle.partitions` to get fewer files.** With AQE on, small shuffles are already coalesced (Lesson 19). Use `REBALANCE` or `coalesce` on the DataFrame you write instead.

## Practice

**1.** Repartition `df` by `department` and show how many rows each partition holds. Why are there fewer than 200 partitions with data?

<details><summary>Show answer</summary>

```python
print(rows_per_partition(df.repartition("department")))
```

```
[1000]
```

There are only 3 departments, and AQE coalesced the shuffle's small partitions; all three departments fit in one.

</details>

**2.** Write `df` with `partitionBy("department")` using the SQL `REBALANCE(department)` hint, and count the files.

<details><summary>Show answer</summary>

```python
df.createOrReplaceTempView("users")
spark.sql("SELECT /*+ REBALANCE(department) */ * FROM users") \
    .write.mode("overwrite").partitionBy("department").parquet("data/users_rebalanced")
print(files("data/users_rebalanced"), "files")
```

```
3 files
```

One file per department folder.

</details>

**3.** Write `df` so that no file holds more than 400 rows, using all 4 partitions, and count the files. Why that number?

<details><summary>Show answer</summary>

```python
df.write.mode("overwrite").option("maxRecordsPerFile", 400).parquet("data/out_400")
print(files("data/out_400"), "files")
```

```
4 files
```

Each of the 4 partitions has 250 rows, which is under the 400 cap, so each writes one file. The cap only splits partitions that are larger than it.

</details>

## Key Takeaways

- `repartition(n)` shuffles into even partitions; `coalesce(n)` merges neighbours without a shuffle and keeps any unevenness.
- `coalesce(1)` can make the work before it single-threaded; `repartition(1)` keeps that work parallel at the cost of a shuffle.
- `repartition(col)` before `partitionBy` gives one file per folder; `repartitionByRange` clusters values for better pruning.
- For output file sizes, `REBALANCE` (with AQE) and `maxRecordsPerFile` are better tools than tuning shuffle partitions.

## Next Lesson

Module 4 is complete: lazy evaluation, the DAG, partitions, shuffles and Catalyst. **Module 5: Real-World Patterns** starts with **Lesson 23: Building an ETL Pipeline from Scratch**.
