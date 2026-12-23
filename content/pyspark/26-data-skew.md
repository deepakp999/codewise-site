---
title: "Data Skew — Diagnosing and Fixing Uneven Partitions"
description: "Learn how to measure data skew in PySpark, watch AQE split a skewed join at runtime, and use salting for the skew AQE can't handle."
order: 26
module: "real-world-patterns"
module_title: "Real-World Patterns"
tags: ["pyspark", "data skew", "salting", "AQE", "performance", "advanced"]
prev_slug: "broadcast-joins"
next_slug: "production-pyspark"
---

# Data Skew — Diagnosing and Fixing Uneven Partitions

## What You'll Learn
- What data skew is and why one slow task holds up a whole stage
- How to measure skew in code and in the Spark UI
- Why many skewed `groupBy` aggregations are already fine
- How AQE splits a skewed sort-merge join at runtime, with real numbers
- Salting: the manual fix for skew that AQE doesn't handle

## What Is Data Skew?

Data skew means one key holds far more rows than the others, so after a shuffle one partition is much bigger than the rest.

Imagine four friends sorting cards. One friend gets 48 cards and the other three get 1 each. Three finish instantly and everyone waits for the fourth. A stage is only as fast as its slowest task.

```python
from pyspark.sql import SparkSession
from pyspark.sql.functions import col, spark_partition_id
import pyspark.sql.functions as F

spark = SparkSession.builder.appName("DataSkew").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")
spark.conf.set("spark.sql.shuffle.partitions", 8)

# 100,000 employees: 90% are in Engineering
data = []
for i in range(100000):
    if i < 90000:
        data.append((i, "Engineering", i * 10))
    elif i < 95000:
        data.append((i, "Marketing", i * 10))
    else:
        data.append((i, "Sales", i * 10))

df = spark.createDataFrame(data, ["id", "department", "salary"])

df.groupBy("department").count().orderBy(col("count").desc()).show()
```

### Expected Output
```
+-----------+-----+
| department|count|
+-----------+-----+
|Engineering|90000|
|  Marketing| 5000|
|      Sales| 5000|
+-----------+-----+
```

## Measuring Skew

### In code

Two checks. First, how much of the data does the top key hold? Second, what does that do to partition sizes once Spark hashes by the key? `repartition(8, "department")` sends rows to partitions exactly the way a shuffle on `department` would.

```python
total = df.count()
(df.groupBy("department").count()
   .withColumn("share_pct", F.round(col("count") / total * 100, 1))
   .orderBy(col("count").desc())
   .show())

(df.repartition(8, "department")
   .groupBy(spark_partition_id().alias("partition")).count()
   .orderBy("partition")
   .show())
```

### Expected Output
```
+-----------+-----+---------+
| department|count|share_pct|
+-----------+-----+---------+
|Engineering|90000|     90.0|
|  Marketing| 5000|      5.0|
|      Sales| 5000|      5.0|
+-----------+-----+---------+

+---------+-----+
|partition|count|
+---------+-----+
|        1| 5000|
|        4| 5000|
|        6|90000|
+---------+-----+
```

Three keys can fill at most three of the eight partitions, and one partition gets 90,000 rows. Any shuffle on `department` gives one task 90% of the work.

### In the Spark UI

Open the stage after the shuffle and look at **Summary Metrics**:

1. Compare **Max** task duration with **Median**. A max many times the median means skew.
2. Check **Shuffle Read Size / Records** per task. The skewed task reads far more than the others.
3. In the **SQL / DataFrame** tab, AQE nodes report partition sizes as min, median and max.

## Skew That Doesn't Hurt: Built-in Aggregations

Before fixing anything, check whether the skew matters. For `sum`, `count`, `avg`, `min` and `max`, Spark aggregates *before* the shuffle:

```python
df.groupBy("department").agg(F.avg("salary")).explain()
```

### Expected Output
```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- HashAggregate(keys=[department#1], functions=[avg(salary#2L)])
   +- Exchange hashpartitioning(department#1, 8), ENSURE_REQUIREMENTS, [plan_id=287]
      +- HashAggregate(keys=[department#1], functions=[partial_avg(salary#2L)])
         +- Project [department#1, salary#2L]
            +- Scan ExistingRDD[id#0L,department#1,salary#2L]
```

