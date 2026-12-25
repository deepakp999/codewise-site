---
title: "Broadcast Joins — Eliminating Shuffles for Small Tables"
description: "Learn how PySpark broadcast joins work, when Spark picks them on its own, how AQE switches joins at runtime, and how to read the real plans."
order: 25
module: "real-world-patterns"
module_title: "Real-World Patterns"
tags: ["pyspark", "broadcast join", "performance", "join optimization", "AQE", "intermediate"]
prev_slug: "caching-and-persistence"
next_slug: "data-skew"
---

# Broadcast Joins — Eliminating Shuffles for Small Tables

## What You'll Learn
- What a broadcast join is and why it skips the shuffle
- How Spark decides to broadcast on its own (the 10 MB threshold)
- How Adaptive Query Execution (AQE) switches a join to broadcast while the query runs
- How to force a broadcast with `broadcast()` or a SQL hint
- How to read the plans that prove which join you got

## The Problem: Shuffle Joins Are Expensive

In Lesson 15 we joined orders (large) with customers (small). In Lesson 20 we saw that a regular join shuffles both tables by the join key, so matching keys end up on the same executor.

If the customers table has 5,000 rows and orders has 100 million, shuffling 100 million order rows just to meet a few thousand customers is wasteful.

## The Solution: Send the Small Table Everywhere

A broadcast join copies the whole small table to every executor. Each executor then joins its own slice of the large table against that local copy. The large table never moves.

```
Shuffle (sort-merge) join:
  Orders (100M rows) ──shuffle──┐
                                 ├── Join
  Customers (5K rows) ─shuffle──┘

Broadcast join:
  Orders (100M rows) ─── stays where it is ─── Join
  Customers (5K rows) ── copied to every executor
```

Let's build the tables. Real dimension tables usually live in files, so we write both to Parquet and read them back. That matters, as you'll see: Spark knows how big a file is.

```python
from pyspark.sql import SparkSession
from pyspark.sql.functions import broadcast, col
import pyspark.sql.functions as F

spark = SparkSession.builder.appName("BroadcastJoin").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

# 100,000 orders spread over 100 customers and 50 products
orders_data = [(i, i % 100, f"product_{i % 50}", i * 10.0) for i in range(100000)]
orders_df = spark.createDataFrame(orders_data, ["order_id", "customer_id", "product", "amount"])

# 100 customers in 10 cities
customers_data = [(i, f"Customer_{i}", f"City_{i % 10}") for i in range(100)]
customers_df = spark.createDataFrame(customers_data, ["customer_id", "name", "city"])

orders_df.write.mode("overwrite").parquet("data/orders")
customers_df.write.mode("overwrite").parquet("data/customers")

orders = spark.read.parquet("data/orders")
customers = spark.read.parquet("data/customers")
print(f"Orders: {orders.count()} rows")
print(f"Customers: {customers.count()} rows")
```

### Expected Output
```
Orders: 100000 rows
Customers: 100 rows
```

## Auto-Broadcast: Spark Decides From File Sizes

When Spark plans a join, it estimates each side's size. If one side is below `spark.sql.autoBroadcastJoinThreshold` (10 MB by default, per the [performance tuning guide](https://spark.apache.org/docs/latest/sql-performance-tuning.html)), it broadcasts that side without being asked. `explain(mode="cost")` shows the estimates it used.

```python
print(spark.conf.get("spark.sql.autoBroadcastJoinThreshold"))

orders.join(customers, on="customer_id").explain(mode="cost")
```

### Expected Output
```
10485760b
== Optimized Logical Plan ==
Project [customer_id#8L, order_id#7L, product#9, amount#10, name#12, city#13], Statistics(sizeInBytes=3.9 GiB)
+- Join Inner, (customer_id#8L = customer_id#11L), Statistics(sizeInBytes=4.2 GiB)
   :- Filter isnotnull(customer_id#8L), Statistics(sizeInBytes=823.8 KiB)
   :  +- Relation [order_id#7L,customer_id#8L,product#9,amount#10] parquet, Statistics(sizeInBytes=823.8 KiB)
   +- Filter isnotnull(customer_id#11L), Statistics(sizeInBytes=5.3 KiB)
      +- Relation [customer_id#11L,name#12,city#13] parquet, Statistics(sizeInBytes=5.3 KiB)

== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- Project [customer_id#8L, order_id#7L, product#9, amount#10, name#12, city#13]
   +- BroadcastHashJoin [customer_id#8L], [customer_id#11L], Inner, BuildRight, false, false
      :- Filter isnotnull(customer_id#8L)
      :  +- FileScan parquet [order_id#7L,customer_id#8L,product#9,amount#10] Batched: true, DataFilters: [isnotnull(customer_id#8L)], Format: Parquet, Location: InMemoryFileIndex(1 paths)[file:/tmp/pyspark-run/g4/data/orders], PartitionFilters: [], PushedFilters: [IsNotNull(customer_id)], ReadSchema: struct<order_id:bigint,customer_id:bigint,product:string,amount:double>
      +- BroadcastExchange HashedRelationBroadcastMode(List(input[0, bigint, false]),false), [plan_id=126]
         +- Filter isnotnull(customer_id#11L)
            +- FileScan parquet [customer_id#11L,name#12,city#13] Batched: true, DataFilters: [isnotnull(customer_id#11L)], Format: Parquet, Location: InMemoryFileIndex(1 paths)[file:/tmp/pyspark-run/g4/data/customers], PartitionFilters: [], PushedFilters: [IsNotNull(customer_id)], ReadSchema: struct<customer_id:bigint,name:string,city:string>
```

