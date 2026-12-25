---
title: "UDFs — Writing Custom Functions (And Why to Avoid Them)"
description: "Write PySpark Python UDFs, pandas UDFs and SQL UDFs, see how Spark 4 runs them with Arrow, and learn why built-in functions still come first."
order: 17
module: "spark-sql"
module_title: "Spark SQL"
tags: ["pyspark", "udf", "pandas udf", "arrow", "custom function", "performance", "intermediate"]
prev_slug: "subqueries-and-ctes"
next_slug: "lazy-evaluation-and-dag"
---

# UDFs — Writing Custom Functions (And Why to Avoid Them)

## What You'll Learn
- How to write a Python UDF and register it for SQL
- What actually happens when Spark runs a Python UDF, and what changed in Spark 4.2
- How to write a pandas UDF with type hints
- SQL UDFs and Python UDTFs, two other kinds of custom function
- Why built-in functions are still the first thing to reach for

## What Is a UDF?

A UDF (user-defined function) is your own function applied to a column. When none of PySpark's built-in functions does what you need, you write one.

We'll use a small employee table. Diana has no email, so we can see how each approach treats a null.

```python
from pyspark.sql import SparkSession
from pyspark.sql.functions import udf, pandas_udf, col, split, element_at, when, initcap
from pyspark.sql.types import StringType
import pandas as pd

spark = SparkSession.builder.appName("UDFs").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

data = [
    ("Alice Johnson", "alice.johnson@company.com", 120000),
    ("Bob Smith", "bob.smith@company.com", 95000),
    ("Charlie Brown", "charlie.brown@gmail.com", 130000),
    ("Diana Prince", None, 88000),
]
df = spark.createDataFrame(data, ["name", "email", "salary"])
```

## A Python UDF in Three Steps

```python
# 1. A plain Python function. Check for None first: nulls arrive as None.
def extract_domain(email):
    if email and "@" in email:
        return email.split("@")[1]
    return None

# 2. Wrap it as a UDF and declare the return type
extract_domain_udf = udf(extract_domain, StringType())

# 3. Use it like any column expression
df.withColumn("email_domain", extract_domain_udf(col("email"))).show()
```

### Expected Output
```
+-------------+--------------------+------+------------+
|         name|               email|salary|email_domain|
+-------------+--------------------+------+------------+
|Alice Johnson|alice.johnson@com...|120000| company.com|
|    Bob Smith|bob.smith@company...| 95000| company.com|
|Charlie Brown|charlie.brown@gma...|130000|   gmail.com|
| Diana Prince|                NULL| 88000|        NULL|
+-------------+--------------------+------+------------+
```

The decorator form does the same with less ceremony. The return type can be a type object or a DDL string such as `"string"`:

```python
@udf(returnType="string")
def format_salary(salary):
    if salary is None:
        return "N/A"
    return f"${salary:,}"

df.select("name", format_salary(col("salary")).alias("salary_formatted")).show()
```

### Expected Output
```
+-------------+----------------+
|         name|salary_formatted|
+-------------+----------------+
|Alice Johnson|        $120,000|
|    Bob Smith|         $95,000|
|Charlie Brown|        $130,000|
| Diana Prince|         $88,000|
+-------------+----------------+
```

## Registering a UDF for SQL

```python
spark.udf.register("extract_domain", extract_domain, StringType())
df.createOrReplaceTempView("employees")

spark.sql("SELECT name, extract_domain(email) AS domain FROM employees").show()
```

### Expected Output
```
+-------------+-----------+
|         name|     domain|
+-------------+-----------+
|Alice Johnson|company.com|
|    Bob Smith|company.com|
|Charlie Brown|  gmail.com|
| Diana Prince|       NULL|
+-------------+-----------+
```

## What Happens When a Python UDF Runs

Spark's engine runs on the JVM. Your function runs in a separate Python worker process. So for a Python UDF, Spark has to:

1. Take a **batch** of rows from the JVM and convert the input columns into a format Python can read
2. Send the batch to the Python worker
3. Call your function once per row, in Python
4. Convert the results back and send them to the JVM