Read it bottom-up. The lower `HashAggregate` runs `partial_avg` inside each input partition, so the `Exchange` ships one small row per department per partition, not 90,000 Engineering rows. The upper `HashAggregate` combines those partial results. The skew is gone before the shuffle happens, so this aggregation needs no fix.

Skew hurts when the work after the shuffle needs all of a key's rows together: joins, window functions, `collect_list`, and per-group Python functions such as `applyInPandas`.

## A Skewed Join

Now two large tables. Ninety percent of 100,000 orders are for product 1, and the products table has 100,000 rows.

```python
orders = spark.range(100000).select(
    col("id").alias("order_id"),
    F.when(col("id") < 90000, 1).otherwise(col("id") % 100).alias("product_id"),
    (col("id") * 10.0).alias("amount"),
)
products = spark.range(100000).select(
    col("id").alias("product_id"),
    F.concat(F.lit("Product_"), col("id")).alias("name"),
)

(orders.repartition(8, "product_id")
   .groupBy(spark_partition_id().alias("partition")).count()
   .orderBy("partition")
   .show())
```

### Expected Output
```
+---------+-----+
|partition|count|
+---------+-----+
|        0| 1400|
|        1| 1700|
|        2| 1000|
|        3| 1300|
|        4| 1400|
|        5|90700|
|        6| 1400|
|        7| 1100|
+---------+-----+
```

The busiest partition has 90,700 rows; the median is about 1,400, so it's roughly 65 times the median.

On a laptop, both tables are only a few MB, so Spark would simply broadcast `products` (Lesson 25) and there'd be no skewed shuffle at all. To see what happens with two tables too big to broadcast, we switch auto-broadcast off.

## Fix 1: Let AQE Split the Skewed Join

AQE's skew-join handling is on by default (`spark.sql.adaptive.skewJoin.enabled=true`). After the shuffle, it looks at the real partition sizes. Per the [performance tuning guide](https://spark.apache.org/docs/latest/sql-performance-tuning.html), a partition counts as skewed when it is both:

- more than `skewedPartitionFactor` (default **5**) times the median partition size, and
- larger than `skewedPartitionThresholdInBytes` (default **256 MB**).

AQE then splits the skewed partition into pieces of about `advisoryPartitionSizeInBytes` (default **64 MB**) and copies the matching rows from the other side to each piece. This works for sort-merge joins.

Our hot partition is well under 256 MB, so we scale the thresholds down to laptop size. With real data you'd leave the defaults alone.

```python
spark.conf.set("spark.sql.autoBroadcastJoinThreshold", -1)   # force a shuffle join
spark.conf.set("spark.sql.adaptive.skewJoin.skewedPartitionThresholdInBytes", "256KB")
spark.conf.set("spark.sql.adaptive.advisoryPartitionSizeInBytes", "128KB")

joined = orders.join(products, on="product_id").select("order_id", "name")
rows = joined.collect()
print(len(rows))
joined.explain()
```

### Expected Output
```
100000
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=true
+- == Final Plan ==
   ResultQueryStage 2
   +- *(5) Project [order_id#68L, name#73]
      +- *(5) SortMergeJoin(skew=true) [product_id#69L], [product_id#72L], Inner
         :- *(3) Sort [product_id#69L ASC NULLS FIRST], false, 0
         :  +- AQEShuffleRead coalesced and skewed
         :     +- ShuffleQueryStage 0
         :        +- Exchange hashpartitioning(product_id#69L, 8), ENSURE_REQUIREMENTS, [plan_id=444]
         :           +- *(1) Project [id#67L AS order_id#68L, CASE WHEN (id#67L < 90000) THEN 1 ELSE (id#67L % 100) END AS product_id#69L]
         :              +- *(1) Filter CASE WHEN (id#67L < 90000) THEN true ELSE isnotnull((id#67L % 100)) END
         :                 +- *(1) Range (0, 100000, step=1, splits=4)
         +- *(4) Sort [product_id#72L ASC NULLS FIRST], false, 0
            +- AQEShuffleRead coalesced
               +- ShuffleQueryStage 1
                  +- Exchange hashpartitioning(product_id#72L, 8), ENSURE_REQUIREMENTS, [plan_id=456]
                     +- *(2) Project [id#71L AS product_id#72L, concat(Product_, cast(id#71L as string)) AS name#73]
                        +- *(2) Range (0, 100000, step=1, splits=4)
+- == Initial Plan ==
   Project [order_id#68L, name#73]
   +- SortMergeJoin [product_id#69L], [product_id#72L], Inner
      :- Sort [product_id#69L ASC NULLS FIRST], false, 0
      :  +- Exchange hashpartitioning(product_id#69L, 8), ENSURE_REQUIREMENTS, [plan_id=430]
      :     +- Project [id#67L AS order_id#68L, CASE WHEN (id#67L < 90000) THEN 1 ELSE (id#67L % 100) END AS product_id#69L]
      :        +- Filter CASE WHEN (id#67L < 90000) THEN true ELSE isnotnull((id#67L % 100)) END
      :           +- Range (0, 100000, step=1, splits=4)
      +- Sort [product_id#72L ASC NULLS FIRST], false, 0
         +- Exchange hashpartitioning(product_id#72L, 8), ENSURE_REQUIREMENTS, [plan_id=431]
            +- Project [id#71L AS product_id#72L, concat(Product_, cast(id#71L as string)) AS name#73]
               +- Range (0, 100000, step=1, splits=4)
```

