---
title: "Lazy Evaluation and the DAG — Why Spark Waits"
description: "Understand PySpark's lazy evaluation, transformations vs actions, how Spark turns your code into stages, and how to read a Spark 4 explain() plan with AQE."
order: 18
module: "spark-internals"
module_title: "Spark Internals"
tags: ["pyspark", "lazy evaluation", "dag", "transformations", "actions", "explain", "aqe", "intermediate"]
prev_slug: "udfs"
next_slug: "partitions"
---

# Lazy Evaluation and the DAG — Why Spark Waits

## What You'll Learn
- Why Spark doesn't run your code line by line
- The difference between transformations and actions, and how to prove which is which
- What the DAG and its stages are
- How to read `explain()` output in Spark 4, including the `AdaptiveSparkPlan` wrapper
- Why the plan you see before an action isn't always the plan that runs

## The Mystery From Lesson 2

In Lesson 2 we said PySpark is lazy: you write `df.filter(...)` and nothing happens until you call `.show()`. Now let's see why, and prove it.

## Transformations vs Actions

**Transformations** describe a new DataFrame. Spark records them and runs nothing:
`select`, `filter`/`where`, `withColumn`, `groupBy(...).agg(...)`, `join`, `orderBy`, `distinct`, `union`, `repartition`

**Actions** ask for a result, so Spark has to compute:
`show`, `count`, `collect`, `first`, `take`, `toPandas`, and writing with `df.write...`

You don't have to take this on trust. Spark numbers every job it runs, and the SparkContext's status tracker can list them:

```python
from pyspark.sql import SparkSession
from pyspark.sql.functions import col

spark = SparkSession.builder.appName("LazyEval").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")
tracker = spark.sparkContext.statusTracker()

data = [
    ("Alice", "Engineering", 120000),
    ("Bob", "Marketing", 95000),
    ("Charlie", "Engineering", 130000),
    ("Diana", "Sales", 88000),
    ("Eve", "Marketing", 92000),
]
df = spark.createDataFrame(data, ["name", "department", "salary"])

# Three transformations
filtered = df.filter(col("salary") > 90000)
selected = filtered.select("name", "salary")
sorted_df = selected.orderBy(col("salary").desc())

print("Jobs run after the transformations:", len(tracker.getJobIdsForGroup()))

sorted_df.show()  # an action

print("Jobs run after show():", len(tracker.getJobIdsForGroup()))
```

### Expected Output
```
Jobs run after the transformations: 0
+-------+------+
|   name|salary|
+-------+------+
|Charlie|130000|
|  Alice|120000|
|    Bob| 95000|
|    Eve| 92000|
+-------+------+

Jobs run after show(): 1
```

