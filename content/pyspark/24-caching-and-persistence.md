---
title: "Caching and Persistence — Speed Up Repeated Queries"
description: "Learn when and how to use cache() and persist() in PySpark, which storage levels exist in Python, how to check what is cached, and where caching isn't available."
order: 24
module: "real-world-patterns"
module_title: "Real-World Patterns"
tags: ["pyspark", "cache", "persist", "storage levels", "performance", "intermediate"]
prev_slug: "etl-pipeline"
next_slug: "broadcast-joins"
---

# Caching and Persistence — Speed Up Repeated Queries

## What You'll Learn
- Why reusing a DataFrame normally means recomputing it
- How `cache()` and `persist()` work, and the default storage level
- Which storage levels exist in PySpark (fewer than many tutorials list)
- How to see what's cached, from the plan and from the Spark UI
- When caching helps, when it hurts, and where it isn't available

## The Recomputation Problem

From Lesson 18: every action runs the whole chain from the source. Use the same DataFrame in two actions and Spark computes it twice.

```python
import json
import urllib.request
from pyspark.sql import SparkSession
from pyspark import StorageLevel
from pyspark.sql.functions import col, count, avg, sum as spark_sum

spark = SparkSession.builder.appName("Caching").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

data = [(i, f"dept_{i % 5}", i * 100) for i in range(100000)]
df = spark.createDataFrame(data, ["id", "department", "salary"])

# An "expensive" chain we want to reuse
enriched = df.filter(col("salary") > 5_000_000) \
    .withColumn("tax", col("salary") * 0.3) \
    .withColumn("net", col("salary") * 0.7)

enriched.groupBy("department").avg("salary").orderBy("department").show()  # computes enriched
enriched.groupBy("department").count().orderBy("department").show()        # computes it AGAIN
```

### Expected Output
```
+----------+-----------+
|department|avg(salary)|
+----------+-----------+
|    dept_0|  7500000.0|
|    dept_1|  7499850.0|
|    dept_2|  7499950.0|
|    dept_3|  7500050.0|
|    dept_4|  7500150.0|
+----------+-----------+

+----------+-----+
|department|count|
+----------+-----+
|    dept_0| 9999|
|    dept_1|10000|
|    dept_2|10000|
|    dept_3|10000|
|    dept_4|10000|
+----------+-----+
```

Here the chain is cheap. In a real pipeline it might be three joins over a billion rows, and you'd pay for them twice.

## The Fix: cache()

`cache()` marks the DataFrame so that the first action stores the result and later actions read the stored copy. To see what's stored, we'll use a small helper that asks the Spark UI's REST API (the same data as the UI's **Storage** tab; it works locally, not on Spark Connect or Databricks serverless):

```python
sc = spark.sparkContext

def cached_data():
    url = f"{sc.uiWebUrl}/api/v1/applications/{sc.applicationId}/storage/rdd"
    return [
        f"{r['numCachedPartitions']}/{r['numPartitions']} partitions cached, "
        f"in memory: {r['memoryUsed'] > 0}, on disk: {r['diskUsed'] > 0}"
        for r in json.load(urllib.request.urlopen(url))
    ]

enriched.cache()
print("After cache():  ", cached_data(), "| is_cached:", enriched.is_cached)

enriched.groupBy("department").avg("salary").orderBy("department").show()
print("After 1st action:", cached_data())
```

### Expected Output
```
After cache():   [] | is_cached: True
+----------+-----------+
|department|avg(salary)|
+----------+-----------+
|    dept_0|  7500000.0|
|    dept_1|  7499850.0|
|    dept_2|  7499950.0|
|    dept_3|  7500050.0|
|    dept_4|  7500150.0|
+----------+-----------+

After 1st action: ['4/4 partitions cached, in memory: True, on disk: False']
```

`cache()` itself stored nothing: it's lazy, like a transformation. The first action computed `enriched` and kept all 4 partitions in memory. Later actions read them back, and the plan shows it:

```python
enriched.groupBy("department").count().explain()
```

### Expected Output
```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- HashAggregate(keys=[department#1], functions=[count(1)])
   +- Exchange hashpartitioning(department#1, 200), ENSURE_REQUIREMENTS, [plan_id=228]
      +- HashAggregate(keys=[department#1], functions=[partial_count(1)])
         +- InMemoryTableScan [department#1]
               +- InMemoryRelation [id#0L, department#1, salary#2L, tax#3, net#4], StorageLevel(disk, memory, deserialized, 1 replicas)
                     +- *(1) Project [id#0L, department#1, salary#2L, (cast(salary#2L as double) * 0.3) AS tax#3, (cast(salary#2L as double) * 0.7) AS net#4]
                        +- *(1) Filter (isnotnull(salary#2L) AND (salary#2L > 5000000))
                           +- *(1) Scan ExistingRDD[id#0L,department#1,salary#2L]
```