Two things in the final plan prove AQE stepped in:

- **`SortMergeJoin(skew=true)`**: the join runs with skew handling.
- **`AQEShuffleRead coalesced and skewed`** on the orders side: AQE merged the small partitions *and* split the skewed one. The products side only says `coalesced`.

How many pieces did it make? The SQL tab of the Spark UI shows it on the `AQEShuffleRead` node. The same numbers are available from the UI's REST API, which this helper reads for the last query that ran:

```python
import json
import urllib.request

def aqe_read_metrics():
    sc = spark.sparkContext
    base = f"{sc.uiWebUrl}/api/v1/applications/{sc.applicationId}"
    last_query = json.load(urllib.request.urlopen(f"{base}/sql?details=true&length=1000"))[-1]
    for node in last_query["nodes"]:
        if node["nodeName"] == "AQEShuffleRead":
            metrics = {m["name"]: m["value"] for m in node["metrics"]}
            print({k: metrics[k] for k in sorted(metrics) if "skewed" in k or k == "number of partitions"})

aqe_read_metrics()
```

### Expected Output
```
{'number of partitions': '6'}
{'number of partitions': '6', 'number of skewed partition splits': '4', 'number of skewed partitions': '1'}
```

The orders side had one skewed partition, split into 4 pieces. Instead of one task reading the hot partition, four tasks share it.

## Fix 2: Salting a Join by Hand

AQE won't help when the skewed partition is under its thresholds, when the work isn't a sort-merge join, or when you run with AQE off. Salting is the manual version of the same idea:

1. Add a `salt` column (0 to N−1) to the big, skewed side, so the hot key becomes N different keys.
2. Copy every row of the other side N times, once per salt value.
3. Join on the original key **and** the salt.

```python
num_salts = 8

# Step 1: spread each key's rows over 8 salt values (order_id % 8 is a cheap, repeatable salt)
orders_salted = orders.withColumn("salt", col("order_id") % num_salts)

# Step 2: copy each product 8 times, once per salt
products_salted = products.crossJoin(spark.range(num_salts).withColumnRenamed("id", "salt"))
print(f"products rows after salting: {products_salted.count()}")

# Step 3: join on key + salt
salted = orders_salted.join(products_salted, on=["product_id", "salt"]).drop("salt")
print(f"joined rows: {salted.count()}")

(orders_salted.repartition(8, "product_id", "salt")
   .groupBy(spark_partition_id().alias("partition")).count()
   .orderBy("partition")
   .show())
```

### Expected Output
```
products rows after salting: 800000
joined rows: 100000
+---------+-----+
|partition|count|
+---------+-----+
|        0| 1100|
|        1|12450|
|        2|12750|
|        3|12500|
|        4|23900|
|        5| 1500|
|        6|12200|
|        7|23600|
+---------+-----+
```

Same 100,000 joined rows, but now the largest partition holds 23,900 orders instead of 90,700. It isn't perfectly even: partitions 4 and 7 each received two of the hot key's eight salt groups, because hashing doesn't place keys perfectly. The price is the copied side: products grew from 100,000 to 800,000 rows. A random salt (`(F.rand() * num_salts).cast("int")`) works too; the modulo version just gives the same numbers every run.

Choose N from the numbers: enough salts to bring the hot key near the size of a normal partition, and no more, because every extra salt copies the other table again.

