---
title: "Temp Views, Global Views, and When to Use Each"
description: "Understand temp views, global temp views and saved tables in PySpark: how long each lives, who can see it, and when to use createOrReplaceTempView, createGlobalTempView or saveAsTable."
order: 14
module: "spark-sql"
module_title: "Spark SQL"
tags: ["pyspark", "temp view", "global view", "createOrReplaceTempView", "saveAsTable", "beginner"]
prev_slug: "sql-queries-on-dataframes"
next_slug: "joins"
---

# Temp Views, Global Views, and When to Use Each

## What You'll Learn
- The difference between temp views and global temp views
- When each type of view disappears
- How to list, check, and drop views
- How a saved table (`saveAsTable`) differs from a view
- Practical patterns for organizing views in a pipeline

## Two Types of Views

PySpark has two ways to give a DataFrame a SQL name:

```python
from pyspark.sql import SparkSession
from pyspark.sql.functions import col

spark = SparkSession.builder.appName("Views").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

data = [("Alice", 120000), ("Bob", 95000), ("Charlie", 130000)]
df = spark.createDataFrame(data, ["name", "salary"])

# Type 1: Temp View, visible only in THIS SparkSession
df.createOrReplaceTempView("employees")

# Type 2: Global Temp View, visible to every SparkSession in the same Spark application
df.createOrReplaceGlobalTempView("employees_global")
```

## Temp Views (The One You'll Use Almost Always)

A temp view lives inside the current SparkSession. It disappears when the session ends.

```python
# Query a temp view by its name
spark.sql("SELECT * FROM employees").show()
```

### Expected Output
```
+-------+------+
|   name|salary|
+-------+------+
|  Alice|120000|
|    Bob| 95000|
|Charlie|130000|
+-------+------+
```

### createOrReplace vs create

```python
# createOrReplaceTempView overwrites the view if it already exists
df.createOrReplaceTempView("employees")  # safe to call again and again

# createTempView raises an error if the view already exists
df.createTempView("new_view")            # fine the first time...
try:
    df.createTempView("new_view")        # ...but not the second
except Exception as e:
    print(type(e).__name__, e.getCondition())
```

### Expected Output
```
AnalysisException TEMP_TABLE_OR_VIEW_ALREADY_EXISTS
```

Use `createOrReplaceTempView` almost always, so re-running a notebook cell doesn't fail.

## Global Temp Views (Rarely Needed)

A global temp view belongs to the whole Spark application rather than one session. It lives in a special database called `global_temp`, and you must use that prefix:

```python
spark.sql("SELECT * FROM global_temp.employees_global").show()
```

### Expected Output
```
+-------+------+
|   name|salary|
+-------+------+
|  Alice|120000|
|    Bob| 95000|
|Charlie|130000|
+-------+------+
```

Without the `global_temp.` prefix, Spark looks for a regular temp view and doesn't find it.

### Seeing the difference

One Spark application can have several SparkSessions. `spark.newSession()` creates a second one that shares the same cluster but has its own temp views:

```python
other = spark.newSession()

print("global view from the other session:", other.sql("SELECT COUNT(*) FROM global_temp.employees_global").first()[0])
print("temp view visible to the other session:", other.catalog.tableExists("employees"))
```

### Expected Output
```
global view from the other session: 3
temp view visible to the other session: False
```

The other session can read the global view but can't see `employees` at all.

