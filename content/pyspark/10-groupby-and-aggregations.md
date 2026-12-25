---
title: "GroupBy, Aggregations, and Window Functions in PySpark"
description: "Learn how to use groupBy, agg, and window functions in PySpark to summarize data, compute rankings, and calculate running totals."
order: 10
module: "dataframes-deep-dive"
module_title: "DataFrames Deep Dive"
tags: ["pyspark", "groupby", "window function", "aggregation", "beginner"]
prev_slug: "adding-renaming-dropping-columns"
next_slug: "handling-nulls"
---

# GroupBy, Aggregations, and Window Functions

## What You'll Learn
- How to group data and compute aggregations (count, sum, avg, min, max)
- How to perform multiple aggregations in a single pass
- What window functions are and when to use them
- How to compute rankings, running totals, and row numbers

## Setup

```python
from pyspark.sql import SparkSession
from pyspark.sql import functions as F
from pyspark.sql.functions import col
from pyspark.sql.window import Window

spark = SparkSession.builder.appName("GroupByWindow").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

data = [
    ("Alice", "Engineering", 120000, "2020-01-15"),
    ("Bob", "Marketing", 95000, "2019-06-01"),
    ("Charlie", "Engineering", 130000, "2021-03-20"),
    ("Diana", "Sales", 88000, "2022-11-10"),
    ("Eve", "Marketing", 92000, "2020-08-05"),
    ("Frank", "Engineering", 145000, "2018-04-12"),
    ("Grace", "Sales", 97000, "2021-07-22"),
    ("Henry", "Marketing", 105000, "2017-09-30"),
]

df = spark.createDataFrame(data, ["name", "department", "salary", "start_date"])
```

A note on imports: `pyspark.sql.functions` has functions called `sum`, `min`, `max` and `round`. If you write `from pyspark.sql.functions import sum, min, max, round`, those replace Python's built-ins of the same name for the rest of your script, and a later `sum([1, 2, 3])` fails with a confusing error. Importing the module as `F` and writing `F.sum(...)` avoids that. It's the convention we use from here on.

## GroupBy Basics

Think of `groupBy` like sorting a deck of cards by suit, then doing something with each pile: counting cards, finding the highest value, summing the numbers.

```python
# Count employees per department
df.groupBy("department").count().orderBy("department").show()
```

### Expected Output
```
+-----------+-----+
| department|count|
+-----------+-----+
|Engineering|    3|
|  Marketing|    3|
|      Sales|    2|
+-----------+-----+
```

## Multiple Aggregations with agg()

Put all the aggregations you need into one `agg()` call:

```python
dept_stats = df.groupBy("department").agg(
    F.count("*").alias("headcount"),
    F.round(F.avg("salary"), 0).alias("avg_salary"),
    F.min("salary").alias("min_salary"),
    F.max("salary").alias("max_salary"),
    F.sum("salary").alias("total_salary"),
).orderBy("department")
dept_stats.show()
```

### Expected Output
```
+-----------+---------+----------+----------+----------+------------+
| department|headcount|avg_salary|min_salary|max_salary|total_salary|
+-----------+---------+----------+----------+----------+------------+
|Engineering|        3|  131667.0|    120000|    145000|      395000|
|  Marketing|        3|   97333.0|     92000|    105000|      292000|
|      Sales|        2|   92500.0|     88000|     97000|      185000|
+-----------+---------+----------+----------+----------+------------+
```

Why one `agg()`? Two separate queries, such as `df.groupBy("department").count()` and then `df.groupBy("department").avg("salary")`, are two jobs, and each one shuffles the data across the cluster. One `agg()` computes every aggregate in a single pass with a single shuffle. On a large dataset, that difference is significant.

## GroupBy with Multiple Columns

You can group by more than one column. Let's add a simple `level` column first: Senior from 120,000 up, Junior below.

```python
df_with_level = df.withColumn(
    "level",
    F.when(col("salary") >= 120000, "Senior").otherwise("Junior")
)

df_with_level.groupBy("department", "level").agg(
    F.count("*").alias("count"),
    F.round(F.avg("salary"), 0).alias("avg_salary"),
).orderBy("department", "level").show()
```

### Expected Output
```
+-----------+------+-----+----------+
| department| level|count|avg_salary|
+-----------+------+-----+----------+
|Engineering|Senior|    3|  131667.0|
|  Marketing|Junior|    3|   97333.0|
|      Sales|Junior|    2|   92500.0|
+-----------+------+-----+----------+
```