## Fix 3: Windows, and What Spark Already Does for Top-N

Window functions need every row of a partition key in one task, and AQE's skew handling doesn't apply to them. Say we want the top 3 salaries per department. It looks as if all 90,000 Engineering rows must go to one task, but check the plan first:

```python
from pyspark.sql.window import Window

by_dept = Window.partitionBy("department").orderBy(col("salary").desc())
top3 = df.withColumn("rank", F.row_number().over(by_dept)).filter(col("rank") <= 3)
top3.explain()
```

### Expected Output
```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- Filter (rank#125 <= 3)
   +- Window [row_number() windowspecdefinition(department#1, salary#2L DESC NULLS LAST, specifiedwindowframe(RowFrame, unboundedpreceding$(), currentrow$())) AS rank#125], [department#1], [salary#2L DESC NULLS LAST]
      +- WindowGroupLimit [department#1], [salary#2L DESC NULLS LAST], row_number(), 3, Final
         +- Sort [department#1 ASC NULLS FIRST, salary#2L DESC NULLS LAST], false, 0
            +- Exchange hashpartitioning(department#1, 8), ENSURE_REQUIREMENTS, [plan_id=923]
               +- WindowGroupLimit [department#1], [salary#2L DESC NULLS LAST], row_number(), 3, Partial
                  +- Sort [department#1 ASC NULLS FIRST, salary#2L DESC NULLS LAST], false, 0
                     +- Scan ExistingRDD[id#0L,department#1,salary#2L]
```