Your `#` numbers, `plan_id` and file paths will differ. How to read it:

- The customers file is 5.3 KiB, far below 10 MB, so the physical plan uses **`BroadcastHashJoin ... BuildRight`**: the right side (customers) is the one copied to executors.
- **`BroadcastExchange`** sits under customers only. There is no `Exchange hashpartitioning` under orders, so orders is not shuffled.
- The plan starts with **`AdaptiveSparkPlan isFinalPlan=false`**. AQE is on by default (since Spark 3.2), and this is the plan *before* running; AQE may still change it.
- The join's own estimate (4.2 GiB) is a crude upper bound, not a prediction. Only the input sizes drive the broadcast decision.

## Seeing the Shuffle Join

To see what you'd get without a broadcast, switch auto-broadcast off. Setting the threshold to `-1` disables it.

```python
spark.conf.set("spark.sql.autoBroadcastJoinThreshold", -1)

orders.join(customers, on="customer_id").explain()
```

### Expected Output
```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- Project [customer_id#8L, order_id#7L, product#9, amount#10, name#12, city#13]
   +- SortMergeJoin [customer_id#8L], [customer_id#11L], Inner
      :- Sort [customer_id#8L ASC NULLS FIRST], false, 0
      :  +- Exchange hashpartitioning(customer_id#8L, 200), ENSURE_REQUIREMENTS, [plan_id=156]
      :     +- Filter isnotnull(customer_id#8L)
      :        +- FileScan parquet [order_id#7L,customer_id#8L,product#9,amount#10] ...
      +- Sort [customer_id#11L ASC NULLS FIRST], false, 0
         +- Exchange hashpartitioning(customer_id#11L, 200), ENSURE_REQUIREMENTS, [plan_id=157]
            +- Filter isnotnull(customer_id#11L)
               +- FileScan parquet [customer_id#11L,name#12,city#13] ...
```

(The long `FileScan` lines are shortened with `...` from here on.)

Now it's a **`SortMergeJoin`** with an `Exchange hashpartitioning` (a shuffle) and a `Sort` on **both** sides. That's the expensive pattern a broadcast avoids.

## Forcing a Broadcast with `broadcast()` or a Hint

`broadcast()` marks a DataFrame as the side to copy. The tuning guide says this hint wins even when the size estimate is above the threshold, and here it works with auto-broadcast switched off:

```python
orders.join(broadcast(customers), on="customer_id").explain()
```

### Expected Output
```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- Project [customer_id#8L, order_id#7L, product#9, amount#10, name#12, city#13]
   +- BroadcastHashJoin [customer_id#8L], [customer_id#11L], Inner, BuildRight, false, false
      :- Filter isnotnull(customer_id#8L)
      :  +- FileScan parquet [order_id#7L,customer_id#8L,product#9,amount#10] ...
      +- BroadcastExchange HashedRelationBroadcastMode(List(input[0, bigint, false]),false), [plan_id=188]
         +- Filter isnotnull(customer_id#11L)
            +- FileScan parquet [customer_id#11L,name#12,city#13] ...
```

In SQL, the same thing is a hint comment. `BROADCAST`, `BROADCASTJOIN` and `MAPJOIN` are all accepted:

```python
orders.createOrReplaceTempView("orders")
customers.createOrReplaceTempView("customers")

hinted = spark.sql("""
    SELECT /*+ BROADCAST(c) */ o.order_id, o.amount, c.city
    FROM orders o JOIN customers c ON o.customer_id = c.customer_id
""")
print(hinted.count())
```

### Expected Output
```
100000
```

`hinted.explain()` shows the same `BroadcastHashJoin`. Spark treats hints as requests: if the join type can't use the strategy you asked for, it quietly picks another one (Practice question 3 shows this).

## AQE: Switching to Broadcast While the Query Runs

Not every DataFrame has a size Spark can trust. A DataFrame built from a Python list (as most lessons in this course do) is backed by an RDD, and the planner has no size for it. It assumes the worst, 8.0 EiB, so it plans a sort-merge join.

