---
title: "Catalyst Optimizer — How Spark Rewrites Your Queries"
description: "See PySpark's Catalyst optimizer at work in real Spark 4 explain() output: predicate pushdown, column and partition pruning, constant folding, what UDFs block, and how AQE re-plans at run time."
order: 21
module: "spark-internals"
module_title: "Spark Internals"
tags: ["pyspark", "catalyst", "optimizer", "explain", "query plan", "aqe", "intermediate"]
prev_slug: "shuffles"
next_slug: "repartition-vs-coalesce"
---

# Catalyst Optimizer — How Spark Rewrites Your Queries

## What You'll Learn
- The four plans Catalyst produces, read from a real `explain(True)`
- Predicate pushdown, column pruning, partition pruning and constant folding, each shown in a plan
- What Catalyst does *not* do by default (join reordering)
- Why UDFs and RDDs block the optimizer
- How Adaptive Query Execution changes the plan while the query runs

## The Payoff Lesson

Several earlier promises come together here:

- **Lesson 17**: UDFs are a black box to the optimizer. Here's the plan that proves it.
- **Lesson 18**: Spark waits so it can optimize. Here's what it does with the wait.
- **Lesson 20**: filters get pushed below shuffles. Here's the machinery.

## What Catalyst Does

A DataFrame query, or a SQL query, is a **description** of the result you want. Catalyst, Spark's query optimizer, turns that description into an efficient **physical plan**. Optimizations show up best on files, so we'll write our 10,000 employees to Parquet first, once as plain files and once partitioned by department:

```python
from pyspark.sql import SparkSession
from pyspark.sql.functions import col, lit, udf

spark = SparkSession.builder.appName("Catalyst").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

data = [(i, f"dept_{i % 5}", i * 100, f"city_{i % 10}") for i in range(10000)]
source = spark.createDataFrame(data, ["id", "department", "salary", "city"])
source.write.mode("overwrite").parquet("data/employees")
source.write.mode("overwrite").partitionBy("department").parquet("data/employees_by_dept")

df = spark.read.parquet("data/employees")
```

## The Four Plans

```python
result = df.select("id", "department", "salary", "city") \
    .filter(col("salary") > 50000) \
    .groupBy("department") \
    .avg("salary")

result.explain(True)
```

### Expected Output
```
== Parsed Logical Plan ==
'Aggregate ['department], ['department, unresolvedalias('avg(salary#7L))]
+- Filter (salary#7L > cast(50000 as bigint))
   +- Project [id#5L, department#6, salary#7L, city#8]
      +- Relation [id#5L,department#6,salary#7L,city#8] parquet

== Analyzed Logical Plan ==
department: string, avg(salary): double
Aggregate [department#6], [department#6, avg(salary#7L) AS avg(salary)#15]
+- Filter (salary#7L > cast(50000 as bigint))
   +- Project [id#5L, department#6, salary#7L, city#8]
      +- Relation [id#5L,department#6,salary#7L,city#8] parquet

== Optimized Logical Plan ==
Aggregate [department#6], [department#6, avg(salary#7L) AS avg(salary)#15]
+- Project [department#6, salary#7L]
   +- Filter (isnotnull(salary#7L) AND (salary#7L > 50000))
      +- Relation [id#5L,department#6,salary#7L,city#8] parquet

== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- HashAggregate(keys=[department#6], functions=[avg(salary#7L)], output=[department#6, avg(salary)#15])
   +- Exchange hashpartitioning(department#6, 200), ENSURE_REQUIREMENTS, [plan_id=53]
      +- HashAggregate(keys=[department#6], functions=[partial_avg(salary#7L)], output=[department#6, sum#18, count#19L])
         +- Filter (isnotnull(salary#7L) AND (salary#7L > 50000))
            +- FileScan parquet [department#6,salary#7L] Batched: true, DataFilters: [isnotnull(salary#7L), (salary#7L > 50000)], Format: Parquet, Location: InMemoryFileIndex(1 paths)[file:/tmp/pyspark-run/g3/data/employees], PartitionFilters: [], PushedFilters: [IsNotNull(salary), GreaterThan(salary,50000)], ReadSchema: struct<department:string,salary:bigint>
```