There are two `WindowGroupLimit` steps. The `Partial` one runs *below* the `Exchange`: each input partition keeps only its own top 3 per department before anything is shuffled, and the `Final` one picks the real top 3 after it. Spark has done this for a filter on `row_number()`, `rank()` or `dense_rank()` since 3.5 ([Spark 3.5.0 release notes](https://spark.apache.org/releases/spark-release-3-5-0.html), SPARK-37099). Measured with the shuffle counter from Lesson 20:

```python
def shuffle_rows_written():
    sc = spark.sparkContext
    url = f"{sc.uiWebUrl}/api/v1/applications/{sc.applicationId}/stages"
    return sum(stage["shuffleWriteRecords"] for stage in json.load(urllib.request.urlopen(url)))

before = shuffle_rows_written()
top3.orderBy("department", "rank").show()
print("top-3 window shuffled rows:   ", shuffle_rows_written() - before)

before = shuffle_rows_written()
df.withColumn("rank", F.row_number().over(by_dept)).collect()
print("unfiltered window shuffled rows:", shuffle_rows_written() - before)
```

### Expected Output
```
+-----+-----------+------+----+
|   id| department|salary|rank|
+-----+-----------+------+----+
|89999|Engineering|899990|   1|
|89998|Engineering|899980|   2|
|89997|Engineering|899970|   3|
|94999|  Marketing|949990|   1|
|94998|  Marketing|949980|   2|
|94997|  Marketing|949970|   3|
|99999|      Sales|999990|   1|
|99998|      Sales|999980|   2|
|99997|      Sales|999970|   3|
+-----+-----------+------+----+

top-3 window shuffled rows:    18
unfiltered window shuffled rows: 100000
```

With the filter, 18 candidate rows cross the network: 3 per department from each of the 4 input partitions that hold it. It's the same split-then-combine idea as the partial aggregation earlier in this lesson. Without the filter, all 100,000 rows are shuffled, and one task ranks all 90,000 Engineering rows. That unfiltered case, or a running total per department, is skew that neither AQE nor a simple salt removes, because the answer depends on all of a key's rows in order. The practical fixes there are a finer window key (for example department *and* month, if the question allows it) or handling the hot key separately (Practice 3).

## Real-World Skew Scenarios

**Null keys.** For an inner join, Spark drops null keys before the shuffle (the plans show `Filter isnotnull(...)`), so they cause no skew. For a left or full outer join the nulls are kept, and they all land in one partition. Fix: split the null-key rows off, handle them separately, and `union` the results.

**Popular entities.** A celebrity account in social data, a marketplace's biggest seller, or a "walk-in customer" ID at a till. Joins and windows on that ID skew. Fix: AQE for joins, salting for the rest.

**Default values.** A `department` column where 60% of rows say `"Unknown"`. Fix: treat the default value as its own case, like null keys.

**Time hotspots.** Partitioning output by day when one day (a sale day) has ten times the volume. Fix: a finer partition column (hour), or let Spark size the output files (Lesson 22).

## Common Mistakes

- **Fixing skew you haven't measured.** Check key shares and per-task sizes first. Many slow jobs are slow because of a shuffle join that should have been a broadcast, or plain under-provisioning.
- **Salting a built-in aggregation.** `sum`, `count` and `avg` are already pre-aggregated before the shuffle. Salting them adds a second shuffle for nothing.
- **Repartitioning by another column before a `groupBy`.** It adds a shuffle and the hot key still ends up in one partition at the `groupBy`.
- **Too many salts.** Every salt value copies the other side again. Start with the smallest N that brings the hot key near a normal partition size.
- **Lowering AQE thresholds in production to "catch more skew".** The 256 MB / 5× defaults exist because splitting small partitions costs more than it saves. We lowered them here only to make a laptop demo visible.

## Key Takeaways

- Skew = one key, one partition, one slow task. Measure it with key shares and per-partition row counts, or Max vs Median in the Spark UI.
- Built-in aggregations (`sum`, `count`, `avg`, `min`, `max`) pre-aggregate before the shuffle, so key skew rarely hurts them.
- AQE splits skewed sort-merge join partitions at runtime (on by default; skewed means > 5× median and > 256 MB). Look for `SortMergeJoin(skew=true)`.
- Salting spreads a hot key over N sub-keys. Use it for joins AQE doesn't catch. For top-N windows, Spark already cuts each key down before the shuffle (`WindowGroupLimit`), so check the plan before salting.
- Inner joins drop null keys before the shuffle; outer joins keep them in one partition.

## Practice

These use `df`, `orders` and `products` from this lesson.

**1. What share of `orders` (in %) belongs to the single most common `product_id`, and how many times larger is the busiest partition than the median in the 8-partition check above?**

<details><summary>Show answer</summary>

```python
top = orders.groupBy("product_id").count().orderBy(col("count").desc()).first()
print(f"product {top['product_id']}: {top['count'] / orders.count() * 100:.1f}% of orders")

sizes = sorted(r["count"] for r in orders.repartition(8, "product_id")
               .groupBy(spark_partition_id()).count().collect())
median = (sizes[3] + sizes[4]) / 2
print(f"max {sizes[-1]}, median {median}, ratio {sizes[-1] / median:.0f}x")
```

```
product 1: 90.1% of orders
max 90700, median 1400.0, ratio 65x
```

</details>

**2. Switch AQE's skew-join handling off, run the same join, and check whether the final plan still says `skew=true`.**

<details><summary>Show answer</summary>

```python
import io
import contextlib

spark.conf.set("spark.sql.adaptive.skewJoin.enabled", "false")
no_skew = orders.join(products, on="product_id").select("order_id", "name")
no_skew.collect()

buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    no_skew.explain()
print("skew=true" in buf.getvalue())

spark.conf.set("spark.sql.adaptive.skewJoin.enabled", "true")   # back to the default
```

```
False
```

Without skew handling, one task reads the whole 90,700-row partition.

</details>

**3. Isolate the hot key instead of salting: compute the average salary per department by handling `Engineering` and the other departments as two separate queries, `union` them, and check the result matches a plain `groupBy`.**

<details><summary>Show answer</summary>

```python
hot = df.filter(col("department") == "Engineering")
rest = df.filter(col("department") != "Engineering")

split_result = (hot.groupBy("department").agg(F.avg("salary").alias("avg_salary"))
    .union(rest.groupBy("department").agg(F.avg("salary").alias("avg_salary"))))
split_result.orderBy("department").show()

plain = df.groupBy("department").agg(F.avg("salary").alias("avg_salary"))
print("same answer:", sorted(split_result.collect()) == sorted(plain.collect()))
```

```
+-----------+----------+
| department|avg_salary|
+-----------+----------+
|Engineering|  449995.0|
|  Marketing|  924995.0|
|      Sales|  974995.0|
+-----------+----------+

same answer: True
```

Splitting the hot key off is the usual fix for null keys and default values: each part can then be tuned on its own (for example, broadcasting the other table only for the hot part).

</details>

## Next Lesson

You can now build pipelines, optimize joins, and handle skew. In **Lesson 27: Writing Production PySpark**, we'll put it together: code structure, configuration, logging, tests that actually pass, and `spark-submit`.