**When would you use a global temp view?** Rarely. It matters when several SparkSessions inside one application need to share a named result, for example notebooks attached to the same classic Databricks cluster. Two caveats: its lifetime is tied to the Spark application (when the application stops, it's gone), and [Databricks serverless compute doesn't support global temporary views](https://docs.databricks.com/aws/en/compute/serverless/limitations.md) at all. For single scripts and pipelines, regular temp views are all you need.

## Managing Views

### List views

```python
# Temp views in the current session
spark.sql("SHOW VIEWS").show()

# Global temp views live in the global_temp database
spark.sql("SHOW VIEWS IN global_temp").show()
```

### Expected Output
```
+---------+---------+-----------+
|namespace| viewName|isTemporary|
+---------+---------+-----------+
|         |employees|       true|
|         | new_view|       true|
+---------+---------+-----------+

+-----------+----------------+-----------+
|  namespace|        viewName|isTemporary|
+-----------+----------------+-----------+
|global_temp|employees_global|       true|
|           |       employees|       true|
|           |        new_view|       true|
+-----------+----------------+-----------+
```

Listing `global_temp` also shows your session's own temp views (the rows with an empty namespace). That's just how Spark reports them.

### Check if a view exists

```python
print(spark.catalog.tableExists("employees"))
print(spark.catalog.tableExists("nonexistent"))
```

### Expected Output
```
True
False
```

### Drop a view

```python
print(spark.catalog.dropTempView("new_view"))
print(spark.catalog.dropGlobalTempView("employees_global"))
print(spark.catalog.tableExists("new_view"))
```

### Expected Output
```
True
True
False
```

Both drop methods return `True` if a view was dropped. Dropping a view does NOT delete any data; it only removes the name. The DataFrame still exists if a variable points to it.

## Views vs Saved Tables

A view is just a name for a query. Nothing is written anywhere, and it vanishes with its session. When you want data to outlive your session, so another job or another person can read it tomorrow, you **save a table**:

```python
import shutil

def clear_leftover(table):
    # Local-only housekeeping, explained below the output
    if not spark.catalog.tableExists(table):
        warehouse = spark.conf.get("spark.sql.warehouse.dir").removeprefix("file:")
        shutil.rmtree(f"{warehouse}/{table}", ignore_errors=True)

clear_leftover("employees_table")
df.write.mode("overwrite").saveAsTable("employees_table")

spark.sql("SHOW TABLES").show()
spark.table("employees_table").orderBy("name").show()
```

### Expected Output
```
+---------+---------------+-----------+
|namespace|      tableName|isTemporary|
+---------+---------------+-----------+
|  default|employees_table|      false|
|         |      employees|       true|
+---------+---------------+-----------+

+-------+------+
|   name|salary|
+-------+------+
|  Alice|120000|
|    Bob| 95000|
|Charlie|130000|
+-------+------+
```

`SHOW TABLES` lists real tables and temp views together; the `isTemporary` column tells them apart. `saveAsTable` wrote actual files (Parquet, in a `spark-warehouse/` folder next to where you ran this) and registered the table in the session's **catalog**.

What happens next depends on where you run Spark:

- **Plain local PySpark** (this course's setup) uses an in-memory catalog. The files stay on disk, but the table *name* is forgotten when the session ends. Run the same `saveAsTable` in a new session and Spark refuses with `LOCATION_ALREADY_EXISTS`, because a folder is already sitting where the table would go. That's what `clear_leftover` handles: it deletes the old folder only when the catalog doesn't know the table. Fine for practice; never do this to a shared warehouse.
- **A Hive metastore** (`SparkSession.builder.enableHiveSupport()` on a cluster set up for it) keeps table names between sessions.
- **Databricks (Unity Catalog) and Microsoft Fabric lakehouses** keep tables permanently, with permissions, and `saveAsTable` creates a **Delta** table by default (Lesson 12 explains Delta).

Rule of thumb: temp views for steps inside one job; saved tables for anything another job or person will read.

## Practical Pattern: Pipeline with Multiple Views

In a real ETL job, you often create a chain of views, one per stage:

```python
orders = spark.createDataFrame(
    [(1, 101, 999.99, "2024-01-15"),
     (2, 102, 699.99, "2024-01-15"),
     (3, 101, 449.99, "2024-01-16"),
     (4, 103, 0.0, "2024-01-16"),       # a zero-amount test order
     (5, 104, 79.99, None),             # missing date
     (6, 105, 9999.0, "2024-01-17")],
    ["order_id", "customer_id", "amount", "order_date"],
)
orders.createOrReplaceTempView("raw_orders")

# Cleaned data
clean_orders = spark.sql("""
    SELECT order_id, customer_id, amount, CAST(order_date AS DATE) AS order_date
    FROM raw_orders
    WHERE amount > 0 AND order_date IS NOT NULL
""")
clean_orders.createOrReplaceTempView("clean_orders")

# Aggregated data
daily_summary = spark.sql("""
    SELECT
        order_date,
        COUNT(*) AS order_count,
        ROUND(SUM(amount), 2) AS total_revenue
    FROM clean_orders
    GROUP BY order_date
""")
daily_summary.createOrReplaceTempView("daily_summary")

# Final query
spark.sql("""
    SELECT * FROM daily_summary
    WHERE total_revenue > 1000
    ORDER BY order_date
""").show()
```

### Expected Output
```
+----------+-----------+-------------+
|order_date|order_count|total_revenue|
+----------+-----------+-------------+
|2024-01-15|          2|      1699.98|
|2024-01-17|          1|       9999.0|
+----------+-----------+-------------+
```

Each view builds on the previous one: `raw_orders` → `clean_orders` → `daily_summary`. The stages are readable, and you can query any intermediate view while debugging. Order 4 (zero amount) and order 5 (no date) were dropped in the cleaning step, and 16 January's 449.99 fell below the final threshold.

## Views vs DataFrames: What's the Difference?

A view IS a DataFrame with a SQL name attached:

```python
# These are equivalent
df.filter(col("salary") > 100000).show()
spark.sql("SELECT * FROM employees WHERE salary > 100000").show()
```

### Expected Output
```
+-------+------+
|   name|salary|
+-------+------+
|  Alice|120000|
|Charlie|130000|
+-------+------+

+-------+------+
|   name|salary|
+-------+------+
|  Alice|120000|
|Charlie|130000|
+-------+------+
```

The only difference is how you reach them:
- **DataFrame variable** (`df`): used in Python code
- **View name** (`"employees"`): used in SQL strings

Both point to the same query, use the same optimizer, and copy no data.

## Common Mistakes

- **Forgetting the `global_temp.` prefix for global views.** `SELECT * FROM employees_global` fails; you need `global_temp.employees_global`.
- **Expecting views to survive a restart.** All temp views (and global temp views) disappear when the session or application ends. Save a table if you need the data later.
- **Relying on global temp views on serverless platforms.** Databricks serverless doesn't support them. Pass DataFrames or save a table instead.
- **Replacing a view that earlier DataFrames still use, on Spark Connect.** In a classic session a DataFrame built with `spark.table("v")` keeps the plan the view had at that moment. On Spark Connect it only stores the name and looks the view up when it runs, so replacing `v` changes the result of every DataFrame that read it ([Spark Connect vs Classic](https://spark.apache.org/docs/latest/spark-connect-gotchas.html)). Give each stage its own view name.
- **Creating too many views.** Views are free (no copying), but dozens of them make a pipeline hard to follow. Use one per logical stage (raw, cleaned, aggregated), not per minor step.

## Practice

**1.** Register `clean_orders` under a second name, `orders_v2`, then use `SHOW VIEWS` to list all temp views whose names start with `orders` or `clean`.

<details><summary>Show answer</summary>

```python
clean_orders.createOrReplaceTempView("orders_v2")
spark.sql("SHOW VIEWS LIKE 'orders*|clean*'").show()
```

```
+---------+------------+-----------+
|namespace|    viewName|isTemporary|
+---------+------------+-----------+
|         |clean_orders|       true|
|         |   orders_v2|       true|
+---------+------------+-----------+
```

`SHOW VIEWS LIKE` takes a simple pattern where `*` matches anything and `|` separates alternatives.

</details>

**2.** Create a global temp view `daily_global` from `daily_summary` and read it from a brand-new session. Show the row count.

<details><summary>Show answer</summary>

```python
daily_summary.createOrReplaceGlobalTempView("daily_global")
fresh = spark.newSession()
print(fresh.table("global_temp.daily_global").count())
```

```
3
```

</details>

**3.** Save `daily_summary` as a table called `daily_revenue`, then check with the catalog that it's a real (non-temporary) table.

<details><summary>Show answer</summary>

```python
clear_leftover("daily_revenue")
daily_summary.write.mode("overwrite").saveAsTable("daily_revenue")
t = spark.catalog.getTable("daily_revenue")
print(t.name, t.tableType, t.isTemporary)
```

```
daily_revenue MANAGED False
```

`MANAGED` means Spark owns both the table name and its files: dropping the table deletes the files too.

</details>

## Key Takeaways

- `createOrReplaceTempView` is your go-to: one session, gone when the session ends.
- Global temp views are shared across sessions of one application, need the `global_temp.` prefix, and aren't supported on Databricks serverless.
- Views don't copy data; they're SQL names for DataFrames.
- `saveAsTable` writes real files and registers a table. On Databricks and Fabric it's a Delta table that persists; locally the name lasts only for the session.
- Use views to create readable pipeline stages: raw → cleaned → aggregated → output.

## Next Lesson

Views let you query single tables with SQL. But real data engineering means combining data from several sources. In **Lesson 15: Joins**, we'll combine DataFrames using inner, left, right, full, anti, and cross joins.
