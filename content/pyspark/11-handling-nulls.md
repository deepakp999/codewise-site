---
title: "Handling Null Values and Dirty Data in PySpark"
description: "Learn how to detect, drop, fill, and replace null values in PySpark DataFrames, and clean messy data with coalesce, concat, try_cast and null-safe comparisons."
order: 11
module: "dataframes-deep-dive"
module_title: "DataFrames Deep Dive"
tags: ["pyspark", "null values", "fillna", "dropna", "try_cast", "data cleaning", "beginner"]
prev_slug: "groupby-and-aggregations"
next_slug: "reading-files"
---

# Handling Null Values and Dirty Data

## What You'll Learn
- How to detect null values in your DataFrame
- How to drop rows with nulls (`dropna`)
- How to fill nulls with default values (`fillna`, `coalesce`)
- How to build strings safely with `concat`
- How to convert dirty text to numbers with `try_cast` now that ANSI mode is on
- How to compare columns that may contain nulls (`eqNullSafe`)

## Why This Lesson Matters

Every real dataset has problems: missing values, wrong types, inconsistent formats, duplicate rows. Cleaning is often the biggest single chunk of work in a data project, and mistakes here quietly flow into every report downstream. PySpark gives you tools to handle all of this at scale.

## Setup: A Messy Dataset

```python
from pyspark.sql import SparkSession
from pyspark.sql import functions as F
from pyspark.sql.functions import col, when, coalesce, concat, lit, trim, lower

spark = SparkSession.builder.appName("CleanData").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

data = [
    ("Alice", "Engineering", 120000, "alice@company.com"),
    ("Bob", "Marketing", None, "bob@company.com"),
    ("Charlie", None, 130000, None),
    ("Diana", "Sales", 88000, "diana@company.com"),
    (None, "Marketing", 92000, "eve@company.com"),
    ("Frank", "Engineering", None, None),
    ("Grace", "Sales", 97000, "grace@company.com"),
]

df = spark.createDataFrame(data, ["name", "department", "salary", "email"])
df.show()
```

### Expected Output
```
+-------+-----------+------+-----------------+
|   name| department|salary|            email|
+-------+-----------+------+-----------------+
|  Alice|Engineering|120000|alice@company.com|
|    Bob|  Marketing|  NULL|  bob@company.com|
|Charlie|       NULL|130000|             NULL|
|  Diana|      Sales| 88000|diana@company.com|
|   NULL|  Marketing| 92000|  eve@company.com|
|  Frank|Engineering|  NULL|             NULL|
|  Grace|      Sales| 97000|grace@company.com|
+-------+-----------+------+-----------------+
```

Spark 4 prints missing values as `NULL` in capitals. Older versions printed `null`; it's the same thing.

## Detecting Nulls

### Count nulls per column

```python
# Count nulls in each column
df.select([
    F.count(when(col(c).isNull(), c)).alias(c)
    for c in df.columns
]).show()
```

### Expected Output
```
+----+----------+------+-----+
|name|department|salary|email|
+----+----------+------+-----+
|   1|         1|     2|    2|
+----+----------+------+-----+
```

How does this work? `when(col(c).isNull(), c)` returns a value for null rows and `NULL` for the rest, and `count` only counts non-null values. So the count is the number of nulls.

### Check if a specific column has nulls

```python
# Filter rows where salary is null
df.filter(col("salary").isNull()).show()
```

### Expected Output
```
+-----+-----------+------+---------------+
| name| department|salary|          email|
+-----+-----------+------+---------------+
|  Bob|  Marketing|  NULL|bob@company.com|
|Frank|Engineering|  NULL|           NULL|
+-----+-----------+------+---------------+
```

## Dropping Rows with Nulls

### Drop rows where ANY column is null

```python
df.dropna().show()
```

### Expected Output
```
+-----+-----------+------+-----------------+
| name| department|salary|            email|
+-----+-----------+------+-----------------+
|Alice|Engineering|120000|alice@company.com|
|Diana|      Sales| 88000|diana@company.com|
|Grace|      Sales| 97000|grace@company.com|
+-----+-----------+------+-----------------+
```