1. **Parsed Logical Plan**: your query as written. Names starting with `'` aren't resolved yet.
2. **Analyzed Logical Plan**: every column is matched to the table and given a type (`salary#7L` is a `bigint`; the `L` marks a long). A misspelled column fails here, with an `UNRESOLVED_COLUMN` error.
3. **Optimized Logical Plan**: Catalyst's rule-based rewrites. Compare it with the analyzed plan: the `Project` of four columns became a `Project` of two, *above* the filter, and the filter gained `isnotnull(salary)`.
4. **Physical Plan**: how it will actually run. Spark chose a two-step hash aggregation around an `Exchange` (shuffle), and the whole thing sits inside `AdaptiveSparkPlan`, so it may still change at run time.

## The Optimizations, in the Plan

### 1. Predicate pushdown

Look at the `FileScan parquet` line above. It lists `PushedFilters: [IsNotNull(salary), GreaterThan(salary,50000)]`. The filter has been handed to the Parquet reader itself. Parquet stores minimum and maximum values for each chunk of rows (a row group), so on large files the reader can skip whole chunks that can't match. Our small files have one row group each, so here the gain is tiny; on a multi-gigabyte table it can be most of the scan. The `Filter` above the scan stays as a safety net, because skipping works per chunk, not per row. (The `Location` part of each scan line shows where the files are on your machine, so yours will differ.)

### 2. Column pruning

Same line: `ReadSchema: struct<department:string,salary:bigint>`. We asked for four columns, but only two are needed for the answer, so only two are read. Parquet stores each column separately, so the `id` and `city` data never leaves the disk. On a 50-column table where you use 3, that's most of the I/O gone.

This doesn't depend on how you got the schema. Pruning works from the columns the query uses; an explicit schema (Lesson 7) helps for other reasons: it saves Spark an extra pass over the data to infer types, and it prevents wrong types.

### 3. Partition pruning

When data is partitioned into folders (`department=dept_1/`, `department=dept_2/`, …), a filter on the partition column decides which folders are opened at all:

```python
by_dept = spark.read.parquet("data/employees_by_dept")
by_dept.filter(col("department") == "dept_1").select("id", "salary").explain()
```

### Expected Output
```
== Physical Plan ==
*(1) Project [id#20L, salary#21L]
+- *(1) ColumnarToRow
   +- FileScan parquet [id#20L,salary#21L,department#23] Batched: true, DataFilters: [], Format: Parquet, Location: InMemoryFileIndex(1 paths)[file:/tmp/pyspark-run/g3/data/employees_by_dept], PartitionFilters: [isnotnull(department#23), (department#23 = dept_1)], PushedFilters: [], ReadSchema: struct<id:bigint,salary:bigint>
```

`PartitionFilters: [isnotnull(department#23), (department#23 = dept_1)]` means only the `department=dept_1` folder is listed and read. The other four are never opened.

### 4. Constant folding

```python
df.filter(col("salary") > lit(365) * 24 * 100).explain()
```

### Expected Output
```
== Physical Plan ==
*(1) Filter (isnotnull(salary#7L) AND (salary#7L > 876000))
+- *(1) ColumnarToRow
   +- FileScan parquet [id#5L,department#6,salary#7L,city#8] Batched: true, DataFilters: [isnotnull(salary#7L), (salary#7L > 876000)], Format: Parquet, Location: InMemoryFileIndex(1 paths)[file:/tmp/pyspark-run/g3/data/employees], PartitionFilters: [], PushedFilters: [IsNotNull(salary), GreaterThan(salary,876000)], ReadSchema: struct<id:bigint,department:string,salary:bigint,city:string>
```

