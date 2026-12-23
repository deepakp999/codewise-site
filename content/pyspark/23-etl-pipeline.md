---
title: "Building an ETL Pipeline from Scratch"
description: "Build a runnable, re-runnable PySpark ETL pipeline: sample CSV/JSON inputs, explicit schemas, validation, broadcast joins, and partitioned Parquet output with dynamic partition overwrite."
order: 23
module: "real-world-patterns"
module_title: "Real-World Patterns"
tags: ["pyspark", "etl", "data pipeline", "idempotent", "partition overwrite", "project", "intermediate"]
prev_slug: "repartition-vs-coalesce"
next_slug: "caching-and-persistence"
---

# Building an ETL Pipeline from Scratch

## What You'll Learn
- How to structure an ETL pipeline as small, testable functions
- How to read CSV and JSON with explicit schemas and validate what you read
- How to clean, join and enrich the data
- How to write partitioned output that is safe to **re-run** (idempotent)
- Why the default `overwrite` mode can delete data you meant to keep

## What Is ETL?

ETL stands for Extract, Transform, Load:

1. **Extract**: read raw data from source systems (files, databases, APIs)
2. **Transform**: clean, join, aggregate and reshape it
3. **Load**: write the result where analysts and dashboards can use it

## The Scenario

You're a data engineer at an online shop. Every morning a new folder of orders lands for the previous day, alongside a product catalogue (JSON) and a customer list (CSV). Your daily pipeline must produce an `order_details` table, partitioned by date, with customer and product information and revenue.

Two rules make it production-grade:

- **Re-runnable**: if a run fails halfway, or yesterday's file is corrected, you run it again for that date and get the same result, without touching other dates.
- **Fail fast**: if the input is empty or broken, stop with a clear error instead of writing an empty table.

## Step 0: Create the Sample Data

So you can run this lesson top to bottom, the first block writes small input files. In real life these arrive from other systems.

```python
import os
import glob
import shutil

shutil.rmtree("shop", ignore_errors=True)
os.makedirs("shop/raw/2026-01-15")
os.makedirs("shop/raw/2026-01-16")

with open("shop/raw/products.json", "w") as f:
    f.write('{"product_id": 1, "product_name": "Laptop", "category": "Electronics", "price": 999.99}\n')
    f.write('{"product_id": 2, "product_name": "Mouse", "category": "Electronics", "price": 25.50}\n')
    f.write('{"product_id": 3, "product_name": "Desk Chair", "category": "Furniture", "price": 149.00}\n')
    f.write('{"product_id": 4, "product_name": "Notebook", "category": "Stationery", "price": 3.25}\n')

with open("shop/raw/customers.csv", "w") as f:
    f.write("customer_id,name,email,country\n")
    f.write("101,  Priya Nair ,Priya.Nair@Example.com,india\n")
    f.write("102,Tom Becker,tom.becker@example.com, Germany\n")
    f.write("103,Ana Lima,ANA.LIMA@example.com,brazil\n")

with open("shop/raw/2026-01-15/orders.csv", "w") as f:
    f.write("order_id,customer_id,product_id,quantity,order_date\n")
    f.write("1,101,1,1,2026-01-15\n")
    f.write("2,102,2,3,2026-01-15\n")
    f.write("3,101,4,10,2026-01-15\n")
    f.write("4,,3,1,2026-01-15\n")       # missing customer
    f.write("5,103,2,0,2026-01-15\n")    # zero quantity

with open("shop/raw/2026-01-16/orders.csv", "w") as f:
    f.write("order_id,customer_id,product_id,quantity,order_date\n")
    f.write("6,103,3,2,2026-01-16\n")
    f.write("7,102,1,1,2026-01-16\n")
    f.write("8,101,2,2,2026-01-16\n")

print(sorted(glob.glob("shop/raw/**/*.*", recursive=True)))
```

### Expected Output
```
['shop/raw/2026-01-15/orders.csv', 'shop/raw/2026-01-16/orders.csv', 'shop/raw/customers.csv', 'shop/raw/products.json']
```

## Step 1: Extract

Explicit schemas for every source (Lesson 7): no inference pass, and a type mismatch shows up as a null you can count instead of a silently wrong column. The products JSON gets one too.