That's aggressive: we lost 4 out of 7 rows.

### Drop rows where ALL columns are null

```python
# Only drop rows where every column is null
print(df.dropna(how="all").count())
```

### Expected Output
```
7
```

All 7 rows stay, because none of them is entirely null.

### Drop rows based on specific columns

```python
# Only drop rows where name OR department is null
df.dropna(subset=["name", "department"]).show()
```

### Expected Output
```
+-----+-----------+------+-----------------+
| name| department|salary|            email|
+-----+-----------+------+-----------------+
|Alice|Engineering|120000|alice@company.com|
|  Bob|  Marketing|  NULL|  bob@company.com|
|Diana|      Sales| 88000|diana@company.com|
|Frank|Engineering|  NULL|             NULL|
|Grace|      Sales| 97000|grace@company.com|
+-----+-----------+------+-----------------+
```

### Drop rows with a threshold

```python
# Keep rows that have at least 3 non-null values
df.dropna(thresh=3).show()
```

### Expected Output
```
+-----+-----------+------+-----------------+
| name| department|salary|            email|
+-----+-----------+------+-----------------+
|Alice|Engineering|120000|alice@company.com|
|  Bob|  Marketing|  NULL|  bob@company.com|
|Diana|      Sales| 88000|diana@company.com|
| NULL|  Marketing| 92000|  eve@company.com|
|Grace|      Sales| 97000|grace@company.com|
+-----+-----------+------+-----------------+
```

Charlie and Frank each have only two non-null values, so they go.

## Filling Null Values

### Fill all nulls with a single value

```python
# Fill string nulls with "Unknown", then numeric nulls with 0
df_filled = df.fillna("Unknown").fillna(0)
df_filled.show()
```

### Expected Output
```
+-------+-----------+------+-----------------+
|   name| department|salary|            email|
+-------+-----------+------+-----------------+
|  Alice|Engineering|120000|alice@company.com|
|    Bob|  Marketing|     0|  bob@company.com|
|Charlie|    Unknown|130000|          Unknown|
|  Diana|      Sales| 88000|diana@company.com|
|Unknown|  Marketing| 92000|  eve@company.com|
|  Frank|Engineering|     0|          Unknown|
|  Grace|      Sales| 97000|grace@company.com|
+-------+-----------+------+-----------------+
```

`fillna` only touches columns whose type matches the value: `"Unknown"` goes into the string columns and `0` into the numeric one.

### Fill specific columns with specific values

```python
df_filled = df.fillna({
    "name": "Unknown",
    "department": "Unassigned",
    "salary": 0,
    "email": "no-email@company.com",
})
df_filled.show()
```

### Expected Output
```
+-------+-----------+------+--------------------+
|   name| department|salary|               email|
+-------+-----------+------+--------------------+
|  Alice|Engineering|120000|   alice@company.com|
|    Bob|  Marketing|     0|     bob@company.com|
|Charlie| Unassigned|130000|no-email@company.com|
|  Diana|      Sales| 88000|   diana@company.com|
|Unknown|  Marketing| 92000|     eve@company.com|
|  Frank|Engineering|     0|no-email@company.com|
|  Grace|      Sales| 97000|   grace@company.com|
+-------+-----------+------+--------------------+
```

### Fill with column-specific logic using coalesce

`coalesce` returns the first non-null value from a list of columns or expressions. Here we build a missing email from the person's name:

```python
# If email is null, construct one from the name
df_smart = df.withColumn(
    "email",
    coalesce(
        col("email"),
        concat(lower(col("name")), lit("@company.com")),
    )
)
df_smart.select("name", "email").show()
```

### Expected Output
```
+-------+-------------------+
|   name|              email|
+-------+-------------------+
|  Alice|  alice@company.com|
|    Bob|    bob@company.com|
|Charlie|charlie@company.com|
|  Diana|  diana@company.com|
|   NULL|    eve@company.com|
|  Frank|  frank@company.com|
|  Grace|  grace@company.com|
+-------+-------------------+
```