Only three rows. Every Engineering salary is 120,000 or more, and nobody in Marketing or Sales reaches it (Henry's 105,000 is the closest), so those combinations simply don't exist. `groupBy` only returns groups that have at least one row. It never invents an empty `Engineering, Junior, 0` row. If you need every combination, including zeros, build the full list of combinations yourself and left-join the counts onto it (joins are Lesson 15).

## Window Functions: The Power Tool

GroupBy collapses rows: you go from 8 employees to 3 department rows. But what if you want to keep every row AND add information about its group? That's what window functions do.

Think of it this way: groupBy says "tell me about each department." Window functions say "tell me about each employee relative to their department."

### Defining a Window

```python
# A window partitioned by department, ordered by salary descending
window_dept = Window.partitionBy("department").orderBy(col("salary").desc())
```

This says: "For each row, look at all other rows in the same department, sorted by salary from highest to lowest."

### Rank Within Each Department

```python
df_ranked = df.withColumn("rank", F.rank().over(window_dept))
df_ranked.select("name", "department", "salary", "rank") \
    .orderBy("department", "rank").show()
```

### Expected Output
```
+-------+-----------+------+----+
|   name| department|salary|rank|
+-------+-----------+------+----+
|  Frank|Engineering|145000|   1|
|Charlie|Engineering|130000|   2|
|  Alice|Engineering|120000|   3|
|  Henry|  Marketing|105000|   1|
|    Bob|  Marketing| 95000|   2|
|    Eve|  Marketing| 92000|   3|
|  Grace|      Sales| 97000|   1|
|  Diana|      Sales| 88000|   2|
+-------+-----------+------+----+
```

Frank is rank 1 in Engineering (highest salary), Grace is rank 1 in Sales. Every row is kept; nothing is collapsed.

### Three Ranking Functions

The three ranking functions only differ when there are ties, and our employees have none. So here is a small table of exam scores where Bob and Chitra tie:

```python
scores = spark.createDataFrame(
    [("Asha", 92), ("Bob", 85), ("Chitra", 85), ("Dev", 78)],
    ["student", "score"],
)
w = Window.orderBy(col("score").desc())

scores.withColumns({
    "row_number": F.row_number().over(w),
    "rank": F.rank().over(w),
    "dense_rank": F.dense_rank().over(w),
}).show()
```

### Expected Output
```
+-------+-----+----------+----+----------+
|student|score|row_number|rank|dense_rank|
+-------+-----+----------+----+----------+
|   Asha|   92|         1|   1|         1|
|    Bob|   85|         2|   2|         2|
| Chitra|   85|         3|   2|         2|
|    Dev|   78|         4|   4|         3|
+-------+-----+----------+----+----------+
```

- `row_number()` always gives unique numbers (1, 2, 3, 4). Tied rows are numbered in no guaranteed order, so add a tie-breaker column to the `orderBy` if the order matters.
- `rank()` gives tied rows the same rank, then skips: 1, 2, 2, 4.
- `dense_rank()` gives tied rows the same rank with no gap: 1, 2, 2, 3.

A window with `orderBy` but no `partitionBy` puts every row in one partition, so Spark processes it on a single task. That's fine for four rows and a bad idea for four billion. Spark logs a `No Partition Defined for Window operation` warning about it (hidden here because we set the log level to `ERROR`).

### Running Total

```python
# Cumulative salary within each department (ordered by start_date)
window_cumulative = Window.partitionBy("department") \
    .orderBy("start_date") \
    .rowsBetween(Window.unboundedPreceding, Window.currentRow)

df_running = df.withColumn(
    "running_total",
    F.sum("salary").over(window_cumulative)
)
df_running.select("name", "department", "salary", "start_date", "running_total") \
    .orderBy("department", "start_date").show()
```

### Expected Output
```
+-------+-----------+------+----------+-------------+
|   name| department|salary|start_date|running_total|
+-------+-----------+------+----------+-------------+
|  Frank|Engineering|145000|2018-04-12|       145000|
|  Alice|Engineering|120000|2020-01-15|       265000|
|Charlie|Engineering|130000|2021-03-20|       395000|
|  Henry|  Marketing|105000|2017-09-30|       105000|
|    Bob|  Marketing| 95000|2019-06-01|       200000|
|    Eve|  Marketing| 92000|2020-08-05|       292000|
|  Grace|      Sales| 97000|2021-07-22|        97000|
|  Diana|      Sales| 88000|2022-11-10|       185000|
+-------+-----------+------+----------+-------------+
```

Read it department by department. In Sales, Grace started in 2021, so her row shows 97,000. Diana started in 2022, so her row adds her 88,000 to Grace's: 185,000. The running total follows the window's `orderBy` (start date), not the order the rows were typed in.

### Department Average Alongside Each Row

```python
# Add department average without collapsing rows
window_dept_no_order = Window.partitionBy("department")

df_with_avg = df.withColumn(
    "dept_avg_salary",
    F.round(F.avg("salary").over(window_dept_no_order), 0)
).withColumn(
    "diff_from_avg",
    col("salary") - col("dept_avg_salary")
)

df_with_avg.select("name", "department", "salary", "dept_avg_salary", "diff_from_avg") \
    .orderBy("department", col("salary").desc()).show()
```

### Expected Output
```
+-------+-----------+------+---------------+-------------+
|   name| department|salary|dept_avg_salary|diff_from_avg|
+-------+-----------+------+---------------+-------------+
|  Frank|Engineering|145000|       131667.0|      13333.0|
|Charlie|Engineering|130000|       131667.0|      -1667.0|
|  Alice|Engineering|120000|       131667.0|     -11667.0|
|  Henry|  Marketing|105000|        97333.0|       7667.0|
|    Bob|  Marketing| 95000|        97333.0|      -2333.0|
|    Eve|  Marketing| 92000|        97333.0|      -5333.0|
|  Grace|      Sales| 97000|        92500.0|       4500.0|
|  Diana|      Sales| 88000|        92500.0|      -4500.0|
+-------+-----------+------+---------------+-------------+
```

You can see how each employee compares to their department average without a separate groupBy and join.

## Common Mistakes

- **Calling separate aggregation methods instead of using agg().** Two separate groupBy queries mean two jobs and two shuffles. Use `df.groupBy("dept").agg(F.count("*"), F.avg("salary"))` for one.
- **Expecting ordered output from groupBy.** groupBy results come back in no particular order. If you need sorted output, add `.orderBy()`.
- **Expecting groupBy to show empty groups.** A combination with no rows produces no output row, not a row with a count of 0.
- **Using a window with orderBy when you don't need ordering.** For a plain department average, use `Window.partitionBy("department")` without `.orderBy()`. Adding orderBy changes the default frame, so `F.sum()` becomes a running total instead of a group total.
- **Shadowing Python built-ins.** `from pyspark.sql.functions import sum, max` replaces Python's own `sum` and `max`. Use `F.sum`, `F.max`.

## Practice

These use `df` from the setup.

**1.** For each department, show the number of employees who started in 2020 or later, and their average salary rounded to 0 decimals. Sort by department.

<details><summary>Show answer</summary>

```python
df.filter(col("start_date") >= "2020-01-01") \
  .groupBy("department") \
  .agg(F.count("*").alias("recent_hires"),
       F.round(F.avg("salary"), 0).alias("avg_salary")) \
  .orderBy("department").show()
```

```
+-----------+------------+----------+
| department|recent_hires|avg_salary|
+-----------+------------+----------+
|Engineering|           2|  125000.0|
|  Marketing|           1|   92000.0|
|      Sales|           2|   92500.0|
+-----------+------------+----------+
```

Frank, Bob and Henry started before 2020, so the filter removes them before grouping: Engineering falls to 2 and Marketing to 1. `start_date` is a string here, but ISO dates (`yyyy-MM-dd`) compare correctly as text.

</details>

**2.** Find the highest-paid person in each department using a window and `row_number`. Show `department`, `name`, `salary`.

<details><summary>Show answer</summary>

```python
top = Window.partitionBy("department").orderBy(col("salary").desc())

df.withColumn("rn", F.row_number().over(top)) \
  .filter(col("rn") == 1) \
  .select("department", "name", "salary") \
  .orderBy("department").show()
```

```
+-----------+-----+------+
| department| name|salary|
+-----------+-----+------+
|Engineering|Frank|145000|
|  Marketing|Henry|105000|
|      Sales|Grace| 97000|
+-----------+-----+------+
```

</details>

**3.** Add a column `pct_of_dept` showing each person's salary as a percentage of their department's total payroll, rounded to 1 decimal. Sort by department and salary, highest first.

<details><summary>Show answer</summary>

```python
dept = Window.partitionBy("department")

df.withColumn("pct_of_dept",
              F.round(col("salary") * 100 / F.sum("salary").over(dept), 1)) \
  .select("name", "department", "salary", "pct_of_dept") \
  .orderBy("department", col("salary").desc()).show()
```

```
+-------+-----------+------+-----------+
|   name| department|salary|pct_of_dept|
+-------+-----------+------+-----------+
|  Frank|Engineering|145000|       36.7|
|Charlie|Engineering|130000|       32.9|
|  Alice|Engineering|120000|       30.4|
|  Henry|  Marketing|105000|       36.0|
|    Bob|  Marketing| 95000|       32.5|
|    Eve|  Marketing| 92000|       31.5|
|  Grace|      Sales| 97000|       52.4|
|  Diana|      Sales| 88000|       47.6|
+-------+-----------+------+-----------+
```

</details>

## Key Takeaways

- `groupBy().agg()` collapses rows into group summaries. Put every aggregate in one `agg()` so the data shuffles once.
- groupBy only returns groups that have rows; it never creates empty groups.
- Window functions keep every row but add group-level calculations as new columns.
- Define windows with `Window.partitionBy()` (like groupBy) and optionally `.orderBy()` (for rankings and running totals).
- `row_number`, `rank`, and `dense_rank` handle ties differently. Choose on purpose.
- Import functions as `F` to avoid shadowing Python's `sum`, `min`, `max` and `round`.

## Next Lesson

Real data is messy: it has nulls, missing values, and bad entries. In **Lesson 11: Handling Nulls and Dirty Data**, we'll learn how to detect, remove, and fill missing values in PySpark.