```python
from pyspark.sql import SparkSession
from pyspark.sql.functions import (
    col, trim, lower, upper, initcap, to_date, round as spark_round,
    sum as spark_sum, count, broadcast,
)
from pyspark.sql.types import StructType, StructField, StringType, IntegerType, DoubleType

spark = SparkSession.builder.appName("ShopETL").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

ORDERS_SCHEMA = StructType([
    StructField("order_id", IntegerType()),
    StructField("customer_id", IntegerType()),
    StructField("product_id", IntegerType()),
    StructField("quantity", IntegerType()),
    StructField("order_date", StringType()),
])
PRODUCTS_SCHEMA = StructType([
    StructField("product_id", IntegerType()),
    StructField("product_name", StringType()),
    StructField("category", StringType()),
    StructField("price", DoubleType()),
])
CUSTOMERS_SCHEMA = StructType([
    StructField("customer_id", IntegerType()),
    StructField("name", StringType()),
    StructField("email", StringType()),
    StructField("country", StringType()),
])

def extract(spark, raw_dir, run_date):
    orders = spark.read.csv(f"{raw_dir}/{run_date}/orders.csv", header=True, schema=ORDERS_SCHEMA)
    products = spark.read.json(f"{raw_dir}/products.json", schema=PRODUCTS_SCHEMA)
    customers = spark.read.csv(f"{raw_dir}/customers.csv", header=True, schema=CUSTOMERS_SCHEMA)
    return orders, products, customers

orders, products, customers = extract(spark, "shop/raw", "2026-01-15")
orders.show()
```

### Expected Output
```
+--------+-----------+----------+--------+----------+
|order_id|customer_id|product_id|quantity|order_date|
+--------+-----------+----------+--------+----------+
|       1|        101|         1|       1|2026-01-15|
|       2|        102|         2|       3|2026-01-15|
|       3|        101|         4|      10|2026-01-15|
|       4|       NULL|         3|       1|2026-01-15|
|       5|        103|         2|       0|2026-01-15|
+--------+-----------+----------+--------+----------+
```

## Step 2: Validate

Check the input before doing any work, and stop with a useful message if it's wrong:

```python
def validate(orders, run_date):
    total = orders.count()
    if total == 0:
        raise ValueError(f"No orders found for {run_date}")
    wrong_date = orders.filter(col("order_date") != run_date).count()
    if wrong_date:
        raise ValueError(f"{wrong_date} orders in the {run_date} file have another date")
    return total

print("Orders read:", validate(orders, "2026-01-15"))
```

### Expected Output
```
Orders read: 5
```

## Step 3: Transform

### 3a. Clean

```python
def clean(orders, customers):
    orders_clean = orders \
        .filter(col("order_id").isNotNull() & col("customer_id").isNotNull()) \
        .filter(col("quantity") > 0) \
        .withColumn("order_date", to_date(col("order_date"), "yyyy-MM-dd"))
    customers_clean = customers \
        .withColumn("name", trim(col("name"))) \
        .withColumn("email", lower(trim(col("email")))) \
        .withColumn("country", initcap(trim(col("country"))))
    return orders_clean, customers_clean

orders_clean, customers_clean = clean(orders, customers)
print("Orders kept:", orders_clean.count())
customers_clean.show(truncate=False)
```

### Expected Output
```
Orders kept: 3
+-----------+----------+----------------------+-------+
|customer_id|name      |email                 |country|
+-----------+----------+----------------------+-------+
|101        |Priya Nair|priya.nair@example.com|India  |
|102        |Tom Becker|tom.becker@example.com|Germany|
|103        |Ana Lima  |ana.lima@example.com  |Brazil |
+-----------+----------+----------------------+-------+
```

Orders 4 (no customer) and 5 (zero quantity) were dropped. In production you'd also write the rejected rows somewhere ("quarantine") so someone can fix the source; here we just count them.

### 3b. Enrich

Products and customers are small lookup tables, so we broadcast them (Lesson 25) and the orders are never shuffled:

```python
def enrich(orders_clean, products, customers_clean):
    return orders_clean \
        .join(broadcast(products), on="product_id", how="left") \
        .join(broadcast(customers_clean.select("customer_id", "name", "country")), on="customer_id", how="left") \
        .withColumn("revenue", spark_round(col("price") * col("quantity"), 2)) \
        .select("order_id", "order_date", "customer_id", "name", "country",
                "product_id", "product_name", "category", "quantity", "price", "revenue")

order_details = enrich(orders_clean, products, customers_clean)
order_details.orderBy("order_id").show()
```