Zero jobs until the action, then one. (The status tracker lives on `spark.sparkContext`, which isn't available on Spark Connect or Databricks serverless; there, use the Spark UI or query history instead.)

## Why Does Spark Wait?

Because seeing the whole chain lets it optimize. Look at these two queries, written in a different order:

```python
a = df.select("name", "salary").filter(col("salary") > 100000)
b = df.filter(col("salary") > 100000).select("name", "salary")

a.explain()
b.explain()
```

### Expected Output
```
== Physical Plan ==
*(1) Project [name#0, salary#2L]
+- *(1) Filter (isnotnull(salary#2L) AND (salary#2L > 100000))
   +- *(1) Scan ExistingRDD[name#0,department#1,salary#2L]


== Physical Plan ==
*(1) Project [name#0, salary#2L]
+- *(1) Filter (isnotnull(salary#2L) AND (salary#2L > 100000))
   +- *(1) Scan ExistingRDD[name#0,department#1,salary#2L]
```

Identical plans. Spark's optimizer (Catalyst, Lesson 21) rewrites the chain before running it, so the order you type `select` and `filter` in doesn't matter. It even added an `isnotnull(salary)` check, because a null salary can never be greater than 100,000. pandas can't do this: it runs each line the moment you write it, so it never sees the whole chain.

## The DAG and Its Stages

When an action arrives, Spark turns the chain into a **DAG** (directed acyclic graph) of steps and splits it into **stages**. A stage boundary appears wherever data has to move between partitions, which is called a **shuffle** (Lesson 20). Inside one stage, steps run together in a single pass over each partition.

```
Your code:  df → filter → select → orderBy → show

Stage 1:  scan → filter → project (each partition on its own)
          ── shuffle: rows move so each partition holds one salary range ──
Stage 2:  sort each range → return rows
```

Each stage runs as one **task per partition**. You'll see these stages and tasks in the Spark UI's Jobs and Stages tabs (Lesson 5).

## Reading explain() in Spark 4

```python
result = df.filter(col("salary") > 90000) \
    .select("name", "salary") \
    .orderBy(col("salary").desc())

result.explain()
```

### Expected Output
```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- Sort [salary#2L DESC NULLS LAST], true, 0
   +- Exchange rangepartitioning(salary#2L DESC NULLS LAST, 200), ENSURE_REQUIREMENTS, [plan_id=56]
      +- Project [name#0, salary#2L]
         +- Filter (isnotnull(salary#2L) AND (salary#2L > 90000))
            +- Scan ExistingRDD[name#0,department#1,salary#2L]
```

Read it **from the bottom up**:

1. `Scan ExistingRDD` reads our in-memory rows (from a file you'd see `FileScan parquet` and so on)
2. `Filter` keeps salaries over 90,000
3. `Project` keeps only `name` and `salary`
4. `Exchange rangepartitioning(..., 200)` is the shuffle: the stage boundary
5. `Sort` orders each range

The top line, `AdaptiveSparkPlan isFinalPlan=false`, matters. **Adaptive Query Execution (AQE)** is on by default ([performance tuning guide](https://spark.apache.org/docs/latest/sql-performance-tuning.html)). It lets Spark change the plan *while the query runs*, using real statistics from each finished stage. Before any action, you're looking at the initial guess. Run an action on `result` itself and explain it again:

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
   +- *(2) Sort [salary#2L DESC NULLS LAST], true, 0
      +- AQEShuffleRead coalesced
         +- ShuffleQueryStage 0
            +- Exchange rangepartitioning(salary#2L DESC NULLS LAST, 200), ENSURE_REQUIREMENTS, [plan_id=67]
               +- *(1) Project [name#0, salary#2L]
                  +- *(1) Filter (isnotnull(salary#2L) AND (salary#2L > 90000))
                     +- *(1) Scan ExistingRDD[name#0,department#1,salary#2L]
+- == Initial Plan ==
   Sort [salary#2L DESC NULLS LAST], true, 0
   +- Exchange rangepartitioning(salary#2L DESC NULLS LAST, 200), ENSURE_REQUIREMENTS, [plan_id=56]
      +- Project [name#0, salary#2L]
         +- Filter (isnotnull(salary#2L) AND (salary#2L > 90000))
            +- Scan ExistingRDD[name#0,department#1,salary#2L]
```

Now `isFinalPlan=true`, and you see both plans. In the final one, `AQEShuffleRead coalesced` means AQE looked at the shuffle output, saw it was tiny, and merged the 200 planned shuffle partitions into far fewer. Lesson 19 shows the actual numbers.

The `*(1)` and `*(2)` prefixes mean **whole-stage code generation**: Spark compiled those operators together into one piece of Java code. The numbers are codegen stage IDs.

### Two more ways to look at a plan

`explain(mode="formatted")` gives a short outline followed by a numbered detail block per operator. It is easier to read on big queries:

```python
df.filter(col("salary") > 90000).select("name", "salary").explain(mode="formatted")
```

### Expected Output
```
== Physical Plan ==
* Project (3)
+- * Filter (2)
   +- * Scan ExistingRDD (1)


(1) Scan ExistingRDD [codegen id : 1]
Output [3]: [name#0, department#1, salary#2L]
Arguments: [name#0, department#1, salary#2L], MapPartitionsRDD[4] at applySchemaToPythonRDD at DirectMethodHandleAccessor.java:103, ExistingRDD, UnknownPartitioning(0)

(2) Filter [codegen id : 1]
Input [3]: [name#0, department#1, salary#2L]
Condition : (isnotnull(salary#2L) AND (salary#2L > 90000))

(3) Project [codegen id : 1]
Output [2]: [name#0, salary#2L]
Input [3]: [name#0, department#1, salary#2L]
```

`explain(True)` (the same as `mode="extended"`) prints four plans: **Parsed** (what you wrote), **Analyzed** (names and types resolved), **Optimized** (after Catalyst's rewrites) and **Physical** (how it will run). Lesson 21 walks through them.

## Practical Implications

**1. Every action recomputes from the start.** Two actions on the same chain run it twice:

```python
high_paid = df.filter(col("salary") > 100000)

before = len(tracker.getJobIdsForGroup())
print("Count:", high_paid.count())
high_paid.show()
print("Jobs started by those two actions:", len(tracker.getJobIdsForGroup()) - before)
```

### Expected Output
```
Count: 2
+-------+-----------+------+
|   name| department|salary|
+-------+-----------+------+
|  Alice|Engineering|120000|
|Charlie|Engineering|130000|
+-------+-----------+------+

Jobs started by those two actions: 4
```

Four jobs, not two, and each action read the data again. `count()` started two: with AQE, the partial counts run as one job and the final sum as another. `show()` also started two, because it reads one partition first and starts another job only when that didn't give it enough rows. The exact number of jobs depends on the plan and on how many partitions you have; what matters is that both actions ran the filter from scratch.

If a DataFrame is expensive and you reuse it, cache it (Lesson 24).

**2. Peek cheaply.** `show(5)` and `take(5)` stop once they have enough rows, so on a simple chain they read only part of the data. `count()` must read everything.

**3. Look at the plan before tuning.** On a slow query, `explain()` tells you whether there are shuffles you didn't expect and which join strategy Spark chose. For example, joining to a three-row lookup table:

```python
depts = spark.createDataFrame(
    [("Engineering", "Bengaluru"), ("Marketing", "Mumbai"), ("Sales", "Chennai")],
    ["department", "office"],
)
df.join(depts, on="department").explain()
```

### Expected Output
```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- Project [department#1, name#0, salary#2L, office#28]
   +- SortMergeJoin [department#1], [department#27], Inner
      :- Sort [department#1 ASC NULLS FIRST], false, 0
      :  +- Exchange hashpartitioning(department#1, 200), ENSURE_REQUIREMENTS, [plan_id=176]
      :     +- Filter isnotnull(department#1)
      :        +- Scan ExistingRDD[name#0,department#1,salary#2L]
      +- Sort [department#27 ASC NULLS FIRST], false, 0
         +- Exchange hashpartitioning(department#27, 200), ENSURE_REQUIREMENTS, [plan_id=177]
            +- Filter isnotnull(department#27)
               +- Scan ExistingRDD[department#27,office#28]
```

A `SortMergeJoin` with an `Exchange` on both sides, for three rows? Spark only auto-broadcasts a table it *knows* is under 10 MB (`spark.sql.autoBroadcastJoinThreshold`), and it has no size estimate for a DataFrame built from a Python list. Tables read from files do have one. You can tell Spark yourself:

```python
from pyspark.sql.functions import broadcast

df.join(broadcast(depts), on="department").explain()
```

### Expected Output
```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- Project [department#1, name#0, salary#2L, office#28]
   +- BroadcastHashJoin [department#1], [department#27], Inner, BuildRight, false, false
      :- Filter isnotnull(department#1)
      :  +- Scan ExistingRDD[name#0,department#1,salary#2L]
      +- BroadcastExchange HashedRelationBroadcastMode(List(input[0, string, false]),false), [plan_id=206]
         +- Filter isnotnull(department#27)
            +- Scan ExistingRDD[department#27,office#28]
```

`BroadcastHashJoin` copies the small table to every task, so the big side isn't shuffled at all. Lesson 25 covers broadcast joins in depth. The point here: the plan, not your intuition, tells you what Spark will do.

## Common Mistakes

- **Calling `.count()` between steps to "check" progress.** Each one runs the whole chain above it. Use `show(5)` for a peek, or check counts once at the end.
- **Reading the pre-action plan as the final word.** With AQE, the plan can change at run time. Check the SQL tab in the Spark UI, or `explain()` after an action on the same DataFrame, to see what actually ran.
- **Building huge chains in a loop.** Transformations cost nothing to run, but each adds to the plan Spark must analyze. Hundreds of `withColumn` calls in a loop make planning slow; build the columns in one `select` or `withColumns` instead.

## Practice

**1.** Without running any action, build a DataFrame of Marketing employees sorted by salary. Prove with the status tracker that no job ran, then call `show()`.

<details><summary>Show answer</summary>

```python
before = len(tracker.getJobIdsForGroup())
marketing = df.filter(col("department") == "Marketing").orderBy("salary")
print("Jobs so far:", len(tracker.getJobIdsForGroup()) - before)
marketing.show()
```

```
Jobs so far: 0
+----+----------+------+
|name|department|salary|
+----+----------+------+
| Eve| Marketing| 92000|
| Bob| Marketing| 95000|
+----+----------+------+
```

</details>

**2.** Does `df.groupBy("department").count()` need a shuffle? Check with `explain()` and find the line that tells you.

<details><summary>Show answer</summary>

```python
df.groupBy("department").count().explain()
```

```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- HashAggregate(keys=[department#1], functions=[count(1)])
   +- Exchange hashpartitioning(department#1, 200), ENSURE_REQUIREMENTS, [plan_id=236]
      +- HashAggregate(keys=[department#1], functions=[partial_count(1)])
         +- Project [department#1]
            +- Scan ExistingRDD[name#0,department#1,salary#2L]
```

Yes: `Exchange hashpartitioning(department#1, 200)` is the shuffle that brings each department's rows together. Note the two `HashAggregate` steps: Spark counts within each partition first (`partial_count`) so it shuffles fewer rows.

</details>

**3.** Write a filter on `department == "Engineering"` after a `select` of `name` and `department`, and show with `explain()` that the plan is the same as filtering first.

<details><summary>Show answer</summary>

```python
df.select("name", "department").filter(col("department") == "Engineering").explain()
df.filter(col("department") == "Engineering").select("name", "department").explain()
```

```
== Physical Plan ==
*(1) Project [name#0, department#1]
+- *(1) Filter (isnotnull(department#1) AND (department#1 = Engineering))
   +- *(1) Scan ExistingRDD[name#0,department#1,salary#2L]


== Physical Plan ==
*(1) Project [name#0, department#1]
+- *(1) Filter (isnotnull(department#1) AND (department#1 = Engineering))
   +- *(1) Scan ExistingRDD[name#0,department#1,salary#2L]
```

</details>

## Key Takeaways

- Transformations only describe work. Actions make Spark run it, and every action runs the chain from the start unless you cache.
- Waiting lets Catalyst rewrite the whole chain, so the order of `select` and `filter` in your code doesn't matter.
- Spark splits the work into stages at every shuffle (`Exchange` in the plan), with one task per partition.
- In Spark 4 the plan is wrapped in `AdaptiveSparkPlan`. Before an action you see the initial plan; after it, the final plan that AQE adjusted.

## Next Lesson

Stages process data in **partitions**. In **Lesson 19: Partitions — How Spark Splits Your Data**, we'll see how many there are, where that number comes from, and what AQE does to it.