AQE fixes this at runtime. It runs the shuffle stages first, measures what they actually wrote, and re-plans the rest of the query. If one side turned out smaller than the threshold, it switches to a broadcast join. (Its own setting, `spark.sql.adaptive.autoBroadcastJoinThreshold`, defaults to the same value as the normal threshold.)

On a laptop our 100,000 orders are only a few MB, so with the 10 MB default Spark might broadcast *orders* too, which wouldn't happen with a real fact table. To make the demo behave like production, we lower the threshold to 100 KB, so orders counts as "big" and only customers counts as "small".

```python
spark.conf.set("spark.sql.autoBroadcastJoinThreshold", "100KB")

# The in-memory versions: no size estimate for the planner
joined = orders_df.join(customers_df, on="customer_id")
rows = joined.collect()      # run the query so AQE can re-plan it
print(len(rows))
joined.explain()
```

### Expected Output
```
100000
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=true
+- == Final Plan ==
   ResultQueryStage 3
   +- *(3) Project [customer_id#1L, order_id#0L, product#2, amount#3, name#5, city#6]
      +- *(3) BroadcastHashJoin [customer_id#1L], [customer_id#4L], Inner, BuildRight, false, false
         :- AQEShuffleRead local
         :  +- ShuffleQueryStage 0
         :     +- Exchange hashpartitioning(customer_id#1L, 200), ENSURE_REQUIREMENTS, [plan_id=373]
         :        +- *(1) Filter isnotnull(customer_id#1L)
         :           +- *(1) Scan ExistingRDD[order_id#0L,customer_id#1L,product#2,amount#3]
         +- BroadcastQueryStage 2
            +- BroadcastExchange HashedRelationBroadcastMode(List(input[0, bigint, false]),false), [plan_id=423]
               +- AQEShuffleRead local
                  +- ShuffleQueryStage 1
                     +- Exchange hashpartitioning(customer_id#4L, 200), ENSURE_REQUIREMENTS, [plan_id=386]
                        +- *(2) Filter isnotnull(customer_id#4L)
                           +- *(2) Scan ExistingRDD[customer_id#4L,name#5,city#6]
+- == Initial Plan ==
   Project [customer_id#1L, order_id#0L, product#2, amount#3, name#5, city#6]
   +- SortMergeJoin [customer_id#1L], [customer_id#4L], Inner
      :- Sort [customer_id#1L ASC NULLS FIRST], false, 0
      :  +- Exchange hashpartitioning(customer_id#1L, 200), ENSURE_REQUIREMENTS, [plan_id=360]
      :     +- Filter isnotnull(customer_id#1L)
      :        +- Scan ExistingRDD[order_id#0L,customer_id#1L,product#2,amount#3]
      +- Sort [customer_id#4L ASC NULLS FIRST], false, 0
         +- Exchange hashpartitioning(customer_id#4L, 200), ENSURE_REQUIREMENTS, [plan_id=361]
            +- Filter isnotnull(customer_id#4L)
               +- Scan ExistingRDD[customer_id#4L,name#5,city#6]
```

Because the query has run, `isFinalPlan=true` and you get both plans:

- **Initial Plan:** `SortMergeJoin`, because neither side had a usable size.
- **Final Plan:** `BroadcastHashJoin ... BuildRight`. After the shuffle stages ran, AQE saw that customers was tiny and switched. Each `...QueryStage` line is a piece AQE ran on its own before re-planning.
- **`AQEShuffleRead local`:** the shuffle files were already written when AQE made the switch, so it reads them locally instead of over the network, and the sorts are gone. That saves less than a broadcast planned up front, which skips the shuffle entirely.

So when you know a table is small but Spark can't (Python-list data, a heavy transformation, missing statistics), add `broadcast()` and the shuffle never happens.

## Joining Several Small Tables

You can broadcast more than one dimension table in one query. Each is copied independently and the fact table never moves:

```python
products_df = spark.createDataFrame(
    [(f"product_{i}", f"Category_{i % 5}") for i in range(50)],
    ["product", "category"],
)

enriched = (orders
    .join(broadcast(customers), on="customer_id")
    .join(broadcast(products_df), on="product"))

(enriched.groupBy("category")
    .agg(F.count("*").alias("orders"), F.sum("amount").cast("long").alias("revenue"))
    .orderBy("category")
    .show())
```

### Expected Output
```
+----------+------+-----------+
|  category|orders|    revenue|
+----------+------+-----------+
|Category_0| 20000| 9999500000|
|Category_1| 20000| 9999700000|
|Category_2| 20000| 9999900000|
|Category_3| 20000|10000100000|
|Category_4| 20000|10000300000|
+----------+------+-----------+
```

`enriched.explain()` shows two `BroadcastHashJoin` steps and no `Exchange hashpartitioning` under orders.

