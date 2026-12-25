---
title: "Spark vs Pandas — When to Use Which"
description: "Compare PySpark with pandas, Polars and DuckDB. Learn when each fits, how lazy and eager execution differ, and how the pandas API on Spark bridges the two."
order: 2
module: "getting-started"
module_title: "Getting Started"
tags: ["pyspark", "pandas", "comparison"]
prev_slug: "what-is-spark"
next_slug: "installing-pyspark"
---

# Spark vs Pandas — When to Use Which

## What You'll Learn
- The fundamental differences between Spark and pandas
- Where Polars and DuckDB fit in
- How lazy and eager execution differ, with code you can run
- The pandas API on Spark, and moving data between pandas and Spark
- A simple rule for deciding which tool to use

## The Core Difference

**pandas** runs on a single machine and keeps the whole table in that machine's memory. It runs each line as soon as you write it. It's intuitive and perfect for exploring data.

**Spark** splits a table into partitions and processes them in parallel, on your laptop's cores or across a cluster. It builds a plan first and runs it only when you ask for a result. It handles huge datasets but has more overhead for small ones.

Think of it this way: pandas is a hatchback (quick to start, limited cargo). Spark is a freight train (slow to get going, but it moves mountains).

Two newer single-machine tools are worth knowing too:

- **[Polars](https://pola.rs/)** is a fast DataFrame library for Python and Rust. Its lazy API plans a whole query before running it, much like Spark does, but on one machine.
- **[DuckDB](https://duckdb.org/)** is an analytical SQL database that runs inside your Python process and reads CSV and Parquet directly.

For data that fits on one machine, both are often faster than pandas and far lighter than Spark.

## Side-by-Side Comparison

| Feature | pandas | Polars / DuckDB | PySpark |
|---------|--------|-----------------|---------|
| Where it runs | One machine | One machine | One machine or a cluster |
| Execution | Eager (each line runs now) | Lazy or eager / SQL | Lazy (plan first, run on an action) |
| Comfortable data size | Fits in memory with room to spare | Larger than pandas on the same machine | Tens of GB to petabytes |
| Start-up cost | None | None | Seconds (starts a JVM) |
| Best for | Exploration, small data, plotting | Fast single-machine analytics | Big ETL, shared platforms, streaming |

The course's rule of thumb (the same one as Lesson 1): **if the data fits comfortably in your laptop's memory (a few gigabytes), start with pandas, Polars or DuckDB. Reach for Spark when it doesn't, or when your team's platform already runs Spark.** That's a judgement call, not a hard limit.

## The Same Task in Both

First, create the sample file from Lesson 1 so this lesson runs on its own:

```python
import csv
import datetime

products = [("Widget", 29.99), ("Gadget", 49.99), ("Gizmo", 19.99)]
start = datetime.date(2024, 1, 1)

with open("sales_data.csv", "w", newline="") as f:
    writer = csv.writer(f)
    writer.writerow(["date", "product", "units", "revenue"])
    for i in range(900):
        name, price = products[i % 3]
        units = 1 + (i * 7) % 5
        writer.writerow([start + datetime.timedelta(days=i // 3), name, units, round(price * units, 2)])
```

### Average revenue per product

**pandas approach** (we call the pandas DataFrame `pdf` to keep it apart from Spark's `df`):

```python
import pandas as pd

pdf = pd.read_csv("sales_data.csv")
avg_revenue = pdf.groupby("product")["revenue"].mean().round(2)
print(avg_revenue)
```

### Expected Output
```
product
Gadget    149.97
Gizmo      59.97
Widget     89.97
Name: revenue, dtype: float64
```

**PySpark approach:**

```python
from pyspark.sql import SparkSession
from pyspark.sql import functions as F

spark = SparkSession.builder.appName("Compare").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

df = spark.read.csv("sales_data.csv", header=True, inferSchema=True)
avg_revenue = (
    df.groupBy("product")
      .agg(F.round(F.avg("revenue"), 2).alias("avg_revenue"))
      .orderBy("product")
)
avg_revenue.show()
```

### Expected Output
```
+-------+-----------+
|product|avg_revenue|
+-------+-----------+
| Gadget|     149.97|
|  Gizmo|      59.97|
| Widget|      89.97|
+-------+-----------+
```

Same answer, two styles. Notice that pandas sorts groups by default, while Spark makes no promise about row order unless you add `orderBy`.

## Lazy vs Eager Evaluation

This is the biggest conceptual difference. pandas executes each operation immediately:

```python
# pandas: this filter runs RIGHT NOW and builds a new table in memory
big_pdf = pdf[pdf["revenue"] > 150]
print(len(big_pdf))
```

### Expected Output
```
120
```

Spark records a plan and runs nothing until you call an **action**:

```python
# PySpark: this only adds a step to the plan. No data is read yet.
big = df.filter(F.col("revenue") > 150)

# count() is an action, so THIS triggers the work
print(big.count())
```

### Expected Output
```
120
```

Waiting lets Spark optimise the whole pipeline before running it, like a GPS planning the full route before you start driving. For example, it can push a filter down so less data is read in the first place. Lessons 18 and 21 show this in the query plan.

## The pandas API on Spark

If you already know pandas, Spark ships a pandas-style API that runs on the Spark engine. You write pandas-like code; Spark does the work in parallel:

```python
import pyspark.pandas as ps

psdf = ps.read_csv("sales_data.csv")
print(psdf.groupby("product")["revenue"].mean().round(2).sort_index())
```

### Expected Output
```
product
Gadget    149.97
Gizmo      59.97
Widget     89.97
Name: revenue, dtype: float64
```

(You may also see a `PandasAPIOnSparkAdviceWarning` about the default index. It's advice, not an error.)

It's a handy bridge for moving pandas code to bigger data, but it isn't a perfect copy of pandas. One difference matters in Spark 4: ANSI mode is on, so invalid casts raise errors and strings no longer compare equal to numbers, as the [ANSI migration guide for pandas API on Spark](https://spark.apache.org/docs/4.2.0/api/python/user_guide/ansi_migration_guide.html) explains. For new Spark code, this course uses the native DataFrame API, which is what you'll find in most production pipelines.

## Moving Data Between pandas and Spark

You can convert in both directions. Spark uses Apache Arrow to make these conversions fast; it is switched on by default in current releases.

```python
# Spark -> pandas: pulls ALL rows to the driver, so only do this on small results
summary_pdf = avg_revenue.toPandas()
print(type(summary_pdf).__name__, summary_pdf.shape)

# pandas -> Spark
sdf = spark.createDataFrame(summary_pdf)
sdf.printSchema()
```

### Expected Output
```
DataFrame (3, 2)
root
 |-- product: string (nullable = true)
 |-- avg_revenue: double (nullable = true)
```

A common pattern is: do the heavy lifting in Spark, shrink the result with filters and aggregations, then call `toPandas()` for plotting or a quick look.

## When to Use Each

### Use pandas, Polars or DuckDB when:
- The data fits comfortably in memory (a few gigabytes on a laptop)
- You're exploring, plotting or prototyping interactively
- You want instant results with no start-up time

### Use Spark when:
- The data is larger than one machine can comfortably handle
- You run scheduled pipelines (ETL) that read and write big tables
- You join several large datasets
- You need Structured Streaming, or your platform (Databricks, Fabric) already runs Spark

## Common Mistakes

- **Using Spark for a 100 MB file.** Spark's start-up alone can take longer than pandas needs for the whole job. Use the right tool for the scale.
- **Calling `collect()` or `toPandas()` on a big DataFrame.** Both pull every row to the driver, a single machine, which defeats the purpose and can crash it. Use `.show()`, `.take(n)` or `.limit(n)` to peek.
- **Assuming identical APIs.** The two APIs look alike but differ in the details: pandas has `groupby`, Spark has `groupBy`; pandas filters with `pdf[pdf["units"] > 1]`, Spark with `df.filter(F.col("units") > 1)`; and Spark doesn't keep row order unless you sort.

## Key Takeaways
- pandas, Polars and DuckDB run on one machine; Spark runs on one machine or many.
- Rule of thumb: if it fits comfortably in a laptop's memory, start single-machine; move to Spark when it doesn't.
- pandas is eager; Spark is lazy and only runs work when an action asks for a result.
- `pyspark.pandas` gives you a pandas-style API on Spark, with some ANSI-mode differences.
- `toPandas()` and `createDataFrame(pdf)` move data across, using Arrow by default. Only bring small results back to pandas.

## Practice

These use `pdf` (pandas) and `df` (Spark) from this lesson.

**1. In Spark, count how many rows have `units` equal to 5.**

<details><summary>Show answer</summary>

```python
print(df.filter(F.col("units") == 5).count())
```

```
180
```

</details>

**2. Do the same count in pandas and check you get the same number.**

<details><summary>Show answer</summary>

```python
print(len(pdf[pdf["units"] == 5]))
```

```
180
```

</details>

**3. In Spark, compute total units per product, then bring the (small) result into pandas with `toPandas()` and print it.**

<details><summary>Show answer</summary>

```python
units_pdf = (
    df.groupBy("product")
      .agg(F.sum("units").alias("total_units"))
      .orderBy("product")
      .toPandas()
)
print(units_pdf)
```

```
  product  total_units
0  Gadget          900
1   Gizmo          900
2  Widget          900
```

</details>

## Next Lesson
Now that you know when to use Spark, let's get it installed on your machine.
