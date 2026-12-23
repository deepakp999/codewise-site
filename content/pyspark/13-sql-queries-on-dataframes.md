---
title: "Running SQL Queries on PySpark DataFrames"
description: "Learn how to query PySpark DataFrames with SQL: createOrReplaceTempView, spark.sql, passing DataFrames and parameters safely, and Spark 4's SQL pipe syntax."
order: 13
module: "spark-sql"
module_title: "Spark SQL"
tags: ["pyspark", "spark sql", "sql query", "temp view", "parameterized sql", "beginner"]
prev_slug: "reading-files"
next_slug: "temp-views"
---

# Running SQL Queries on DataFrames

## What You'll Learn
- How to register a DataFrame as a SQL table
- How to run SQL queries with `spark.sql()`
- How to pass DataFrames and values into SQL safely, without f-strings
- What Spark 4's SQL pipe syntax (`|>`) looks like
- When to use SQL vs the DataFrame API, and how to mix them

## Why SQL in PySpark?

You already know the DataFrame API: `df.select()`, `df.filter()`, `df.groupBy()`. So why learn SQL too?

Two practical reasons. First, many data teams have analysts who know SQL but not Python. If you expose your DataFrames as SQL tables, they can query them directly. Second, some logic is simply easier to read in SQL: joins across several tables, subqueries, and CASE expressions.

PySpark's SQL engine uses the same optimizer (Catalyst) as the DataFrame API, so there's no performance difference. Choose whichever is clearer for the task.

## Step 1: Register a DataFrame as a SQL Table

```python
from pyspark.sql import SparkSession
from pyspark.sql import functions as F
from pyspark.sql.functions import col

spark = SparkSession.builder.appName("SparkSQL").getOrCreate()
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

# Register as a temporary SQL view
df.createOrReplaceTempView("employees")
```

That last line is the key. It tells Spark: "Let me query this DataFrame using the name `employees` in SQL." The data doesn't move or get copied; it's just a name pointing to the same DataFrame.

## Step 2: Run SQL Queries

```python
# Simple SELECT
result = spark.sql("SELECT name, salary FROM employees WHERE salary > 100000 ORDER BY name")
result.show()
```

### Expected Output
```
+-------+------+
|   name|salary|
+-------+------+
|  Alice|120000|
|Charlie|130000|
|  Frank|145000|
|  Henry|105000|
+-------+------+
```

The result of `spark.sql()` is a regular PySpark DataFrame. You can chain DataFrame operations on it, save it, or register it as another view.

## Common SQL Operations

### GROUP BY with aggregations

```python
spark.sql("""
    SELECT
        department,
        COUNT(*) AS headcount,
        ROUND(AVG(salary), 0) AS avg_salary,
        MAX(salary) AS max_salary
    FROM employees
    GROUP BY department
    ORDER BY avg_salary DESC
""").show()
```

### Expected Output
```
+-----------+---------+----------+----------+
| department|headcount|avg_salary|max_salary|
+-----------+---------+----------+----------+
|Engineering|        3|  131667.0|    145000|
|  Marketing|        3|   97333.0|    105000|
|      Sales|        2|   92500.0|     97000|
+-----------+---------+----------+----------+
```

### CASE WHEN (SQL's if/else)

```python
spark.sql("""
    SELECT
        name,
        salary,
        CASE
            WHEN salary >= 120000 THEN 'Senior'
            WHEN salary >= 95000 THEN 'Mid'
            ELSE 'Junior'
        END AS level
    FROM employees
    ORDER BY salary DESC
""").show()
```

### Expected Output
```
+-------+------+------+
|   name|salary| level|
+-------+------+------+
|  Frank|145000|Senior|
|Charlie|130000|Senior|
|  Alice|120000|Senior|
|  Henry|105000|   Mid|
|  Grace| 97000|   Mid|
|    Bob| 95000|   Mid|
|    Eve| 92000|Junior|
|  Diana| 88000|Junior|
+-------+------+------+
```

### HAVING (filter after GROUP BY)

```python
# Departments where average salary exceeds 95,000
spark.sql("""
    SELECT department, ROUND(AVG(salary), 0) AS avg_salary
    FROM employees
    GROUP BY department
    HAVING AVG(salary) > 95000
    ORDER BY department
""").show()
```

### Expected Output
```
+-----------+----------+
| department|avg_salary|
+-----------+----------+
|Engineering|  131667.0|
|  Marketing|   97333.0|
+-----------+----------+
```

### DISTINCT

```python
spark.sql("SELECT DISTINCT department FROM employees ORDER BY department").show()
```

### Expected Output
```
+-----------+
| department|
+-----------+
|Engineering|
|  Marketing|
|      Sales|
+-----------+
```