We wrote `lit(365) * 24 * 100`, a Spark expression, so Python didn't do the arithmetic. Catalyst computed it once at planning time: the plan says `salary#7L > 876000` and the pushed filter reads `GreaterThan(salary,876000)`. The same happens in SQL (`WHERE salary > 365 * 24 * 100`).

### 5. Filter pushdown through joins

```python
customers = spark.createDataFrame(
    [(1, "Asha", "Mumbai"), (2, "Ben", "Pune"), (3, "Chen", "Mumbai")],
    ["customer_id", "name", "city"],
)
orders = spark.createDataFrame(
    [(101, 1, 250.0), (102, 2, 80.0), (103, 3, 120.0), (104, 1, 60.0)],
    ["order_id", "customer_id", "amount"],
)

orders.join(customers, on="customer_id") \
    .filter(col("city") == "Mumbai") \
    .explain()
```

### Expected Output
```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- Project [customer_id#29L, order_id#28L, amount#30, name#26, city#27]
   +- SortMergeJoin [customer_id#29L], [customer_id#25L], Inner
      :- Sort [customer_id#29L ASC NULLS FIRST], false, 0
      :  +- Exchange hashpartitioning(customer_id#29L, 200), ENSURE_REQUIREMENTS, [plan_id=106]
      :     +- Filter isnotnull(customer_id#29L)
      :        +- Scan ExistingRDD[order_id#28L,customer_id#29L,amount#30]
      +- Sort [customer_id#25L ASC NULLS FIRST], false, 0
         +- Exchange hashpartitioning(customer_id#25L, 200), ENSURE_REQUIREMENTS, [plan_id=107]
            +- Filter ((isnotnull(city#27) AND (city#27 = Mumbai)) AND isnotnull(customer_id#25L))
               +- Scan ExistingRDD[customer_id#25L,name#26,city#27]
```

We filtered *after* the join; Catalyst moved `city = Mumbai` onto the customers side, below its `Exchange`, so fewer rows are shuffled. It also added `isnotnull(customer_id)` on both sides, because an inner join can never match a null key.

### What Catalyst doesn't do by default: join reordering

You may read that Catalyst "reorders your joins". Cost-based join reordering exists, but it's **off by default** and needs table statistics collected with `ANALYZE TABLE ... COMPUTE STATISTICS`:

```python
print("CBO:", spark.conf.get("spark.sql.cbo.enabled"))
print("Join reorder:", spark.conf.get("spark.sql.cbo.joinReorder.enabled"))
```

### Expected Output
```
CBO: false
Join reorder: false
```

