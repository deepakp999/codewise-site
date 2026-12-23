---
title: "Shuffles — The Most Expensive Thing in Spark"
description: "Understand what PySpark shuffles are, which operations trigger them, how to measure them, and which shuffle-reduction tricks still matter now that Catalyst and AQE do much of the work."
order: 20
module: "spark-internals"
module_title: "Spark Internals"
tags: ["pyspark", "shuffle", "performance", "spark ui", "aqe", "intermediate"]
prev_slug: "partitions"
next_slug: "catalyst-optimizer"
---

# Shuffles — The Most Expensive Thing in Spark

## What You'll Learn
- What a shuffle is and why it costs so much
- Narrow vs wide transformations, and how to spot a shuffle in a plan
- How to measure how many rows a shuffle moved
- Which shuffle-reduction tricks still help, and which ones Spark already does for you

## What Is a Shuffle?

A shuffle is Spark moving rows between partitions, usually between machines, so that rows that belong together end up together.

Back to the cards. Four friends each hold 13 cards, and you ask for all the hearts in one pile. The hearts are spread across all four piles, so cards have to physically change hands. That's a shuffle.

```python
import json
import urllib.request
from pyspark.sql import SparkSession
from pyspark.sql.functions import col, count, sum as spark_sum, avg, broadcast

spark = SparkSession.builder.appName("Shuffles").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

data = [(i, f"dept_{i % 3}", i * 100) for i in range(1000)]
df = spark.createDataFrame(data, ["id", "department", "salary"])
```

## Why Shuffles Are Expensive

A shuffle has three steps:

1. **Write**: each task sorts its rows by destination partition and writes them to local disk
2. **Transfer**: the next stage's tasks fetch their pieces over the network from every machine
3. **Read**: they deserialize and merge what they fetched

Disk, network and serialization all at once. On a cluster, shuffles are usually where a slow job spends its time. Spark also has to wait for every write task to finish before the next stage can start, so one slow task holds up the whole stage.

## Narrow vs Wide Transformations

**Narrow**: each output partition needs only one input partition. No data moves.
`filter`, `select`, `withColumn`, `union`, `coalesce`

**Wide**: an output partition needs rows from many input partitions. That's a shuffle.
`groupBy`, `join` (unless broadcast), `orderBy`, `distinct`, `repartition`

Every wide transformation starts a new **stage**. In a plan, a shuffle shows up as an `Exchange`:

```python
df.groupBy("department").count().explain()
```

### Expected Output
```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- HashAggregate(keys=[department#1], functions=[count(1)])
   +- Exchange hashpartitioning(department#1, 200), ENSURE_REQUIREMENTS, [plan_id=15]
      +- HashAggregate(keys=[department#1], functions=[partial_count(1)])
         +- Project [department#1]
            +- Scan ExistingRDD[id#0L,department#1,salary#2L]
```

The `Exchange hashpartitioning(department#1, 200)` line is the shuffle: rows are sent to a partition chosen by hashing `department`. Note the two `HashAggregate` steps. Spark counts inside each partition first (`partial_count`), so it shuffles one small row per department per partition instead of every row.

A `repartition` shuffles too, using round-robin instead of a hash:

```python
df.repartition(8).explain()
```

### Expected Output
```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- Exchange RoundRobinPartitioning(8), REPARTITION_BY_NUM, [plan_id=25]
   +- Scan ExistingRDD[id#0L,department#1,salary#2L]
```

## Measuring a Shuffle

The Spark UI (Lesson 5) shows **Shuffle Write** and **Shuffle Read** for every stage. The same numbers are available from the UI's REST API, which lets us print them here. This helper adds up the rows written to shuffles by all stages so far:

```python
sc = spark.sparkContext

def shuffle_rows_written():
    url = f"{sc.uiWebUrl}/api/v1/applications/{sc.applicationId}/stages"
    return sum(stage["shuffleWriteRecords"] for stage in json.load(urllib.request.urlopen(url)))

before = shuffle_rows_written()
df.groupBy("department").count().collect()
print("groupBy shuffled rows:    ", shuffle_rows_written() - before)

before = shuffle_rows_written()
df.repartition(8).collect()
print("repartition shuffled rows:", shuffle_rows_written() - before)
```

### Expected Output
```
groupBy shuffled rows:     12
repartition shuffled rows: 1000
```

The `groupBy` moved only 12 rows: 3 departments × 4 input partitions, thanks to partial aggregation. The `repartition` moved all 1,000. Same data, very different shuffle cost. (This helper needs the Spark UI, so it works locally but not on Spark Connect or Databricks serverless.)

What to look for in the UI's Stages tab:

