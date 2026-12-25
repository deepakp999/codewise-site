---
title: "Partitions — How Spark Splits Your Data"
description: "Learn what PySpark partitions are, where the partition count comes from for in-memory data, files and shuffles, and how Adaptive Query Execution (AQE) adjusts it for you."
order: 19
module: "spark-internals"
module_title: "Spark Internals"
tags: ["pyspark", "partitions", "parallelism", "aqe", "getNumPartitions", "intermediate"]
prev_slug: "lazy-evaluation-and-dag"
next_slug: "shuffles"
---

# Partitions — How Spark Splits Your Data

## What You'll Learn
- What partitions are and how they map to tasks and cores
- Where the partition count comes from: in-memory data, files, and shuffles
- What Adaptive Query Execution (AQE) does to shuffle partitions, with real numbers
- What a healthy partition size looks like
- Signs of too few or too many partitions

## The Deck of Cards Analogy

In Lesson 1 we met the word "partition": a chunk of your data. Imagine a deck of 52 cards and 4 friends. Deal 13 cards to each and they all sort at once. That's 4 partitions processed in parallel.

Spark works the same way. A DataFrame is split into partitions, and each partition is processed by one **task** on one CPU core.

```python
from pyspark.sql import SparkSession
from pyspark.sql.functions import col, spark_partition_id
import glob

spark = SparkSession.builder.appName("Partitions").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

data = [(i, f"user_{i}", i * 10) for i in range(1000)]
df = spark.createDataFrame(data, ["id", "name", "score"])

print("Cores Spark can use:", spark.sparkContext.defaultParallelism)
print("Partitions:", df.rdd.getNumPartitions())
```

### Expected Output
```
Cores Spark can use: 4
Partitions: 4
```

This output comes from a 4-core machine. For data created in Python, Spark uses `spark.sparkContext.defaultParallelism`, which in local mode (`local[*]`) is the number of cores. On an 8-core laptop you'll see 8. (`df.rdd` and `sparkContext` need classic Spark. On Spark Connect or Databricks serverless they aren't available, so use the Spark UI or query profile there instead.)

## Which Rows Are in Which Partition?

`spark_partition_id()` tags each row with its partition number:

```python
df.withColumn("partition", spark_partition_id()) \
    .groupBy("partition").count() \
    .orderBy("partition") \
    .show()
```

### Expected Output
```
+---------+-----+
|partition|count|
+---------+-----+
|        0|  250|
|        1|  250|
|        2|  250|
|        3|  250|
+---------+-----+
```

1,000 rows over 4 partitions, 250 each. Even partitions are ideal: every core gets the same work.

## Partitions → Tasks → Cores

```
DataFrame with 4 partitions
  → each stage runs 4 tasks (one per partition)
    → tasks run on free cores in parallel
```

With 4 cores and 8 partitions, Spark runs 4 tasks, then the next 4. With 4 cores and 200 partitions, it runs 50 waves of 4, and if each task holds a few kilobytes, scheduling overhead dominates.

## Where the Partition Count Comes From

### 1. Data created in Python

As above: `defaultParallelism`, normally the total number of cores.

### 2. Files

Spark doesn't create one partition per file. It **packs** files into partitions of up to `spark.sql.files.maxPartitionBytes` (128 MB by default), counting each file as at least `spark.sql.files.openCostInBytes` (4 MB), and it also spreads small inputs across the available cores ([performance tuning guide](https://spark.apache.org/docs/latest/sql-performance-tuning.html)). Let's write 20 small Parquet files and read them back:

```python
df.repartition(20).write.mode("overwrite").parquet("data/users_small_files")
print("Files written:", len(glob.glob("data/users_small_files/part-*.parquet")))

users = spark.read.parquet("data/users_small_files")
print("Partitions when read back:", users.rdd.getNumPartitions())
```

### Expected Output
```
Files written: 20
Partitions when read back: 4
```