## When to Broadcast

**Broadcast when:**
- One side is a lookup or dimension table (customers, products, countries) that fits comfortably in each executor's memory.
- Spark can't see the small side's size (in-memory data, a complex transformation) and `explain()` shows a `SortMergeJoin`.

**Don't broadcast when:**
- Both sides are large. Each executor gets a full copy, so a 2 GB table on 50 executors means 100 GB copied, plus memory pressure on the driver, which collects the table first.
- The "small" table is only small today. A hint stays in the code after the table grows; the threshold re-checks the size on every run.

There's no official size to aim for; this course's rule of thumb is to keep forced broadcasts to tens of MB. If you raise the threshold, watch executor memory and the broadcast timeout (`spark.sql.broadcastTimeout`, 300 seconds by default).

## Common Mistakes

- **Assuming every small DataFrame auto-broadcasts.** File-based tables do, because Spark reads the file size. DataFrames made from Python lists or RDDs have no planner estimate, so you get a broadcast only if AQE switches at runtime (after the shuffle) or you add `broadcast()`.
- **Trying to broadcast the preserved side of an outer join.** In a left join every left row must appear, so only the right side can be the broadcast side. `broadcast()` on the left side is ignored.
- **Not checking the plan.** Before adding hints, run `explain()`. If you already see `BroadcastHashJoin`, the hint changes nothing.
- **Leaving `spark.sql.autoBroadcastJoinThreshold` at `-1`.** Useful for demos and debugging, but in production it turns every join into a shuffle join.

## Key Takeaways

- A broadcast join copies the small table to every executor, so the large table isn't shuffled.
- Spark auto-broadcasts a side whose estimated size is under `spark.sql.autoBroadcastJoinThreshold` (10 MB default; `-1` disables).
- AQE can switch a sort-merge join to a broadcast join at runtime, after measuring the shuffle output. Look for `isFinalPlan=true` and `AQEShuffleRead local`.
- `broadcast()` or `/*+ BROADCAST(t) */` forces a broadcast up front, even above the threshold.
- In the physical plan, `BroadcastHashJoin` + `BroadcastExchange` means broadcast; `SortMergeJoin` with `Exchange` on both sides means shuffle.

## Practice

These use `orders` and `customers` (the Parquet versions) from this lesson. Run this first so every answer starts from the same setting:

```python
spark.conf.set("spark.sql.autoBroadcastJoinThreshold", -1)   # no auto-broadcast
```

**1. With auto-broadcast switched off, compute total `amount` per `city` without shuffling orders. Show the cities in order.**

<details><summary>Show answer</summary>

```python
(orders.join(broadcast(customers), on="customer_id")
    .groupBy("city")
    .agg(F.sum("amount").cast("long").alias("total_amount"))
    .orderBy("city")
    .show())
```

```
+------+------------+
|  city|total_amount|
+------+------------+
|City_0|  4999500000|
|City_1|  4999600000|
|City_2|  4999700000|
|City_3|  4999800000|
|City_4|  4999900000|
|City_5|  5000000000|
|City_6|  5000100000|
|City_7|  5000200000|
|City_8|  5000300000|
|City_9|  5000400000|
+------+------------+
```

`broadcast()` still works with the threshold at `-1`, because a hint takes priority over the size check.

</details>

**2. Write a function `join_strategy(df)` that returns `"broadcast"` if the DataFrame's physical plan contains a `BroadcastHashJoin`, otherwise `"shuffle"`. Test it on the join from question 1 and on the same join without `broadcast()`.**

<details><summary>Show answer</summary>

```python
import io
import contextlib

def join_strategy(df):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):   # explain() prints; capture it
        df.explain()
    return "broadcast" if "BroadcastHashJoin" in buf.getvalue() else "shuffle"

print(join_strategy(orders.join(broadcast(customers), on="customer_id")))
print(join_strategy(orders.join(customers, on="customer_id")))
```

```
broadcast
shuffle
```

</details>

**3. Using `join_strategy`, check what happens when you put `broadcast()` on the *left* side of a left join (`broadcast(orders).join(customers, "customer_id", "left")`), and then on the right side.**

<details><summary>Show answer</summary>

```python
print(join_strategy(broadcast(orders).join(customers, "customer_id", "left")))
print(join_strategy(orders.join(broadcast(customers), "customer_id", "left")))
```

```
shuffle
broadcast
```

A left join must keep every left row, so the left side can't be the broadcast side. Spark ignores that hint and falls back to a sort-merge join. Broadcasting the right side works.

</details>

## Next Lesson

Broadcast joins solve the "one small table" case. But what if both tables are large and one key holds most of the rows? In **Lesson 26: Data Skew**, we'll measure skew, watch AQE split it, and fix what AQE can't.
