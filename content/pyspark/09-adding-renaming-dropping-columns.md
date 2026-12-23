---
title: "Adding, Renaming, and Dropping Columns in PySpark"
description: "Learn how to transform PySpark DataFrames by adding computed columns with withColumn and withColumns, renaming with withColumnsRenamed, dropping columns, and casting types."
order: 9
module: "dataframes-deep-dive"
module_title: "DataFrames Deep Dive"
tags: ["pyspark", "withcolumn", "withcolumns", "rename column", "add column", "beginner"]
prev_slug: "selecting-filtering-sorting"
next_slug: "groupby-and-aggregations"
---

# Adding, Renaming, and Dropping Columns

## What You'll Learn
- How to add one column with `withColumn`, or several at once with `withColumns`
- How to rename columns with `withColumnRenamed` and `withColumnsRenamed`
- How to drop columns you don't need
- How to use `when`/`otherwise` for conditional logic
- How to cast columns to different data types

## Remember: DataFrames Are Immutable

Every operation here creates a **new** DataFrame. The original is never modified. This is different from pandas, where `df["new_col"] = ...` changes the DataFrame in place.

```python
from pyspark.sql import SparkSession
from pyspark.sql import functions as F
from pyspark.sql.functions import col, lit, when, upper

spark = SparkSession.builder.appName("ColumnOps").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

data = [
    ("Alice", "Engineering", 120000, "2020-01-15"),
    ("Bob", "Marketing", 95000, "2019-06-01"),
    ("Charlie", "Engineering", 130000, "2021-03-20"),
    ("Diana", "Sales", 88000, "2022-11-10"),
    ("Eve", "Marketing", 92000, "2020-08-05"),
]

df = spark.createDataFrame(data, ["name", "department", "salary", "start_date"])
```

We use `F.round` rather than `from pyspark.sql.functions import round`. Importing `round` directly would hide Python's built-in `round()` for the rest of your script, which is a confusing bug to chase.

## Adding Columns

### Add a computed column

```python
# Add a column that calculates monthly salary
df_with_monthly = df.withColumn("monthly_salary", F.round(col("salary") / 12, 2))
df_with_monthly.show()
```

### Expected Output
```
+-------+-----------+------+----------+--------------+
|   name| department|salary|start_date|monthly_salary|
+-------+-----------+------+----------+--------------+
|  Alice|Engineering|120000|2020-01-15|       10000.0|
|    Bob|  Marketing| 95000|2019-06-01|       7916.67|
|Charlie|Engineering|130000|2021-03-20|      10833.33|
|  Diana|      Sales| 88000|2022-11-10|       7333.33|
|    Eve|  Marketing| 92000|2020-08-05|       7666.67|
+-------+-----------+------+----------+--------------+
```

### Add a constant column

```python
# Add a column with the same value for every row
df_with_country = df.withColumn("country", lit("India"))
df_with_country.select("name", "country").show()
```

### Expected Output
```
+-------+-------+
|   name|country|
+-------+-------+
|  Alice|  India|
|    Bob|  India|
|Charlie|  India|
|  Diana|  India|
|    Eve|  India|
+-------+-------+
```

`lit()` stands for "literal". It wraps a plain Python value in a column expression, which is what `withColumn` expects as its second argument.

### Add a conditional column with when/otherwise

This is PySpark's equivalent of an if/else:

```python
# Categorize employees by salary band
df_banded = df.withColumn(
    "salary_band",
    when(col("salary") >= 120000, "Senior")
    .when(col("salary") >= 95000, "Mid")
    .otherwise("Junior")
)
df_banded.select("name", "salary", "salary_band").show()
```

### Expected Output
```
+-------+------+-----------+
|   name|salary|salary_band|
+-------+------+-----------+
|  Alice|120000|     Senior|
|    Bob| 95000|        Mid|
|Charlie|130000|     Senior|
|  Diana| 88000|     Junior|
|    Eve| 92000|     Junior|
+-------+------+-----------+
```

The `when/otherwise` chain evaluates top to bottom, and the first matching condition wins. End with `otherwise()` to handle rows that match nothing; without it, those rows get `NULL`.

### Transform an existing column

```python
# Overwrite a column: uppercase the department names
df_upper = df.withColumn("department", upper(col("department")))
df_upper.show()
```

### Expected Output
```
+-------+-----------+------+----------+
|   name| department|salary|start_date|
+-------+-----------+------+----------+
|  Alice|ENGINEERING|120000|2020-01-15|
|    Bob|  MARKETING| 95000|2019-06-01|
|Charlie|ENGINEERING|130000|2021-03-20|
|  Diana|      SALES| 88000|2022-11-10|
|    Eve|  MARKETING| 92000|2020-08-05|
+-------+-----------+------+----------+
```

When you use `withColumn` with an existing column name, it replaces that column.

### Add several columns at once with withColumns