Rows travel in batches, not in one round trip per row. What changed in **Spark 4.2** is the format of those batches: regular Python UDFs now use Apache Arrow by default, because `spark.sql.execution.pythonUDF.arrow.enabled` became `true` ([PySpark migration guide](https://spark.apache.org/docs/latest/api/python/migration_guide/pyspark_upgrade.html)). You can see it in the plan:

```python
df.withColumn("email_domain", extract_domain_udf(col("email"))).explain()
```

### Expected Output
```
== Physical Plan ==
*(2) Project [name#0, email#1, salary#2L, pythonUDF0#41 AS email_domain#40]
+- ArrowEvalPython [extract_domain(email#1)#39], [pythonUDF0#41], 101
   +- *(1) Scan ExistingRDD[name#0,email#1,salary#2L]
```

`ArrowEvalPython` means Arrow batches. Pass `useArrow=False` (or set that config to `false`) and you get the older pickle-based path, shown as `BatchEvalPython`:

```python
legacy_udf = udf(extract_domain, StringType(), useArrow=False)
df.withColumn("email_domain", legacy_udf(col("email"))).explain()
```

### Expected Output
```
== Physical Plan ==
*(2) Project [name#0, email#1, salary#2L, pythonUDF0#44 AS email_domain#43]
+- BatchEvalPython [extract_domain(email#1)#42], [pythonUDF0#44]
   +- *(1) Scan ExistingRDD[name#0,email#1,salary#2L]
```

The `#41`-style numbers are internal column IDs. They change from run to run, so ignore them.

Arrow makes the transfer cheaper, but two costs remain whatever the format:

- **Your function is still called once per row, in Python**, which is slower than Spark's compiled JVM code.
- **The optimizer can't see inside it.** To Catalyst, a UDF is a black box: it can't push a UDF filter down to the file reader or simplify it. Lesson 21 shows this in a query plan.

How much slower a UDF is depends on the function, the data and the cluster. Measure your own case in the Spark UI rather than trusting a rule-of-thumb multiplier.

## Try Built-in Functions First

Most UDFs people write already exist as built-ins. Three common ones:

```python
# Email domain: split on "@" and take element 2 (element_at is 1-based)
# Salary band: when/otherwise instead of if/elif in Python
# Capitalising: initcap instead of str.title()
df.select(
    "name",
    element_at(split(col("email"), "@"), 2).alias("domain"),
    when(col("salary") >= 120000, "Senior")
        .when(col("salary") >= 95000, "Mid")
        .otherwise("Junior").alias("band"),
    initcap(col("email")).alias("initcap_email"),
).show(truncate=False)
```

### Expected Output
```
+-------------+-----------+------+-------------------------+
|name         |domain     |band  |initcap_email            |
+-------------+-----------+------+-------------------------+
|Alice Johnson|company.com|Senior|Alice.johnson@company.com|
|Bob Smith    |company.com|Mid   |Bob.smith@company.com    |
|Charlie Brown|gmail.com  |Senior|Charlie.brown@gmail.com  |
|Diana Prince |NULL       |Junior|NULL                     |
+-------------+-----------+------+-------------------------+
```

Built-ins pass nulls through for you, run inside the JVM and stay visible to the optimizer. Search the [PySpark functions reference](https://spark.apache.org/docs/latest/api/python/reference/pyspark.sql/functions.html) before you write a UDF.

## Pandas UDFs: Whole Batches at Once

When you do need Python, a pandas UDF lets your function work on a whole batch as a `pandas.Series` instead of one value at a time. You write vectorised pandas code, and Spark calls it once per batch (up to 10,000 rows by default, set by `spark.sql.execution.arrow.maxRecordsPerBatch`). The type hints tell Spark which kind of pandas UDF you mean, and they are the recommended style ([Arrow and pandas guide](https://spark.apache.org/docs/latest/api/python/tutorial/sql/arrow_pandas.html)).

```python
@pandas_udf("string")
def extract_domain_vec(emails: pd.Series) -> pd.Series:
    return emails.str.split("@").str[1]

df.select("name", extract_domain_vec(col("email")).alias("domain")).show()
```

### Expected Output
```
+-------------+-----------+
|         name|     domain|
+-------------+-----------+
|Alice Johnson|company.com|
|    Bob Smith|company.com|
|Charlie Brown|  gmail.com|
| Diana Prince|       NULL|
+-------------+-----------+
```

`pd.Series -> pd.Series` is the most common form, and the output must have the same length as the input. Other forms exist: `Iterator[pd.Series] -> Iterator[pd.Series]` when you need to load something expensive (a model, a lookup file) once rather than per batch, and `pd.Series -> float` for a custom aggregate.

**Watch the dtypes.** A nullable integer column can reach your function as `float64` when the data contains nulls, because classic NumPy integers can't hold a missing value. Here is what this course's Spark 4.3.0 run shows:

```python
@pandas_udf("string")
def show_dtype(s: pd.Series) -> pd.Series:
    return pd.Series([str(s.dtype)] * len(s))

bonuses = spark.createDataFrame([(1, 10), (2, None)], "id int, bonus int").coalesce(1)
bonuses.select(show_dtype("bonus").alias("dtype_seen_in_udf")).show()
```

### Expected Output
```
+-----------------+
|dtype_seen_in_udf|
+-----------------+
|          float64|
|          float64|
+-----------------+
```

The dtype is decided per batch: a batch with no nulls in it arrives as `int32`, one with a null as `float64` (the `coalesce(1)` above puts both rows in one batch). The Spark 4.2 migration guide describes nullable `Int32`/`Int64` dtypes here instead, but the [runtime SQL config table](https://spark.apache.org/docs/latest/generated-runtime-sql-config-table.html) puts that behind `spark.sql.execution.pythonUDF.pandas.preferIntExtensionDtype`, which defaults to `false`. That's why the run above still shows `float64`. Set it to `true` and the same query shows `Int32`.

So don't assume an `int` column arrives as an integer Series. Check `s.dtype` when a result looks odd, and handle `NaN` as well as `None`.

## Two Other Kinds of Custom Function

**SQL UDFs** (new in Spark 4.0, [release notes](https://spark.apache.org/releases/spark-release-4-0-0.html)) are written in SQL, so they never leave the JVM. Spark inlines the body into the query, as the plan shows:

```python
spark.sql("""
    CREATE OR REPLACE TEMPORARY FUNCTION domain_of(email STRING)
    RETURNS STRING
    RETURN element_at(split(email, '@'), 2)
""")

spark.sql("SELECT name, domain_of(email) AS domain FROM employees").explain()
```

### Expected Output
```
== Physical Plan ==
*(1) Project [name#0, element_at(split(email#1, @, -1), 2, None, true) AS domain#82]
+- *(1) Scan ExistingRDD[name#0,email#1,salary#2L]
```

There is no `EvalPython` step: the function became ordinary built-in expressions.

**Python UDTFs** (user-defined *table* functions) return several rows per input instead of one value. You write a class whose `eval` method `yield`s rows. Since Spark 4.2 they also use Arrow by default:

```python
from pyspark.sql.functions import udtf

@udtf(returnType="name: string, word: string")
class SplitName:
    def eval(self, name: str):
        for word in name.split(" "):
            yield name, word

spark.udtf.register("split_name", SplitName)
spark.sql("""
    SELECT e.salary, s.word
    FROM employees e, LATERAL split_name(e.name) s
""").show()
```

### Expected Output
```
+------+-------+
|salary|   word|
+------+-------+
|120000|  Alice|
|120000|Johnson|
| 95000|    Bob|
| 95000|  Smith|
|130000|Charlie|
|130000|  Brown|
| 88000|  Diana|
| 88000| Prince|
+------+-------+
```

For this particular job the built-in `explode(split(name, " "))` would do. UDTFs earn their place when the per-row logic needs real Python.

## When You Actually Need a Python UDF

- Logic that truly needs a Python library: an odd file format, an NLP tokenizer, a validation package your team already maintains
- Business rules too tangled for `when/otherwise` that you want to unit-test as plain Python
- Scoring a model on each row (prefer a pandas UDF with the iterator form, so the model loads once)

Reach for them in this order: built-in functions, then a SQL UDF, then a pandas UDF, then a plain Python UDF.

## Common Mistakes

- **Writing a UDF for something a built-in already does.** Check the functions reference first.
- **Forgetting the return type.** `udf(f)` defaults to `StringType()`, so a function that returns numbers gives you strings.
- **Not handling `None`.** Nulls arrive as `None`, and `None.split("@")` raises an error that fails the whole task.
- **Returning a different type from the one declared.** Spark doesn't always tell you. On 4.3.0, a UDF declared `"int"` that returns `1.5` gives `1` on the default Arrow path (silently truncated) and `NULL` with `useArrow=False`; a value it can't convert at all, such as a list, fails the task. Return exactly the declared type.
- **Workers using a different Python.** If a UDF fails with `No module named 'pyarrow'` although pyarrow is installed, Spark started its Python workers with another interpreter. Activate your virtual environment before starting Python, or set the `PYSPARK_PYTHON` environment variable to your environment's `python`.
- **Trusting old speed multipliers.** Advice like "UDFs are always 100x slower" predates Arrow-by-default. Look at the plan and the Spark UI for your own job.

## Practice

**1.** Without a UDF, add a column `first_name` holding the first word of `name` in upper case (for example `ALICE`).

<details><summary>Show answer</summary>

```python
from pyspark.sql.functions import upper

df.select("name", upper(element_at(split(col("name"), " "), 1)).alias("first_name")).show()
```

```
+-------------+----------+
|         name|first_name|
+-------------+----------+
|Alice Johnson|     ALICE|
|    Bob Smith|       BOB|
|Charlie Brown|   CHARLIE|
| Diana Prince|     DIANA|
+-------------+----------+
```

</details>

**2.** Write a pandas UDF `with_raise` that takes `salary` and returns it multiplied by 1.10 (a 10 percent raise) as a double, rounded to 2 decimals. Show `name`, `salary` and the new column.

<details><summary>Show answer</summary>

```python
@pandas_udf("double")
def with_raise(salary: pd.Series) -> pd.Series:
    return (salary * 1.10).round(2)

df.select("name", "salary", with_raise(col("salary")).alias("new_salary")).show()
```

```
+-------------+------+----------+
|         name|salary|new_salary|
+-------------+------+----------+
|Alice Johnson|120000|  132000.0|
|    Bob Smith| 95000|  104500.0|
|Charlie Brown|130000|  143000.0|
| Diana Prince| 88000|   96800.0|
+-------------+------+----------+
```

</details>

**3.** Create a temporary SQL UDF `salary_band(s BIGINT)` that returns `Senior` (120,000 or more), `Mid` (95,000 or more) or `Junior`, and use it on the `employees` view.

<details><summary>Show answer</summary>

```python
spark.sql("""
    CREATE OR REPLACE TEMPORARY FUNCTION salary_band(s BIGINT)
    RETURNS STRING
    RETURN CASE WHEN s >= 120000 THEN 'Senior'
                WHEN s >= 95000 THEN 'Mid'
                ELSE 'Junior' END
""")
spark.sql("SELECT name, salary, salary_band(salary) AS band FROM employees").show()
```

```
+-------------+------+------+
|         name|salary|  band|
+-------------+------+------+
|Alice Johnson|120000|Senior|
|    Bob Smith| 95000|   Mid|
|Charlie Brown|130000|Senior|
| Diana Prince| 88000|Junior|
+-------------+------+------+
```

</details>

## Key Takeaways

- A Python UDF runs your function in a Python worker on batches of rows. Since Spark 4.2 those batches use Arrow by default (`ArrowEvalPython` in the plan).
- The costs that remain are the per-row Python call and the fact that Catalyst can't optimize inside the function.
- Prefer built-ins, then SQL UDFs, then type-hinted pandas UDFs, then plain Python UDFs.
- Always declare the return type and handle `None`.

## Next Lesson

Module 3 is complete. So far we've focused on *what* to do with PySpark. **Module 4: Spark Internals** looks at *how Spark runs it*, starting with **Lesson 18: Lazy Evaluation and the DAG**.