Twenty files, four partitions. A large file is split the other way: a 1 GB Parquet file becomes about eight 128 MB partitions (if its internal row groups allow the split).

### 3. Shuffles, and what AQE does

After a shuffle (`groupBy`, `join`, `orderBy`, `distinct`), Spark *plans* `spark.sql.shuffle.partitions` partitions, which defaults to **200**. With **Adaptive Query Execution** on (the default since Spark 3.2), Spark then looks at how much data the shuffle actually produced and merges small partitions before the next stage runs. The guide's own words: you "do not need to set a proper shuffle partition number to fit your dataset".

```python
print("shuffle.partitions:", spark.conf.get("spark.sql.shuffle.partitions"))
print("AQE enabled:", spark.conf.get("spark.sql.adaptive.enabled"))

grouped = df.groupBy("name").count()
print("Partitions after groupBy:", grouped.rdd.getNumPartitions())
```

### Expected Output
```
shuffle.partitions: 200
AQE enabled: true
Partitions after groupBy: 1
```

200 planned, 1 used: 1,000 tiny rows fit easily in one partition. Older tutorials (and earlier versions of this course) said a `groupBy` gives you 200 partitions and so 200 tiny output files. Here is that claim tested both ways, by writing the result:

```python
grouped.write.mode("overwrite").parquet("data/counts_aqe")
print("Files with AQE on: ", len(glob.glob("data/counts_aqe/part-*.parquet")))

spark.conf.set("spark.sql.adaptive.enabled", "false")
df.groupBy("name").count().write.mode("overwrite").parquet("data/counts_no_aqe")
print("Files with AQE off:", len(glob.glob("data/counts_no_aqe/part-*.parquet")))
spark.conf.set("spark.sql.adaptive.enabled", "true")
```

### Expected Output
```
Files with AQE on:  1
Files with AQE off: 199
```

With AQE off you get one file per non-empty shuffle partition (one of the 200 happened to be empty). With AQE on, one file. That's why you'll see `AQEShuffleRead coalesced` in final plans (Lesson 18).

Two details are worth knowing:

- **AQE merges; it doesn't split** shuffle partitions in general. The exceptions are skewed partitions in a sort-merge join (Lesson 26) and in a `REBALANCE` (Lesson 22). So on very large data, 200 can be *too few*. If one shuffle produces 2 TB, 200 partitions means about 10 GB each. Raise `spark.sql.shuffle.partitions` (or `spark.sql.adaptive.coalescePartitions.initialPartitionNum`) so AQE has enough to merge down from.
- **How far it merges** is controlled by `spark.sql.adaptive.advisoryPartitionSizeInBytes` (64 MB by default). With the default `parallelismFirst=true`, Spark puts keeping all cores busy ahead of that target size, so on a cluster you may see more partitions than "total size ÷ 64 MB".

The self-join that older lessons used to "show 200 partitions" behaves the same way:

```python
joined = df.join(df, on="id")
print("Partitions after self-join:", joined.rdd.getNumPartitions())
```

### Expected Output
```
Partitions after self-join: 1
```

One partition, not 200. At run time AQE also replaced the planned sort-merge join with a broadcast join, because one side turned out to be tiny; `joined.explain()` after this call shows `BroadcastHashJoin` in the final plan and `SortMergeJoin` in the initial one.

## How Big Should a Partition Be?

A practical target is roughly **64–200 MB of data per partition** for the stages that do real work. AQE's own default target is 64 MB. Much smaller and task overhead dominates; much larger (around 1 GB) and tasks are slow, spill to disk, or run out of memory.

You can't measure bytes per partition from Python cheaply. The **Stages tab** of the Spark UI shows input and shuffle-read size per task, which is where to check.

## Too Few Partitions

```python
one = df.coalesce(1)
print("Partitions:", one.rdd.getNumPartitions())
```

### Expected Output
```
Partitions: 1
```

One partition means one task: one core works while the rest sit idle.