`InMemoryTableScan` reads the cached copy; the original `Filter` and `Scan` appear under `InMemoryRelation` only to describe what was cached. They won't run again while the cache is in place.

## cache() vs persist()

`cache()` is `persist()` with the default storage level. For DataFrames that default is **`MEMORY_AND_DISK_DESER`**: keep partitions in memory, spill to disk what doesn't fit ([DataFrame.persist reference](https://spark.apache.org/docs/latest/api/python/reference/pyspark.sql/api/pyspark.sql.DataFrame.persist.html)). Check it yourself:

```python
print(enriched.storageLevel)
print(enriched.storageLevel == StorageLevel.MEMORY_AND_DISK_DESER)
```

### Expected Output
```
Disk Memory Deserialized 1x Replicated
True
```

`persist()` lets you choose another level. These are the ones PySpark has:

| Level | What it does | Use when |
|---|---|---|
| `MEMORY_AND_DISK_DESER` | Default for DataFrames. Memory first, the rest on disk | Almost always |
| `MEMORY_AND_DISK` | Like the default, with partitions stored serialized | Memory is tight |
| `MEMORY_ONLY` | Memory only; partitions that don't fit are recomputed when needed | Plenty of memory, cheap to recompute |
| `DISK_ONLY` | Local disk only | Large, reused, expensive to recompute |
| `..._2`, `DISK_ONLY_3` | Same, replicated on 2 (or 3) nodes | You can't afford to recompute after losing an executor |

```python
on_disk = df.persist(StorageLevel.DISK_ONLY)
on_disk.count()
print(cached_data())
on_disk.unpersist()
```

### Expected Output
```
['4/4 partitions cached, in memory: True, on disk: False', '4/4 partitions cached, in memory: False, on disk: True']
```

The first entry is `enriched` (still in memory); the second is `df`, on disk only.

### The levels that don't exist in Python

Many tutorials list `MEMORY_ONLY_SER` and `MEMORY_AND_DISK_SER`. They're Java and Scala levels. In PySpark they don't exist:

```python
try:
    StorageLevel.MEMORY_ONLY_SER
except AttributeError as e:
    print("AttributeError:", e)
```

### Expected Output
```
AttributeError: type object 'StorageLevel' has no attribute 'MEMORY_ONLY_SER'
```