Two details:

- **Use `concat`, not `+`, to join strings.** In Spark, `+` is arithmetic. `lower(col("name")) + lit("@company.com")` fails before any data is read, with `[DATATYPE_MISMATCH.BINARY_OP_WRONG_TYPE] ... the binary operator requires the input type ("NUMERIC" ...), not "STRING"`. (With ANSI mode off, the Spark 3 default, the same code runs but quietly returns `NULL` for every row, which is worse.)
- **`concat` returns `NULL` if any input is `NULL`.** That's useful here: when `name` is null too, `concat` gives `NULL` and the email stays empty rather than becoming `"@company.com"`. If you'd rather skip nulls, `concat_ws(separator, ...)` ignores them.

## Turning Dirty Text into Numbers: try_cast

Files and APIs often deliver numbers as text, with junk mixed in: `"n/a"`, `"12k"`, blanks. Since Spark 4.0, **ANSI mode is on by default** (`spark.sql.ansi.enabled=true`, see the [ANSI compliance page](https://spark.apache.org/docs/latest/sql-ref-ansi-compliance.html)). Under ANSI mode a plain `cast` of a malformed string raises a `CAST_INVALID_INPUT` error and stops the job; with ANSI off (the Spark 3 default) it quietly returned `NULL`.

```python
raw = spark.createDataFrame(
    [("Alice", "120000"), ("Bob", "95,000"), ("Charlie", "n/a"), ("Diana", None), ("Eve", " 92000 ")],
    ["name", "salary_text"],
)

# col("salary_text").cast("int") would fail on "95,000" and "n/a".
clean = raw.withColumn("salary", col("salary_text").try_cast("int"))
clean.show()
```

### Expected Output
```
+-------+-----------+------+
|   name|salary_text|salary|
+-------+-----------+------+
|  Alice|     120000|120000|
|    Bob|     95,000|  NULL|
|Charlie|        n/a|  NULL|
|  Diana|       NULL|  NULL|
|    Eve|     92000 | 92000|
+-------+-----------+------+
```

`try_cast` (a `Column` method since Spark 4.0, and a SQL function `try_cast(x AS INT)`) behaves like `cast` but returns `NULL` instead of failing. Notice what it accepted: `" 92000 "` with spaces was fine, but `"95,000"` with a thousands separator became `NULL`.

A blind `try_cast` hides bad data, so check what it turned into nulls:

```python
# Rows where the text was present but couldn't be converted
clean.filter(col("salary_text").isNotNull() & col("salary").isNull()).show()
```

### Expected Output
```
+-------+-----------+------+
|   name|salary_text|salary|
+-------+-----------+------+
|    Bob|     95,000|  NULL|
|Charlie|        n/a|  NULL|
+-------+-----------+------+
```

Bob's value is real data in a different format. For formatted numbers like that, `F.try_to_number(col, format)` parses with a pattern and returns `NULL` when the text doesn't match:

```python
raw.withColumn(
    "salary",
    coalesce(
        col("salary_text").try_cast("int"),
        F.try_to_number(col("salary_text"), lit("999,999")).cast("int"),
    ),
).show()
```

### Expected Output
```
+-------+-----------+------+
|   name|salary_text|salary|
+-------+-----------+------+
|  Alice|     120000|120000|
|    Bob|     95,000| 95000|
|Charlie|        n/a|  NULL|
|  Diana|       NULL|  NULL|
|    Eve|     92000 | 92000|
+-------+-----------+------+
```

Now only `"n/a"` and the real `NULL` remain empty, and they *should* be empty.

## Comparing Columns That May Be Null: eqNullSafe

In SQL logic, `NULL == NULL` is not `true`; it's `NULL` (unknown). That bites when you compare two columns, for example the department in yesterday's file against today's:

```python
changes = spark.createDataFrame(
    [("Alice", "Engineering", "Engineering"),
     ("Bob", "Marketing", "Sales"),
     ("Charlie", None, None),
     ("Diana", "Sales", None)],
    ["name", "dept_old", "dept_new"],
)

changes.select(
    "name", "dept_old", "dept_new",
    (col("dept_old") == col("dept_new")).alias("equal"),
    col("dept_old").eqNullSafe(col("dept_new")).alias("equal_null_safe"),
).show()
```

### Expected Output
```
+-------+-----------+-----------+-----+---------------+
|   name|   dept_old|   dept_new|equal|equal_null_safe|
+-------+-----------+-----------+-----+---------------+
|  Alice|Engineering|Engineering| true|           true|
|    Bob|  Marketing|      Sales|false|          false|
|Charlie|       NULL|       NULL| NULL|           true|
|  Diana|      Sales|       NULL| NULL|          false|
+-------+-----------+-----------+-----+---------------+
```

With `==`, Charlie (both null) and Diana (one null) both give `NULL`, so a filter like `.filter(col("dept_old") != col("dept_new"))` would silently drop Diana, the one whose department actually disappeared. `eqNullSafe` (SQL `<=>`) treats two nulls as equal and a null against a value as different, so it always returns `true` or `false`. To find changed rows, use `~col("dept_old").eqNullSafe(col("dept_new"))`.

## Handling Duplicates

```python
# Add a duplicate row for demonstration
data_with_dup = data + [("Alice", "Engineering", 120000, "alice@company.com")]
df_dup = spark.createDataFrame(data_with_dup, ["name", "department", "salary", "email"])

# Count before
print(f"Before: {df_dup.count()} rows")

# Drop exact duplicate rows
df_deduped = df_dup.dropDuplicates()
print(f"After dropDuplicates: {df_deduped.count()} rows")

# Drop duplicates based on specific columns
df_deduped_name = df_dup.dropDuplicates(["name"])
print(f"After dropDuplicates on name: {df_deduped_name.count()} rows")
```

### Expected Output
```
Before: 8 rows
After dropDuplicates: 7 rows
After dropDuplicates on name: 7 rows
```

When you dedupe on a subset of columns, Spark keeps one row per key but doesn't promise *which* one. If it matters (say, the latest record), use a window with `row_number()` ordered by a timestamp, as in Lesson 10.

## Replacing Values

```python
# Replace specific values
df_replaced = df.replace("Marketing", "Growth", ["department"])
df_replaced.show()
```

### Expected Output
```
+-------+-----------+------+-----------------+
|   name| department|salary|            email|
+-------+-----------+------+-----------------+
|  Alice|Engineering|120000|alice@company.com|
|    Bob|     Growth|  NULL|  bob@company.com|
|Charlie|       NULL|130000|             NULL|
|  Diana|      Sales| 88000|diana@company.com|
|   NULL|     Growth| 92000|  eve@company.com|
|  Frank|Engineering|  NULL|             NULL|
|  Grace|      Sales| 97000|grace@company.com|
+-------+-----------+------+-----------------+
```

## Cleaning String Data

```python
messy_data = [
    ("  Alice  ", "  ENGINEERING  "),
    ("bob", " marketing"),
    ("CHARLIE", "Engineering  "),
]
df_messy = spark.createDataFrame(messy_data, ["name", "department"])

# Trim whitespace and standardize case
df_clean = df_messy \
    .withColumn("name", F.initcap(trim(col("name")))) \
    .withColumn("department", lower(trim(col("department"))))

df_clean.show()
```

### Expected Output
```
+-------+-----------+
|   name| department|
+-------+-----------+
|  Alice|engineering|
|    Bob|  marketing|
|Charlie|engineering|
+-------+-----------+
```

`initcap` capitalizes the first letter of each word, so the three spellings of the names now agree.

## Common Mistakes

- **Using `== None` instead of `.isNull()`.** `col("salary") == None` compares with `NULL`, which gives `NULL` for every row, so a filter on it returns nothing. Use `col("salary").isNull()` or `.isNotNull()`.
- **Joining strings with `+`.** It's numeric addition. Use `concat()` or `concat_ws()`.
- **Casting dirty text with `cast` under ANSI mode.** One bad value fails the whole job. Use `try_cast` (or `try_to_number`), then count how many values became `NULL`.
- **Comparing nullable columns with `==` or `!=`.** Rows with a null on either side drop out of filters. Use `eqNullSafe`.
- **Filling nulls with the wrong type.** `df.fillna("0", subset=["salary"])` does nothing to a numeric `salary` column, because `fillna` skips columns whose type doesn't match the value. Use `fillna(0, subset=["salary"])`.
- **Dropping nulls too aggressively.** `dropna()` without `subset` or `thresh` can remove most of your data. Compare `df.dropna().count()` with `df.count()` first.

## Practice

These use `df` and `raw` from the lesson.

**1.** Show only the rows that have a salary but no email, with the missing email shown as `"missing"`.

<details><summary>Show answer</summary>

```python
df.filter(col("salary").isNotNull() & col("email").isNull()) \
  .fillna({"email": "missing"}) \
  .show()
```

```
+-------+----------+------+-------+
|   name|department|salary|  email|
+-------+----------+------+-------+
|Charlie|      NULL|130000|missing|
+-------+----------+------+-------+
```

</details>

**2.** Add a column `label` to `df` in the form `name (department)`, for example `Alice (Engineering)`. Rows with a null name or department should get `NULL`.

<details><summary>Show answer</summary>

```python
df.withColumn("label", concat(col("name"), lit(" ("), col("department"), lit(")"))) \
  .select("name", "department", "label").show()
```

```
+-------+-----------+-------------------+
|   name| department|              label|
+-------+-----------+-------------------+
|  Alice|Engineering|Alice (Engineering)|
|    Bob|  Marketing|    Bob (Marketing)|
|Charlie|       NULL|               NULL|
|  Diana|      Sales|      Diana (Sales)|
|   NULL|  Marketing|               NULL|
|  Frank|Engineering|Frank (Engineering)|
|  Grace|      Sales|      Grace (Sales)|
+-------+-----------+-------------------+
```

`concat` returns `NULL` as soon as one input is `NULL`, which is exactly the rule asked for.

</details>

**3.** Using `raw`, count how many `salary_text` values are missing, how many convert cleanly with `try_cast("int")`, and how many are present but unconvertible. Return one row with three columns.

<details><summary>Show answer</summary>

```python
converted = raw.withColumn("salary", col("salary_text").try_cast("int"))

converted.select(
    F.count(when(col("salary_text").isNull(), 1)).alias("missing"),
    F.count(col("salary")).alias("converted"),
    F.count(when(col("salary_text").isNotNull() & col("salary").isNull(), 1)).alias("bad"),
).show()
```

```
+-------+---------+---+
|missing|converted|bad|
+-------+---------+---+
|      1|        2|  2|
+-------+---------+---+
```

`F.count(column)` counts non-null values, so `F.count(col("salary"))` is the number of successful conversions.

</details>

## Key Takeaways

- Start by counting nulls per column to see the size of the problem.
- `dropna(subset=[...])` is safer than `dropna()`: only drop rows where critical columns are null.
- `fillna()` with a dictionary sets different defaults per column; `coalesce()` falls through to the first available value.
- Build strings with `concat`/`concat_ws`, never `+`.
- ANSI mode is on by default since Spark 4.0: bad casts fail. Use `try_cast` for dirty input and then check what became `NULL`.
- Use `.isNull()` instead of `== None`, and `eqNullSafe` when comparing columns that can be null.

## Next Lesson

Your data is clean. Now how do you get it in the first place? In **Lesson 12: Reading CSV, JSON, and Parquet Files**, we'll dive into file formats: when to use each one, how to handle tricky files, and why Parquet (and the table formats built on it) is what every data engineer should know.