## Quotes in Spark SQL

Spark SQL uses three kinds of quotes, and they don't all mean what they mean in other databases:

- `'single quotes'` are string literals: `WHERE name = 'Alice'`.
- `"double quotes"` are **also string literals** by default in Spark (see [Literals](https://spark.apache.org/docs/latest/sql-ref-literals.html)). In PostgreSQL or standard SQL they would be identifiers. Spark only treats them as identifiers if you set `spark.sql.ansi.doubleQuotedIdentifiers=true`, which is `false` by default, even with ANSI mode on.
- `` `backticks` `` quote identifiers, such as a column name with a space or dot in it (see [Identifiers](https://spark.apache.org/docs/latest/sql-ref-identifier.html)).

```python
print(spark.conf.get("spark.sql.ansi.doubleQuotedIdentifiers"))

spark.sql("""
    SELECT name AS `employee name`, "Alice" AS greeting
    FROM employees
    WHERE name = 'Alice'
""").show()
```

### Expected Output
```
false
+-------------+--------+
|employee name|greeting|
+-------------+--------+
|        Alice|   Alice|
+-------------+--------+
```

`"Alice"` came back as text, not as a column. Single quotes for strings and backticks for odd column names work everywhere, so stick to those.

## Passing DataFrames and Values into SQL

It's tempting to build SQL with Python f-strings: `spark.sql(f"SELECT * FROM employees WHERE department = '{dept}'")`. Don't. If `dept` comes from a user or a file, a value like `x' OR '1'='1` changes the meaning of your query (SQL injection), and quotes inside values break it.

`spark.sql()` has two safer tools (see the [`SparkSession.sql` API reference](https://spark.apache.org/docs/latest/api/python/reference/pyspark.sql/api/pyspark.sql.SparkSession.sql.html)):

- **`args=` parameter markers**: write `:name` in the SQL and pass the values in a dictionary. Spark binds them as literals, so they can never change the query's structure.
- **DataFrame placeholders**: write `{df}` in the SQL and pass the DataFrame as a keyword argument. You can query a DataFrame without registering a view first. (The API reference still labels these keyword arguments "experimental".)

```python
dept = "Engineering"
min_salary = 125000

spark.sql(
    "SELECT name, salary FROM {emp} WHERE department = :dept AND salary >= :min_salary ORDER BY salary DESC",
    args={"dept": dept, "min_salary": min_salary},
    emp=df,
).show()
```

### Expected Output
```
+-------+------+
|   name|salary|
+-------+------+
|  Frank|145000|
|Charlie|130000|
+-------+------+
```

Use `args=` for values. Use `{name}` placeholders only for DataFrames and column objects, never for user input: they are filled in with Python string formatting before Spark parses the query.

## SQL Pipe Syntax (Spark 4.0+)

Spark 4.0 added an alternative way to write SQL, the [pipe syntax](https://spark.apache.org/docs/latest/sql-pipe-syntax.html). You start with `FROM` and chain steps with `|>`, each step working on the result of the one before. It reads top to bottom, in the order the work happens, much like a chain of DataFrame calls:

```python
spark.sql("""
    FROM employees
    |> WHERE salary > 90000
    |> AGGREGATE COUNT(*) AS headcount, ROUND(AVG(salary), 0) AS avg_salary
       GROUP BY department
    |> ORDER BY avg_salary DESC
""").show()
```

### Expected Output
```
+-----------+---------+----------+
| department|headcount|avg_salary|
+-----------+---------+----------+
|Engineering|        3|  131667.0|
|  Marketing|        3|   97333.0|
|      Sales|        1|   97000.0|
+-----------+---------+----------+
```

The `WHERE` runs before the aggregation, so Diana's 88,000 is filtered out and Sales counts one person. The classic `SELECT ... FROM ... WHERE ... GROUP BY` form still works and is what you'll see in most code. Pipe syntax is handy for long, step-by-step queries.

## Mixing SQL and DataFrame API

You can freely switch between SQL and DataFrame operations:

```python
# Start with SQL
high_earners = spark.sql("SELECT * FROM employees WHERE salary > 100000")

# Continue with DataFrame API
result = high_earners \
    .groupBy("department") \
    .count() \
    .orderBy("count", ascending=False)

result.show()
```

### Expected Output
```
+-----------+-----+
| department|count|
+-----------+-----+
|Engineering|    3|
|  Marketing|    1|
+-----------+-----+
```

You can also go the other direction: take a DataFrame result and register it as a new view.

```python
result.createOrReplaceTempView("dept_counts")
spark.sql("SELECT * FROM dept_counts WHERE count > 1").show()
```

### Expected Output
```
+-----------+-----+
| department|count|
+-----------+-----+
|Engineering|    3|
+-----------+-----+
```

## SQL vs DataFrame API: When to Use Which

Both compile to the same execution plan. The choice is about readability:

```python
# DataFrame API
df.filter(col("department") == "Engineering") \
    .groupBy("department") \
    .agg(F.avg("salary").alias("avg_salary")) \
    .show()

# SQL: same result, same performance
spark.sql("""
    SELECT department, AVG(salary) AS avg_salary
    FROM employees
    WHERE department = 'Engineering'
    GROUP BY department
""").show()
```

### Expected Output
```
+-----------+------------------+
| department|        avg_salary|
+-----------+------------------+
|Engineering|131666.66666666666|
+-----------+------------------+

+-----------+------------------+
| department|        avg_salary|
+-----------+------------------+
|Engineering|131666.66666666666|
+-----------+------------------+
```

**Use SQL when:** the query involves several joins, subqueries or CASE expressions, or when your team thinks in SQL.

**Use the DataFrame API when:** you're building a pipeline with many chained steps, or you need to build columns in code (like looping over column names).

**Use both when:** that's what most real codebases do.

## Common Mistakes

- **Forgetting to create the view first.** `spark.sql("SELECT * FROM staff")` fails with `[TABLE_OR_VIEW_NOT_FOUND] The table or view `staff` cannot be found` if no view of that name exists. Register it with `createOrReplaceTempView`, or pass the DataFrame with a `{placeholder}`.
- **Expecting double quotes to mean a column name.** In Spark, `"salary"` is the text `salary`, so `WHERE "salary" > 100000` compares a string. Use the bare name or backticks.
- **Building SQL with f-strings.** Pass values with `args=` instead.
- **Assuming SQL views persist between sessions.** Temp views exist only within the current SparkSession. The next lesson covers view lifetimes and real tables.

## Practice

These use the `employees` view from the lesson.

**1.** With SQL, list each department with the name and salary of its lowest-paid employee. (Hint: a `JOIN` back to a grouped result, or `MIN_BY(name, salary)`.)

<details><summary>Show answer</summary>

```python
spark.sql("""
    SELECT department,
           MIN_BY(name, salary) AS lowest_paid,
           MIN(salary) AS salary
    FROM employees
    GROUP BY department
    ORDER BY department
""").show()
```

```
+-----------+-----------+------+
| department|lowest_paid|salary|
+-----------+-----------+------+
|Engineering|      Alice|120000|
|  Marketing|        Eve| 92000|
|      Sales|      Diana| 88000|
+-----------+-----------+------+
```

`MIN_BY(x, y)` returns the value of `x` from the row where `y` is smallest.

</details>

**2.** Write a parameterised query that returns everyone who started on or after a given date, passed with `args=`. Use `"2021-01-01"`.

<details><summary>Show answer</summary>

```python
spark.sql(
    "SELECT name, department, start_date FROM employees WHERE start_date >= :since ORDER BY start_date",
    args={"since": "2021-01-01"},
).show()
```

```
+-------+-----------+----------+
|   name| department|start_date|
+-------+-----------+----------+
|Charlie|Engineering|2021-03-20|
|  Grace|      Sales|2021-07-22|
|  Diana|      Sales|2022-11-10|
+-------+-----------+----------+
```

</details>

**3.** Rewrite this query in pipe syntax: total salary per department, keeping only departments whose total is over 250,000, sorted by total.

<details><summary>Show answer</summary>

```python
spark.sql("""
    FROM employees
    |> AGGREGATE SUM(salary) AS total GROUP BY department
    |> WHERE total > 250000
    |> ORDER BY total
""").show()
```

```
+-----------+------+
| department| total|
+-----------+------+
|  Marketing|292000|
|Engineering|395000|
+-----------+------+
```

A `WHERE` after `AGGREGATE` filters the aggregated rows, so pipe syntax doesn't need a separate `HAVING`.

</details>

## Key Takeaways

- `createOrReplaceTempView("name")` registers a DataFrame as a SQL table; `spark.sql("...")` returns a normal DataFrame.
- SQL and the DataFrame API use the same optimizer. Choose whichever reads more clearly.
- In Spark SQL, single and double quotes are both string literals; backticks are for identifiers.
- Pass values with `args=` and `:name` markers, not f-strings; pass DataFrames with `{df}` placeholders.
- Spark 4's pipe syntax (`FROM t |> WHERE ... |> AGGREGATE ...`) is an optional, top-to-bottom way to write SQL.

## Next Lesson

We used `createOrReplaceTempView` to make our DataFrame queryable via SQL. But what exactly is a "temp view", how long does it live, and how do you make a real table? In **Lesson 14: Temp Views, Global Views, and When to Use Each**, we'll look at view scoping and lifecycle.
