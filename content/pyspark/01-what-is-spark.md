---
title: "What is Apache Spark?"
description: "Learn what Apache Spark is, why it exists, where it sits in today's data stack, and when you should (and shouldn't) use it."
order: 1
module: "getting-started"
module_title: "Getting Started"
tags: ["pyspark", "beginner", "introduction"]
prev_slug: null
next_slug: "spark-vs-pandas"
---

# What is Apache Spark?

## What You'll Learn
- What Apache Spark is and why it was created
- How Spark differs from older big data tools and from single-machine tools
- Where Spark sits in a modern data platform (Spark 4, Spark Connect, lakehouse tables)
- When Spark is the right choice, and when it isn't
- Key ideas: distributed computing, in-memory processing, lazy execution

## The Big Picture

Apache Spark is an **open-source engine for processing large amounts of data**, either on one machine or spread across a cluster of many machines. The project describes itself as a "multi-language engine for executing data engineering, data science, and machine learning on single-node machines or clusters" ([spark.apache.org](https://spark.apache.org/)).

The core of Spark runs on the Java Virtual Machine (it is written mostly in Scala). You talk to it through one of several APIs: **Python (PySpark)**, SQL, Scala, Java and R. This course uses PySpark, so you write Python and Spark does the heavy lifting in the JVM.

### Why Spark exists

Before Spark, the standard tool for big data was **MapReduce**, part of Hadoop. MapReduce worked, but it wrote intermediate results to disk after every step. A job with ten steps meant ten rounds of writing to and reading from disk.

Spark's big idea was to keep intermediate data **in memory** between steps where it can, and to plan a whole chain of steps before running any of them. That made multi-step jobs (joins, aggregations, machine learning loops) much faster and much easier to write. You may still see "100x faster than Hadoop" in older articles; Spark's own site no longer makes that claim, so treat it as history. Today the comparison that matters is not Spark versus MapReduce, but Spark versus the single-machine tools you'll meet in the next lesson.

## Where Spark Sits Today

Spark has moved on a lot since its early days. A few things worth knowing before you start:

- **Spark 4 is current.** This course targets Spark 4.3, which is what `pip install pyspark` gives you today. Spark 4 turned on **ANSI SQL mode** by default, so bad casts and overflows raise errors instead of quietly returning nulls ([Spark 4.0 release notes](https://spark.apache.org/releases/spark-release-4-0-0.html)).
- **Spark Connect** splits your program (the client) from the Spark engine (the server), so your Python code can run on a laptop while Spark runs on a remote cluster ([Spark Connect overview](https://spark.apache.org/docs/latest/spark-connect-overview.html)). Managed services such as Databricks serverless use it under the hood. Lesson 4 shows what changes for you.
- **Lakehouse tables.** In production, Spark usually reads and writes table formats such as **Delta Lake** or **Apache Iceberg**. They store data as Parquet files and add transactions and safe overwrites on top. You'll meet them later in the course.
- **Where you run it.** Few teams run their own Spark clusters now. Spark is usually used through a managed platform: Databricks, Microsoft Fabric, Amazon EMR, Google Dataproc and others. The PySpark you learn here works on all of them.

## Your First Taste of PySpark

Here's a small, complete example. The first block writes a sample sales file (900 rows) so you have something to read. In real work the file would already exist.

```python
import csv
import datetime

# Write a small sample file: 300 days x 3 products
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

Now read it with Spark:

```python
from pyspark.sql import SparkSession

# Create a Spark session (your connection to the Spark engine)
spark = SparkSession.builder \
    .appName("MyFirstApp") \
    .getOrCreate()
spark.sparkContext.setLogLevel("ERROR")   # hide routine log messages

# Read a CSV file into a DataFrame
df = spark.read.csv("sales_data.csv", header=True, inferSchema=True)

# Count the rows
print(f"Total rows: {df.count()}")

# Show the first 5 rows
df.show(5)
```

### Expected Output
```
Total rows: 900
+----------+-------+-----+-------+
|      date|product|units|revenue|
+----------+-------+-----+-------+
|2024-01-01| Widget|    1|  29.99|
|2024-01-01| Gadget|    3| 149.97|
|2024-01-01|  Gizmo|    5|  99.95|
|2024-01-02| Widget|    2|  59.98|
|2024-01-02| Gadget|    4| 199.96|
+----------+-------+-----+-------+
only showing top 5 rows
```

Don't worry about every line yet. Lesson 4 explains the `SparkSession`, and lessons 6 and 7 explain reading files and schemas.

### Asking a real question

Counting rows is dull. Here is units and revenue per product, the kind of question Spark answers every day:

```python
from pyspark.sql import functions as F

summary = (
    df.groupBy("product")
      .agg(F.sum("units").alias("units_sold"),
           F.round(F.sum("revenue"), 2).alias("total_revenue"))
      .orderBy(F.col("total_revenue").desc())
)
summary.show()
```

### Expected Output
```
+-------+----------+-------------+
|product|units_sold|total_revenue|
+-------+----------+-------------+
| Gadget|       900|      44991.0|
| Widget|       900|      26991.0|
|  Gizmo|       900|      17991.0|
+-------+----------+-------------+
```

The same code would work unchanged on 900 million rows spread across a cluster. That is the point of Spark: you describe *what* you want, and Spark works out *how* to split the work.

## How Spark Works (Simplified)

```mermaid
graph LR
    A[Driver Program] --> B[Cluster Manager]
    B --> C[Worker Node 1]
    B --> D[Worker Node 2]
    B --> E[Worker Node 3]
    C --> F[Executor]
    D --> G[Executor]
    E --> H[Executor]
```

- The **driver** runs your program. It turns your DataFrame code into a plan and splits that plan into small **tasks**.
- The **cluster manager** (Kubernetes, YARN, or Spark's own standalone manager) hands out machines.
- **Executors** on the worker nodes run the tasks, each on one slice (**partition**) of the data.

On your laptop, all of these run inside one process, using your CPU cores as the "workers". That's why you can learn Spark without a cluster.

One more idea you'll meet constantly: Spark is **lazy**. Lines like `groupBy` and `agg` only build a plan. Nothing runs until you ask for a result with an **action** such as `show()`, `count()` or `write`. Lesson 18 covers this in depth.

## When to Use Spark

Spark shines when you need to:

1. **Process data that doesn't fit comfortably on one machine**, from tens of gigabytes up to petabytes
2. **Run heavy joins and aggregations** over large tables
3. **Build scheduled ETL pipelines** that read from many sources and write lakehouse tables
4. **Process streams** from Kafka or similar systems with Structured Streaming
5. **Work on a platform that already runs Spark**, such as Databricks or Microsoft Fabric

### When not to use it

The course's rule of thumb, used in every lesson: **if your data fits comfortably in your laptop's memory (a few gigabytes), start with a single-machine tool.** pandas, [Polars](https://pola.rs/) and [DuckDB](https://duckdb.org/) will usually be faster and simpler at that size, because Spark has start-up and coordination overhead. This is the course's own judgement, not a hard limit; Lesson 2 compares the options side by side.

## Installing Spark Locally

For now, all you need is Python 3.11+ and Java 17 or 21:

```bash
pip install pyspark
```

PySpark bundles a local Spark engine, so no cluster is needed for learning. Lesson 3 walks through the full setup, or a zero-install route with Google Colab.

## Common Mistakes

- **Trying to learn Spark before Python.** PySpark is a Python API on top of a JVM engine. If you're not comfortable with Python basics (lists, dicts, functions), learn those first.
- **Using Spark for small datasets.** Spark's start-up and coordination overhead can outweigh the actual work on small files. Match the tool to the size of the data.
- **Expecting each line to run immediately.** Transformations only build a plan; an action runs it. A mistake in a transformation may only surface when you call `show()` or `count()`.

## Key Takeaways
- Spark is a JVM-based engine for large-scale data processing, with Python, SQL, Scala, Java and R APIs.
- Its advantage over MapReduce came from keeping data in memory between steps and planning whole pipelines before running them.
- Spark 4 (this course uses 4.3) has ANSI SQL mode on by default and supports Spark Connect for remote clients.
- You don't need a cluster to learn: `pip install pyspark` gives you a local engine.
- If your data fits comfortably in a laptop's memory, pandas, Polars or DuckDB are often the better choice.

## Practice

These use the `df` you read from `sales_data.csv` above.

**1. How many rows are there for the product `Gizmo`?**

<details><summary>Show answer</summary>

```python
print(df.filter(F.col("product") == "Gizmo").count())
```

```
300
```

</details>

**2. Show the top 3 days by total revenue.**

<details><summary>Show answer</summary>

```python
(df.groupBy("date")
   .agg(F.round(F.sum("revenue"), 2).alias("day_revenue"))
   .orderBy(F.col("day_revenue").desc(), "date")
   .show(3))
```

```
+----------+-----------+
|      date|day_revenue|
+----------+-----------+
|2024-01-03|      379.9|
|2024-01-08|      379.9|
|2024-01-13|      379.9|
+----------+-----------+
only showing top 3 rows
```

The second sort key (`"date"`) breaks ties, so the result is the same every run.

</details>

**3. What is the total revenue across all products, rounded to 2 decimals?**

<details><summary>Show answer</summary>

```python
df.agg(F.round(F.sum("revenue"), 2).alias("total_revenue")).show()
```

```
+-------------+
|total_revenue|
+-------------+
|      89973.0|
+-------------+
```

</details>

## Next Lesson
In the next lesson, we'll compare Spark with pandas and other single-machine tools to help you decide when to use each.