When you need more than one new column, pass a dictionary of `{name: expression}` to `withColumns` (available since Spark 3.3). It adds all of them in one step:

```python
df_many = df.withColumns({
    "monthly_salary": F.round(col("salary") / 12, 2),
    "country": lit("India"),
    "salary_band": when(col("salary") >= 120000, "Senior")
                   .when(col("salary") >= 95000, "Mid")
                   .otherwise("Junior"),
})
df_many.select("name", "monthly_salary", "country", "salary_band").show()
```

### Expected Output
```
+-------+--------------+-------+-----------+
|   name|monthly_salary|country|salary_band|
+-------+--------------+-------+-----------+
|  Alice|       10000.0|  India|     Senior|
|    Bob|       7916.67|  India|        Mid|
|Charlie|      10833.33|  India|     Senior|
|  Diana|       7333.33|  India|     Junior|
|    Eve|       7666.67|  India|     Junior|
+-------+--------------+-------+-----------+
```

Why bother? The [`withColumn` API reference](https://spark.apache.org/docs/latest/api/python/reference/pyspark.sql/api/pyspark.sql.DataFrame.withColumn.html) warns that every call adds a projection to the query plan. Calling it many times, for example in a loop that adds fifty columns, builds a huge plan that slows Spark down and can even end in a `StackOverflowException`. `withColumns` (or one `select` with many expressions) avoids that.

## Renaming Columns

### Rename a single column

```python
df_renamed = df.withColumnRenamed("salary", "annual_salary")
df_renamed.printSchema()
```

### Expected Output
```
root
 |-- name: string (nullable = true)
 |-- department: string (nullable = true)
 |-- annual_salary: long (nullable = true)
 |-- start_date: string (nullable = true)
```

### Rename several columns with withColumnsRenamed

`withColumnsRenamed` (Spark 3.4+) takes a dictionary of `{old_name: new_name}`. Columns you don't mention keep their names:

```python
df_renamed = df.withColumnsRenamed({
    "name": "employee_name",
    "department": "dept",
    "start_date": "hire_date",
})
df_renamed.printSchema()
```

### Expected Output
```
root
 |-- employee_name: string (nullable = true)
 |-- dept: string (nullable = true)
 |-- salary: long (nullable = true)
 |-- hire_date: string (nullable = true)
```

Like the single-column version, it is a no-op for names that don't exist, so a typo in an old name fails silently. Check `df.columns` afterwards when it matters.

### Rename every column with toDF

If you want to replace *all* names at once, `toDF` takes the new names in order:

```python
new_names = ["employee_name", "dept", "annual_salary", "hire_date"]
df.toDF(*new_names).printSchema()
```

### Expected Output
```
root
 |-- employee_name: string (nullable = true)
 |-- dept: string (nullable = true)
 |-- annual_salary: long (nullable = true)
 |-- hire_date: string (nullable = true)
```

**Warning:** `toDF` renames by position: the first name goes to the first column, and so on. Get the order wrong and the data stays put while the labels lie. Prefer `withColumnsRenamed`, which names the old column explicitly.

## Dropping Columns

```python
# Drop one column
df.drop("start_date").show()

# Drop multiple columns
df.drop("start_date", "department").show()
```

### Expected Output
```
+-------+-----------+------+
|   name| department|salary|
+-------+-----------+------+
|  Alice|Engineering|120000|
|    Bob|  Marketing| 95000|
|Charlie|Engineering|130000|
|  Diana|      Sales| 88000|
|    Eve|  Marketing| 92000|
+-------+-----------+------+

+-------+------+
|   name|salary|
+-------+------+
|  Alice|120000|
|    Bob| 95000|
|Charlie|130000|
|  Diana| 88000|
|    Eve| 92000|
+-------+------+
```

Dropping a column name that doesn't exist does **not** raise an error. Spark returns the DataFrame unchanged:

```python
print(df.drop("no_such_column").columns)
```

### Expected Output
```
['name', 'department', 'salary', 'start_date']
```

This is different from pandas, which raises a `KeyError`. It also means a misspelled name quietly leaves the column in place.

## Casting Data Types

Sometimes you need to convert a column to a different type:

```python
from pyspark.sql.types import DateType

# Cast string to date
df_typed = df.withColumn("start_date", col("start_date").cast(DateType()))
df_typed.printSchema()
```

### Expected Output
```
root
 |-- name: string (nullable = true)
 |-- department: string (nullable = true)
 |-- salary: long (nullable = true)
 |-- start_date: date (nullable = true)
```

You can also use a string shorthand: `col("salary").cast("double")` instead of importing the type class.

Since Spark 4.0, ANSI mode is on by default, so casting a value that can't be converted (say the string `"n/a"` to a date) raises a `CAST_INVALID_INPUT` error instead of quietly returning `NULL`. Lesson 11 shows `try_cast`, which returns `NULL` for bad values when that is what you want.

## Chaining Multiple Transformations

In real pipelines, you chain several column operations together. Grouping the new columns into one `withColumns` call keeps the chain short:

```python
result = (
    df.withColumns({
        "monthly_salary": F.round(col("salary") / 12, 2),
        "salary_band": when(col("salary") >= 120000, "Senior")
                       .when(col("salary") >= 95000, "Mid")
                       .otherwise("Junior"),
    })
    .withColumnRenamed("salary", "annual_salary")
    .drop("start_date")
)

result.show()
```

### Expected Output
```
+-------+-----------+-------------+--------------+-----------+
|   name| department|annual_salary|monthly_salary|salary_band|
+-------+-----------+-------------+--------------+-----------+
|  Alice|Engineering|       120000|       10000.0|     Senior|
|    Bob|  Marketing|        95000|       7916.67|        Mid|
|Charlie|Engineering|       130000|      10833.33|     Senior|
|  Diana|      Sales|        88000|       7333.33|     Junior|
|    Eve|  Marketing|        92000|       7666.67|     Junior|
+-------+-----------+-------------+--------------+-----------+
```

Wrapping the chain in parentheses lets you break lines without backslashes.

## Common Mistakes

- **Calling `withColumn` in a loop.** Each call adds a projection to the plan. For a handful of columns it doesn't matter; for dozens, build a dictionary and call `withColumns` once, or use one `select`.
- **Forgetting `lit()` for constant values.** `df.withColumn("status", "active")` raises an error because the second argument must be a column. Write `lit("active")`.
- **Not ending `when` chains with `otherwise()`.** Unmatched rows become `NULL`. This is a silent bug: the data looks fine until someone notices unexplained nulls.
- **Trusting renames and drops to complain.** `withColumnRenamed`, `withColumnsRenamed` and `drop` all ignore names that don't exist. A typo does nothing, with no error.

## Practice

These use the `df` from the setup block.

**1.** Add two columns in one call: `bonus` (10% of `salary`) and `total_pay` (`salary` plus that bonus). Show `name`, `salary`, `bonus`, `total_pay`.

<details><summary>Show answer</summary>

```python
df.withColumns({
    "bonus": F.round(col("salary") * 0.10, 2),
    "total_pay": F.round(col("salary") * 1.10, 2),
}).select("name", "salary", "bonus", "total_pay").show()
```

```
+-------+------+-------+---------+
|   name|salary|  bonus|total_pay|
+-------+------+-------+---------+
|  Alice|120000|12000.0| 132000.0|
|    Bob| 95000| 9500.0| 104500.0|
|Charlie|130000|13000.0| 143000.0|
|  Diana| 88000| 8800.0|  96800.0|
|    Eve| 92000| 9200.0| 101200.0|
+-------+------+-------+---------+
```

Computing `total_pay` from `salary`, rather than from the new `bonus` column, keeps each expression independent of the others. `F.round` hides floating-point noise such as `104500.00000000001`.

</details>

**2.** Rename `department` to `team` and `start_date` to `joined`, then add a column `joined_year` holding the year as an integer (hint: cast `joined` to a date, then use `F.year`). Show the schema.

<details><summary>Show answer</summary>

```python
df2 = (
    df.withColumnsRenamed({"department": "team", "start_date": "joined"})
      .withColumn("joined_year", F.year(col("joined").cast("date")))
)
df2.printSchema()
```

```
root
 |-- name: string (nullable = true)
 |-- team: string (nullable = true)
 |-- salary: long (nullable = true)
 |-- joined: string (nullable = true)
 |-- joined_year: integer (nullable = true)
```

</details>

**3.** Add a column `is_engineer` that is `true` for Engineering staff and `false` otherwise, then drop `salary` and `start_date`. Show the result.

<details><summary>Show answer</summary>

```python
df.withColumn("is_engineer", col("department") == "Engineering") \
  .drop("salary", "start_date") \
  .show()
```

```
+-------+-----------+-----------+
|   name| department|is_engineer|
+-------+-----------+-----------+
|  Alice|Engineering|       true|
|    Bob|  Marketing|      false|
|Charlie|Engineering|       true|
|  Diana|      Sales|      false|
|    Eve|  Marketing|      false|
+-------+-----------+-----------+
```

A comparison already returns a boolean column, so no `when` is needed.

</details>

## Key Takeaways

- `withColumn` adds or replaces one column; `withColumns` adds or replaces several in one step. The original DataFrame stays unchanged.
- Use `lit()` for constant values and `when/otherwise` for conditional logic.
- `withColumnsRenamed` renames several columns by name; `toDF` renames all columns by position.
- `drop()` and the rename methods silently ignore columns that don't exist.
- Avoid `withColumn` in long loops: it bloats the query plan.

## Next Lesson

You can select, filter, and transform individual rows. In **Lesson 10: GroupBy, Aggregations, and Window Functions**, we'll summarize data across groups: totals, averages, rankings, and running calculations.