**Signs:** in the Spark UI, a stage has fewer tasks than you have cores, or a few tasks run for minutes while executors are idle.

## Too Many Partitions

```python
many = df.repartition(1000)
print("Partitions:", many.rdd.getNumPartitions())
```

### Expected Output
```
Partitions: 1000
```

1,000 partitions for 1,000 rows is one row per task. Managing the tasks costs far more than the work in them.

**Signs:** hundreds of tasks per stage that each finish in a few milliseconds, or thousands of tiny output files.

## Uneven Partitions

Equal counts are what you want. If `spark_partition_id()` shows one partition with 900 rows and the rest with 10, you have **data skew** (Lesson 26).

## Changing the Count

```python
print("repartition(8):", df.repartition(8).rdd.getNumPartitions())   # full shuffle, any number
print("coalesce(2):  ", df.coalesce(2).rdd.getNumPartitions())       # merges, no shuffle, only fewer
```

### Expected Output
```
repartition(8): 8
coalesce(2):   2
```

Lesson 22 compares the two in detail.

## Common Mistakes

- **Hard-coding a tiny `spark.sql.shuffle.partitions` "for performance".** With AQE on, small data already gets coalesced. A value like 4 that suits your laptop becomes far too few when the same job runs on a big table in production.
- **Turning AQE off without a reason.** It's on by default because it usually helps. If you disable it, every shuffle uses exactly `spark.sql.shuffle.partitions`.
- **Assuming one file = one partition.** Spark packs small files together and splits big ones.
- **Ignoring the Spark UI.** The task count and per-task sizes in the Stages tab tell you more than any rule of thumb.

## Practice

**1.** Make a DataFrame of 10,000 rows with `spark.range(10000)`, repartition it to 5 and show how many rows land in each partition.

<details><summary>Show answer</summary>

```python
nums = spark.range(10000).repartition(5)
nums.groupBy(spark_partition_id().alias("partition")).count().orderBy("partition").show()
```

```
+---------+-----+
|partition|count|
+---------+-----+
|        0| 2000|
|        1| 2000|
|        2| 2000|
|        3| 2000|
|        4| 2000|
+---------+-----+
```

</details>

**2.** Group `df` by `score % 10` (a column you add) and count. How many partitions does the result have with AQE on? Why not 200?

<details><summary>Show answer</summary>

```python
by_bucket = df.withColumn("bucket", col("score") % 10).groupBy("bucket").count()
print("Partitions:", by_bucket.rdd.getNumPartitions())
```

```
Partitions: 1
```

The shuffle planned 200 partitions, but AQE saw only a few bytes of output and coalesced them into one.

</details>

**3.** Read `data/users_small_files` back, filter it to `id < 100`, and print the partition count. Does a filter change it?

<details><summary>Show answer</summary>

```python
small = spark.read.parquet("data/users_small_files").filter(col("id") < 100)
print("Partitions after filter:", small.rdd.getNumPartitions())
```

```
Partitions after filter: 4
```

No. A filter is a narrow transformation: each partition is filtered on its own, so the count stays the same even if many partitions end up nearly empty.

</details>

## Key Takeaways

- Partitions are the unit of parallel work: one task per partition per stage.
- In-memory data starts with `defaultParallelism` partitions; files are packed into partitions of up to 128 MB.
- Shuffles plan `spark.sql.shuffle.partitions` (200), and AQE, on by default, merges them based on real data size. Small jobs no longer produce 200 tiny files.
- Aim for roughly 64–200 MB per partition; raise the shuffle partition count for very large shuffles, because AQE only merges.
- Check partition counts with `rdd.getNumPartitions()` and `spark_partition_id()`, and sizes in the Spark UI.

## Next Lesson

We keep saying "shuffle". In **Lesson 20: Shuffles — The Most Expensive Thing in Spark**, we'll see what moves, why it costs so much, and how to shuffle less.