- **Shuffle Read much larger than your input**: usually a join that multiplies rows (many-to-many keys)
- **Spill (Disk) above zero**: a task's shuffle data didn't fit in memory
- **One task reading far more than the others**: data skew (Lesson 26)

## Ways to Shuffle Less

### 1. Filter early, but know what Spark already pushes down

Filters on ordinary columns are pushed below the shuffle by the optimizer, wherever you write them. These two queries ask for the same thing:

```python
after = df.groupBy("department").agg(spark_sum("salary").alias("total")) \
    .filter(col("department") == "dept_1")
before_ = df.filter(col("department") == "dept_1") \
    .groupBy("department").agg(spark_sum("salary").alias("total"))

after.explain()
```

### Expected Output
```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- HashAggregate(keys=[department#1], functions=[sum(salary#2L)])
   +- Exchange hashpartitioning(department#1, 200), ENSURE_REQUIREMENTS, [plan_id=106]
      +- HashAggregate(keys=[department#1], functions=[partial_sum(salary#2L)])
         +- Project [department#1, salary#2L]
            +- Filter (isnotnull(department#1) AND (department#1 = dept_1))
               +- Scan ExistingRDD[id#0L,department#1,salary#2L]
```

Even though we filtered *after* the `groupBy`, the `Filter` runs right after the scan, before the `Exchange`. `before_.explain()` prints the same plan.

What Spark *can't* push down is a filter on something the shuffle computes, such as a total. `filter(col("total") > 16_650_000)` has to wait until the totals exist. So the real advice is: keep row-level conditions (dates, regions, statuses) as plain column filters, so the optimizer can apply them early, instead of hiding them inside a UDF or a computed value.

### 2. Broadcast the small side of a join

A normal join shuffles **both** tables by the join key. If one side is small, Spark can send a copy of it to every task and skip shuffling the big side:

```python
depts = spark.createDataFrame(
    [("dept_0", "Bengaluru"), ("dept_1", "Mumbai"), ("dept_2", "Chennai")],
    ["department", "office"],
)

before = shuffle_rows_written()
df.join(depts, on="department").collect()
print("Plain join shuffled rows:    ", shuffle_rows_written() - before)

before = shuffle_rows_written()
df.join(broadcast(depts), on="department").collect()
print("Broadcast join shuffled rows:", shuffle_rows_written() - before)
```

### Expected Output
```
Plain join shuffled rows:     1003
Broadcast join shuffled rows: 0
```

Spark broadcasts automatically when it *knows* a table is under 10 MB (for example a small Parquet table). It doesn't know the size of a DataFrame built from a Python list, which is why the plain join here shuffled. Lesson 25 covers this in depth.

### 3. Compute aggregates in one pass

Two `groupBy`s on the same key are two shuffles. One `agg` with several functions is one:

```python
summary = df.groupBy("department").agg(
    count("*").alias("employees"),
    spark_sum("salary").alias("total_salary"),
    avg("salary").alias("avg_salary"),
)
summary.orderBy("department").show()
```

### Expected Output
```
+----------+---------+------------+----------+
|department|employees|total_salary|avg_salary|
+----------+---------+------------+----------+
|    dept_0|      334|    16683300|   49950.0|
|    dept_1|      333|    16616700|   49900.0|
|    dept_2|      333|    16650000|   50000.0|
+----------+---------+------------+----------+
```

### 4. `distinct()` and `dropDuplicates()` are the same thing

Some guides call one "bad" and the other "good". On all columns they are the same operation:

```python
df.select("department").distinct().explain()
df.select("department").dropDuplicates().explain()
```

### Expected Output
```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- HashAggregate(keys=[department#1], functions=[])
   +- Exchange hashpartitioning(department#1, 200), ENSURE_REQUIREMENTS, [plan_id=345]
      +- HashAggregate(keys=[department#1], functions=[])
         +- Project [department#1]
            +- Scan ExistingRDD[id#0L,department#1,salary#2L]


== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- HashAggregate(keys=[department#1], functions=[])
   +- Exchange hashpartitioning(department#1, 200), ENSURE_REQUIREMENTS, [plan_id=364]
      +- HashAggregate(keys=[department#1], functions=[])
         +- Project [department#1]
            +- Scan ExistingRDD[id#0L,department#1,salary#2L]
```

Identical plans, identical shuffle. `dropDuplicates(["col_a", "col_b"])` is different: it keeps one whole row per combination of those columns. Use whichever says what you mean.

### 5. Sort once, at the end

A global `orderBy` is a shuffle (a range partitioning). Spark removes a sort whose order nothing uses. Here the sort before the `groupBy` simply disappears:

```python
df.orderBy("salary").groupBy("department").count().explain()
```