The Spark programming guide explains why: in Python, stored objects are always serialized, so a separate "serialized" choice adds nothing ([RDD persistence](https://spark.apache.org/docs/latest/rdd-programming-guide.html#rdd-persistence)). And for DataFrames, Spark caches in its own compressed **columnar** format, scanning only the columns a query needs ([performance tuning guide](https://spark.apache.org/docs/latest/sql-performance-tuning.html)).

## Caching a Table for SQL

The same works by table name, which is handy when the rest of your code is SQL:

```python
df.createOrReplaceTempView("employees")
spark.catalog.cacheTable("employees")
spark.sql("SELECT department, COUNT(*) AS n FROM employees GROUP BY department ORDER BY department").show()
print("Cached:", spark.catalog.isCached("employees"))
spark.catalog.uncacheTable("employees")
print("Cached:", spark.catalog.isCached("employees"))
```

### Expected Output
```
+----------+-----+
|department|    n|
+----------+-----+
|    dept_0|20000|
|    dept_1|20000|
|    dept_2|20000|
|    dept_3|20000|
|    dept_4|20000|
+----------+-----+

Cached: True
Cached: False
```

## When to Cache

Cache a DataFrame when it is **both**:

1. **Expensive to compute** (joins, aggregations, wide reads), and
2. **Used more than once** (several actions, or several outputs built from it)

The classic case is one enriched table feeding several outputs:

```python
summary_inputs = enriched.cache()

summary_inputs.groupBy("department").agg(spark_sum("net").alias("total_net")) \
    .write.mode("overwrite").parquet("data/cache_demo/net_by_dept")
summary_inputs.groupBy("department").agg(avg("tax").alias("avg_tax")) \
    .write.mode("overwrite").parquet("data/cache_demo/tax_by_dept")
print("Rows used for both outputs:", summary_inputs.count())

summary_inputs.unpersist()
```

### Expected Output
```
Rows used for both outputs: 49999
```

Without the cache, the filter and the two `withColumn`s would run once per output.

## When NOT to Cache

- **Used once.** Caching costs memory and an extra write; with a single use you get nothing back.
- **Cheap to recompute.** Re-reading a Parquet file with column pruning and pushed filters (Lesson 21) is often as fast as reading a cache, and a cache can't benefit from new filters.
- **Too big for memory.** It spills to disk and competes with shuffles and joins for executor memory.
- **Before a filter.** Cache the filtered result you reuse, not the full table.

## Removing Cached Data

```python
enriched.unpersist()                  # one DataFrame
spark.catalog.clearCache()            # everything in this session
print("Still cached:", cached_data(), "| is_cached:", enriched.is_cached)
```

### Expected Output
```
Still cached: [] | is_cached: False
```

Cached data stays until you unpersist it, Spark evicts it under memory pressure, or the application ends. In long-running jobs and notebooks, unpersist what you're done with.

## Where Caching Is Limited

On **Databricks serverless** compute (including the free edition), `df.cache()`, `persist()` and `unpersist()` work only on serverless environment version 5 or later with a preview feature enabled, while `CACHE TABLE`, `spark.catalog.cacheTable()`, `clearCache()` and `df.checkpoint()` raise an exception. The Spark UI isn't available there either ([Databricks serverless limitations](https://docs.databricks.com/aws/en/compute/serverless/limitations)). On a classic cluster or your own machine, everything in this lesson works.

## Common Mistakes

- **Caching everything "just in case".** Each cache takes executor memory that shuffles and joins also need.
- **Forgetting `cache()` is lazy.** Nothing is stored until an action runs. If you want it filled now, follow it with `count()`.
- **Never unpersisting.** Old caches pile up in long sessions.
- **Using `MEMORY_ONLY_SER` from a Scala tutorial.** It raises `AttributeError` in PySpark.

## Practice

**1.** Cache `df.filter(col("department") == "dept_2")`, run `count()` on it, and confirm with `is_cached` and `cached_data()` that it's stored. Then unpersist it.

<details><summary>Show answer</summary>

```python
dept2 = df.filter(col("department") == "dept_2").cache()
print("Rows:", dept2.count())
print(dept2.is_cached, cached_data())
dept2.unpersist()
```

```
Rows: 20000
True ['4/4 partitions cached, in memory: True, on disk: False']
```

</details>

**2.** Persist `enriched` with `MEMORY_ONLY` and print its storage level. How does it differ from the default?

<details><summary>Show answer</summary>

```python
mem_only = enriched.persist(StorageLevel.MEMORY_ONLY)
print(mem_only.storageLevel)
mem_only.unpersist()
```

```
Memory Serialized 1x Replicated
```

No "Disk" in the level: partitions that don't fit in memory are recomputed instead of spilled. It's also stored serialized, where the default keeps deserialized data.

</details>

**3.** Look at the plan of `enriched.groupBy("department").count()` with and without a cache. Which operator tells you the cache is used?

<details><summary>Show answer</summary>

```python
enriched.groupBy("department").count().explain()
enriched.cache()
enriched.groupBy("department").count().explain()
enriched.unpersist()
```

```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- HashAggregate(keys=[department#1], functions=[count(1)])
   +- Exchange hashpartitioning(department#1, 200), ENSURE_REQUIREMENTS, [plan_id=678]
      +- HashAggregate(keys=[department#1], functions=[partial_count(1)])
         +- Project [department#1]
            +- Filter (isnotnull(salary#2L) AND (salary#2L > 5000000))
               +- Scan ExistingRDD[id#0L,department#1,salary#2L]


== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- HashAggregate(keys=[department#1], functions=[count(1)])
   +- Exchange hashpartitioning(department#1, 200), ENSURE_REQUIREMENTS, [plan_id=705]
      +- HashAggregate(keys=[department#1], functions=[partial_count(1)])
         +- InMemoryTableScan [department#1]
               +- InMemoryRelation [id#0L, department#1, salary#2L, tax#3, net#4], StorageLevel(disk, memory, deserialized, 1 replicas)
                     +- *(1) Project [id#0L, department#1, salary#2L, (cast(salary#2L as double) * 0.3) AS tax#3, (cast(salary#2L as double) * 0.7) AS net#4]
                        +- *(1) Filter (isnotnull(salary#2L) AND (salary#2L > 5000000))
                           +- *(1) Scan ExistingRDD[id#0L,department#1,salary#2L]
```

Without the cache, the plan scans the source (`Scan ExistingRDD`) and filters. With it, `InMemoryTableScan` reads the cached data.

</details>

## Key Takeaways

- Cache DataFrames that are expensive **and** reused. `cache()` is lazy; the first action fills it.
- The DataFrame default level is `MEMORY_AND_DISK_DESER`. PySpark has no `_SER` levels.
- Check caching with `is_cached`, `storageLevel`, `InMemoryTableScan` in the plan, and the Storage tab.
- Unpersist when done. On Databricks serverless, only `cache`/`persist`/`unpersist` (with conditions) are supported.

## Next Lesson

In Lesson 20 we saw that joins shuffle both sides unless one side is broadcast. In **Lesson 25: Broadcast Joins**, we'll look at how to make Spark broadcast small tables, and when it does it on its own.