So with default settings, Spark keeps the join order you wrote. (One rule-based exception: in a chain of inner joins, a join that has no join condition is moved later so it doesn't turn into a cross join early.) What it does decide is the *strategy* for each join (broadcast or sort-merge), and AQE can revise that at run time. Joining the biggest tables last, after filters have shrunk the others, is still your job.

## What Blocks Catalyst

### Python UDFs

```python
@udf("boolean")
def is_high_salary(salary):
    return salary is not None and salary > 50000

df.filter(is_high_salary(col("salary"))).select("id", "salary").explain()
```

### Expected Output
```
== Physical Plan ==
*(1) Project [id#5L, salary#7L]
+- *(1) Filter pythonUDF0#32: boolean
   +- ArrowEvalPython [is_high_salary(salary#7L)#31], [pythonUDF0#32], 101
      +- FileScan parquet [id#5L,salary#7L] Batched: true, DataFilters: [], Format: Parquet, Location: InMemoryFileIndex(1 paths)[file:/tmp/pyspark-run/g3/data/employees], PartitionFilters: [], PushedFilters: [], ReadSchema: struct<id:bigint,salary:bigint>
```

`PushedFilters: []`. Catalyst can't translate Python code into a Parquet filter, so every row is read, sent through `ArrowEvalPython` to Python, and only then filtered. Column pruning still works (only `id` and `salary` are read), because Spark knows which columns the UDF receives. Compare `PushedFilters` in the first plan of this lesson, from the same condition written as `col("salary") > 50000`.

### RDD code

`df.rdd` turns a DataFrame into an RDD of Python `Row` objects. From that point on Spark sees only opaque Python functions:

```python
high = df.rdd.filter(lambda row: row.salary > 50000).map(lambda row: (row.id, row.salary))
print(high.take(2))
```

### Expected Output
```
[(2048, 204800), (2049, 204900)]
```

The answer is right, but there was no pushdown, no pruning, and every row was converted into a Python object. Prefer the DataFrame API unless you truly need RDDs (and on Spark Connect or Databricks serverless, RDDs aren't available at all).

## Catalyst Plus AQE: Planning Twice

Catalyst plans before anything runs, using estimates. **Adaptive Query Execution**, on by default since Spark 3.2, re-plans after each shuffle stage using real sizes ([performance tuning guide](https://spark.apache.org/docs/latest/sql-performance-tuning.html)). It does three main things:

- **Coalesces shuffle partitions**: merges the 200 planned partitions down to what the data needs (Lesson 19)
- **Switches join strategy**: turns a sort-merge join into a broadcast join when one side turns out smaller than the broadcast threshold
- **Splits skewed partitions** in sort-merge joins (Lesson 26)

You see this in the plan after an action:

```python
result.collect()
result.explain()
```

### Expected Output
```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=true
+- == Final Plan ==
   ResultQueryStage 1
   +- *(2) HashAggregate(keys=[department#6], functions=[avg(salary#7L)])
      +- AQEShuffleRead coalesced
         +- ShuffleQueryStage 0
            +- Exchange hashpartitioning(department#6, 200), ENSURE_REQUIREMENTS, [plan_id=154]
               +- *(1) HashAggregate(keys=[department#6], functions=[partial_avg(salary#7L)])
                  +- *(1) Filter (isnotnull(salary#7L) AND (salary#7L > 50000))
                     +- *(1) ColumnarToRow
                        +- FileScan parquet [department#6,salary#7L] Batched: true, DataFilters: [isnotnull(salary#7L), (salary#7L > 50000)], Format: Parquet, Location: InMemoryFileIndex(1 paths)[file:/tmp/pyspark-run/g3/data/employees], PartitionFilters: [], PushedFilters: [IsNotNull(salary), GreaterThan(salary,50000)], ReadSchema: struct<department:string,salary:bigint>
+- == Initial Plan ==
   HashAggregate(keys=[department#6], functions=[avg(salary#7L)])
   +- Exchange hashpartitioning(department#6, 200), ENSURE_REQUIREMENTS, [plan_id=53]
      +- HashAggregate(keys=[department#6], functions=[partial_avg(salary#7L)])
         +- Filter (isnotnull(salary#7L) AND (salary#7L > 50000))
            +- FileScan parquet [department#6,salary#7L] Batched: true, DataFilters: [isnotnull(salary#7L), (salary#7L > 50000)], Format: Parquet, Location: InMemoryFileIndex(1 paths)[file:/tmp/pyspark-run/g3/data/employees], PartitionFilters: [], PushedFilters: [IsNotNull(salary), GreaterThan(salary,50000)], ReadSchema: struct<department:string,salary:bigint>
```

`AQEShuffleRead coalesced` is AQE at work. The `*(1)`, `*(2)` prefixes are **whole-stage code generation**: Spark compiled those operators into one tight Java function per stage instead of passing rows from operator to operator.

## Common Mistakes

- **Assuming your query runs as written.** Catalyst rewrites it. `explain()` shows what actually runs.
- **Micro-optimizing what Catalyst already does.** You don't need to move filters before selects by hand. Spend the effort where Catalyst can't help: data layout (partitioning, file sizes), join choices, and avoiding UDFs.
- **Hiding conditions in UDFs.** `col("salary") > 50000` is pushed into the file reader; `is_high_salary(col("salary"))` is not.
- **Expecting automatic join reordering.** It's off by default; write joins in a sensible order.

## Practice

**1.** Read `data/employees`, keep `city == "city_3"`, and select `id` and `salary`. Find the pushed filter and the read schema in the plan.

<details><summary>Show answer</summary>

```python
df.filter(col("city") == "city_3").select("id", "salary").explain()
```

```
== Physical Plan ==
*(1) Project [id#5L, salary#7L]
+- *(1) Filter (isnotnull(city#8) AND (city#8 = city_3))
   +- *(1) ColumnarToRow
      +- FileScan parquet [id#5L,salary#7L,city#8] Batched: true, DataFilters: [isnotnull(city#8), (city#8 = city_3)], Format: Parquet, Location: InMemoryFileIndex(1 paths)[file:/tmp/pyspark-run/g3/data/employees], PartitionFilters: [], PushedFilters: [IsNotNull(city), EqualTo(city,city_3)], ReadSchema: struct<id:bigint,salary:bigint,city:string>
```

`PushedFilters: [IsNotNull(city), EqualTo(city,city_3)]` and `ReadSchema: struct<id:bigint,salary:bigint,city:string>`. `city` is read because the filter needs it, even though it isn't in the output.

</details>

**2.** On `data/employees_by_dept`, filter to departments `dept_1` and `dept_2` with `isin`. Is it a partition filter or a pushed filter?

<details><summary>Show answer</summary>

```python
by_dept.filter(col("department").isin("dept_1", "dept_2")).select("id").explain()
```

```
== Physical Plan ==
*(1) Project [id#20L]
+- *(1) ColumnarToRow
   +- FileScan parquet [id#20L,department#23] Batched: true, DataFilters: [], Format: Parquet, Location: InMemoryFileIndex(1 paths)[file:/tmp/pyspark-run/g3/data/employees_by_dept], PartitionFilters: [department#23 IN (dept_1,dept_2)], PushedFilters: [], ReadSchema: struct<id:bigint>
```

A partition filter: `department` is the folder column, so Spark opens only two of the five folders.

</details>

**3.** Rewrite the UDF filter from this lesson with a built-in expression and confirm the filter is pushed down again.

<details><summary>Show answer</summary>

```python
df.filter(col("salary").isNotNull() & (col("salary") > 50000)).select("id", "salary").explain()
```

```
== Physical Plan ==
*(1) Filter (isnotnull(salary#7L) AND (salary#7L > 50000))
+- *(1) ColumnarToRow
   +- FileScan parquet [id#5L,salary#7L] Batched: true, DataFilters: [isnotnull(salary#7L), (salary#7L > 50000)], Format: Parquet, Location: InMemoryFileIndex(1 paths)[file:/tmp/pyspark-run/g3/data/employees], PartitionFilters: [], PushedFilters: [IsNotNull(salary), GreaterThan(salary,50000)], ReadSchema: struct<id:bigint,salary:bigint>
```

`PushedFilters: [IsNotNull(salary), GreaterThan(salary,50000)]`, and no `ArrowEvalPython` step.

</details>

## Key Takeaways

- Catalyst builds four plans: parsed, analyzed, optimized and physical. `explain(True)` shows them all.
- In file scans, look for `PushedFilters` (predicate pushdown), `ReadSchema` (column pruning) and `PartitionFilters` (partition pruning).
- Cost-based join reordering is off by default; Spark picks join *strategies*, not join *order*.
- Python UDFs and RDD code block pushdown, because Catalyst can't see inside Python.
- AQE re-plans at run time: it coalesces partitions, switches joins to broadcast, and splits skew.

## Next Lesson

We've used `repartition` and `coalesce` a few times. In **Lesson 22: Repartition vs Coalesce**, we'll compare them properly and look at the modern ways to control output file sizes.