### Expected Output
```
+--------+----------+-----------+----------+-------+----------+------------+-----------+--------+------+-------+
|order_id|order_date|customer_id|      name|country|product_id|product_name|   category|quantity| price|revenue|
+--------+----------+-----------+----------+-------+----------+------------+-----------+--------+------+-------+
|       1|2026-01-15|        101|Priya Nair|  India|         1|      Laptop|Electronics|       1|999.99| 999.99|
|       2|2026-01-15|        102|Tom Becker|Germany|         2|       Mouse|Electronics|       3|  25.5|   76.5|
|       3|2026-01-15|        101|Priya Nair|  India|         4|    Notebook| Stationery|      10|  3.25|   32.5|
+--------+----------+-----------+----------+-------+----------+------------+-----------+--------+------+-------+
```

## Step 4: Load, Safely

We write Parquet partitioned by `order_date`, so each day is its own folder (`order_date=2026-01-15/`). The important choice is **which data `overwrite` replaces**.

By default (`spark.sql.sources.partitionOverwriteMode=static`), `mode("overwrite")` on a partitioned write **deletes the whole output folder**, every date, before writing. A daily job that overwrites would keep only the latest day. With **dynamic** mode, Spark replaces only the partitions present in the data being written and leaves the others alone. You can set it for one write with the `partitionOverwriteMode` option ([SQL configuration reference](https://spark.apache.org/docs/latest/generated-runtime-sql-config-table.html)):

```python
print("Session default:", spark.conf.get("spark.sql.sources.partitionOverwriteMode"))

def load(order_details, out_dir):
    order_details.write \
        .mode("overwrite") \
        .option("partitionOverwriteMode", "dynamic") \
        .partitionBy("order_date") \
        .parquet(f"{out_dir}/order_details")

def run_etl(spark, run_date, raw_dir="shop/raw", out_dir="shop/curated"):
    orders, products, customers = extract(spark, raw_dir, run_date)
    validate(orders, run_date)
    orders_clean, customers_clean = clean(orders, customers)
    order_details = enrich(orders_clean, products, customers_clean)
    load(order_details, out_dir)
    return order_details.count()

def show_table(out_dir="shop/curated"):
    spark.read.parquet(f"{out_dir}/order_details") \
        .groupBy("order_date").agg(count("*").alias("orders"), spark_sum("revenue").alias("revenue")) \
        .orderBy("order_date").show()

print("Day 1 rows written:", run_etl(spark, "2026-01-15"))
print("Day 2 rows written:", run_etl(spark, "2026-01-16"))
show_table()
```

### Expected Output
```
Session default: STATIC
Day 1 rows written: 3
Day 2 rows written: 3
+----------+------+-------+
|order_date|orders|revenue|
+----------+------+-------+
|2026-01-15|     3|1108.99|
|2026-01-16|     3|1348.99|
+----------+------+-------+
```

Both days are there. Now the real test of a re-runnable pipeline: run day 2 again.

```python
run_etl(spark, "2026-01-16")
show_table()
```

### Expected Output
```
+----------+------+-------+
|order_date|orders|revenue|
+----------+------+-------+
|2026-01-15|     3|1108.99|
|2026-01-16|     3|1348.99|
+----------+------+-------+
```

Same result, no duplicates, day 1 untouched. That's **idempotent**: running it once or five times gives the same table.

### What static overwrite would have done

Here is the same pipeline writing to a second folder with the default static mode:

```python
def load_static(order_details, out_dir):
    order_details.write.mode("overwrite").partitionBy("order_date").parquet(f"{out_dir}/order_details")

for day in ["2026-01-15", "2026-01-16"]:
    o, p, c = extract(spark, "shop/raw", day)
    oc, cc = clean(o, c)
    load_static(enrich(oc, p, cc), "shop/curated_static")

show_table("shop/curated_static")
```

### Expected Output
```
+----------+------+-------+
|order_date|orders|revenue|
+----------+------+-------+
|2026-01-16|     3|1348.99|
+----------+------+-------+
```

Day 1 is gone: the second run's `overwrite` deleted it. (And `mode("append")` isn't the fix: re-running a day would then duplicate its rows.)

You can also make dynamic mode the default for the whole session with `spark.conf.set("spark.sql.sources.partitionOverwriteMode", "dynamic")`. The per-write option is clearer, because whoever reads the code sees it.

### Lakehouse tables do this better

Plain Parquet folders have a gap: if a job dies mid-write, readers can see a half-written partition. Table formats such as **Delta Lake** and **Apache Iceberg** add atomic commits, so a write is all-or-nothing, plus `MERGE` and targeted replaces (Delta's `replaceWhere`, for example `order_date = '2026-01-16'`). Lakehouse platforms such as Databricks and Microsoft Fabric store tables as Delta by default, and the same idea applies there: replace exactly the slice you're reprocessing. Lesson 30 points to where to learn them.

## Common Mistakes

- **Static `overwrite` on a partitioned table.** It replaces every partition, not just today's. Use dynamic partition overwrite, or a table format's targeted replace.
- **`append` for daily loads.** Re-running a day duplicates it. Overwrite the day's partition instead.
- **Not validating input.** An empty or misdated file should stop the job, not produce an empty table.
- **Inferring schemas in production.** It costs an extra pass and can change types when the data changes. Declare schemas for every source, JSON included.
- **Shuffling big tables to join small lookups.** Broadcast lookup tables that fit in memory.

## Practice

**1.** Add a `daily_summary` step: per `order_date`, count orders and sum revenue from `order_details` for day 1, ordered by date.

<details><summary>Show answer</summary>

```python
daily_summary = order_details.groupBy("order_date").agg(
    count("order_id").alias("total_orders"),
    spark_sum("revenue").alias("total_revenue"),
)
daily_summary.orderBy("order_date").show()
```

```
+----------+------------+-------------+
|order_date|total_orders|total_revenue|
+----------+------------+-------------+
|2026-01-15|           3|      1108.99|
+----------+------------+-------------+
```

</details>

**2.** The day-1 file is corrected: order 3 was really 5 notebooks, not 10. Rewrite the file, re-run day 1, and show that only day 1 changed.

<details><summary>Show answer</summary>

```python
with open("shop/raw/2026-01-15/orders.csv", "w") as f:
    f.write("order_id,customer_id,product_id,quantity,order_date\n")
    f.write("1,101,1,1,2026-01-15\n")
    f.write("2,102,2,3,2026-01-15\n")
    f.write("3,101,4,5,2026-01-15\n")
    f.write("4,,3,1,2026-01-15\n")
    f.write("5,103,2,0,2026-01-15\n")

run_etl(spark, "2026-01-15")
show_table()
```

```
+----------+------+-------+
|order_date|orders|revenue|
+----------+------+-------+
|2026-01-15|     3|1092.74|
|2026-01-16|     3|1348.99|
+----------+------+-------+
```

Day 1 revenue dropped by 16.25 (5 × 3.25); day 2 is unchanged.

</details>

**3.** What happens if the pipeline runs for a date with no folder, `2026-01-17`? Catch the error and print a one-line message.

<details><summary>Show answer</summary>

```python
try:
    run_etl(spark, "2026-01-17")
except Exception as e:
    print("Run failed:", type(e).__name__, e.getCondition())
```

```
Run failed: AnalysisException PATH_NOT_FOUND
```

Spark raises an `AnalysisException` (`PATH_NOT_FOUND`) at read time, before anything is written, so the curated table is untouched. In a scheduler you'd let it fail and alert, rather than catching it.

</details>

## Key Takeaways

- Structure a pipeline as extract → validate → clean → enrich → load functions, so each step can be tested alone.
- Declare schemas for every source and validate counts before transforming.
- Broadcast small lookup tables in joins.
- Make daily loads idempotent: overwrite only the partitions you're reprocessing (`partitionOverwriteMode=dynamic`), or use a Delta/Iceberg targeted replace.
- Static `overwrite` on a partitioned output replaces the entire table.

## Next Lesson

Our pipeline uses `order_details` once. Real pipelines often feed one expensive DataFrame into several outputs. In **Lesson 24: Caching and Persistence**, we'll learn how to compute it once and reuse it.