### Expected Output
```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- HashAggregate(keys=[department#1], functions=[count(1)])
   +- Exchange hashpartitioning(department#1, 200), ENSURE_REQUIREMENTS, [plan_id=383]
      +- HashAggregate(keys=[department#1], functions=[partial_count(1)])
         +- Project [department#1]
            +- Scan ExistingRDD[id#0L,department#1,salary#2L]
```

Don't rely on that, though. A sort the optimizer can't prove useless (for example before a write or a `limit`) does run, so sort only the final result you actually need ordered.

### 6. Let AQE size the shuffle

Older advice said to set `spark.sql.shuffle.partitions` to a small number for small data. With AQE on (the default), Spark already merges small shuffle partitions after the fact, as Lesson 19 showed. Tune that setting only for very large shuffles, and then upwards.

## How Many Shuffles Is Too Many?

Count the `Exchange` lines in your plan, or the stages in the Spark UI. A simple pipeline might have two or three. Many more than you can explain usually means a repeated `groupBy`, a sort in the middle, or a join that could have been broadcast.

## Common Mistakes

- **Assuming every join shuffles.** Broadcast joins don't, and AQE can switch a sort-merge join to a broadcast join at run time when one side turns out small.
- **Ignoring Shuffle Read size.** A shuffle much bigger than the input usually means a join is multiplying rows.
- **Ignoring spill.** Spill to disk means tasks are too big for memory. More (smaller) partitions, or less data per row, usually fixes it.
- **Expecting the optimizer to remove necessary shuffles.** A `groupBy` on a new key always needs one. Your job is to make sure only the shuffles you need happen, with as little data as possible.

## Practice

**1.** Using `shuffle_rows_written()`, measure how many rows `df.groupBy("department").agg(spark_sum("salary"))` shuffles. Is it the same as the `count()` version? Why?

<details><summary>Show answer</summary>

```python
before = shuffle_rows_written()
df.groupBy("department").agg(spark_sum("salary")).collect()
print("Shuffled rows:", shuffle_rows_written() - before)
```

```
Shuffled rows: 12
```

Yes, 12. `sum` is also partially aggregated per partition before the shuffle, so each partition sends one row per department.

</details>

**2.** Find the department with the highest total salary using only one shuffle-producing `groupBy`, then check the plan: how many `Exchange` lines does it have, and why?

<details><summary>Show answer</summary>

```python
top = df.groupBy("department").agg(spark_sum("salary").alias("total")) \
    .orderBy(col("total").desc()).limit(1)
top.show()
top.explain()
```

```
+----------+--------+
|department|   total|
+----------+--------+
|    dept_0|16683300|
+----------+--------+

== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- TakeOrderedAndProject(limit=1, orderBy=[total#79L DESC NULLS LAST], output=[department#1,total#79L])
   +- HashAggregate(keys=[department#1], functions=[sum(salary#2L)])
      +- Exchange hashpartitioning(department#1, 200), ENSURE_REQUIREMENTS, [plan_id=498]
         +- HashAggregate(keys=[department#1], functions=[partial_sum(salary#2L)])
            +- Project [department#1, salary#2L]
               +- Scan ExistingRDD[id#0L,department#1,salary#2L]
```

One `Exchange`. Spark turned `orderBy(...).limit(1)` into `TakeOrderedAndProject`, which keeps the top row in each partition and merges them, with no global sort shuffle.

</details>

**3.** Show that `dropDuplicates(["department"])` is *not* the same as `select("department").distinct()`: compare their row counts and columns.

<details><summary>Show answer</summary>

```python
print(df.select("department").distinct().columns, df.select("department").distinct().count())
print(df.dropDuplicates(["department"]).columns, df.dropDuplicates(["department"]).count())
```

```
['department'] 3
['id', 'department', 'salary'] 3
```

Both give 3 rows, but `dropDuplicates(["department"])` keeps every column of one (arbitrary) row per department.

</details>

## Key Takeaways

- A shuffle writes, transfers and reads data between partitions. It marks a stage boundary and shows up as `Exchange` in the plan.
- Narrow transformations don't shuffle; `groupBy`, joins, `orderBy`, `distinct` and `repartition` do.
- Partial aggregation means a `groupBy` often moves far fewer rows than you'd think. Measure, don't guess.
- Catalyst already pushes column filters below shuffles and drops useless sorts. What you control: broadcasting small tables, combining aggregations, sorting once, and keeping conditions visible to the optimizer.
- With AQE, don't shrink `spark.sql.shuffle.partitions` for small data. Raise it only for very large shuffles.

## Next Lesson

We keep seeing the optimizer rewrite our queries. In **Lesson 21: Catalyst Optimizer**, we'll look at how it does it, and what stops it.
