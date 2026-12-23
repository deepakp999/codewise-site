---
title: "Creating DataFrames from Lists, Dicts, and Files"
description: "Learn the main ways to create a PySpark DataFrame: from Python lists, Row objects, dictionaries, pandas, CSV, JSON and Parquet files."
order: 6
module: "dataframes-deep-dive"
module_title: "DataFrames Deep Dive"
tags: ["pyspark", "dataframe", "beginner", "create dataframe"]
prev_slug: "understanding-spark-ui"
next_slug: "schemas-and-data-types"
---

# Creating DataFrames from Lists, Dicts, and Files

## What You'll Learn
- Several ways to create a PySpark DataFrame from Python data
- How to read CSV, JSON and Parquet files
- When to use each approach
- What `inferSchema` actually costs, and what it guesses

## Why This Matters

In Lesson 4 we created a DataFrame from a list of tuples. That's fine for learning and testing, but in real data engineering your data arrives in files: CSV exports from databases, JSON from APIs, Parquet in data lakes. Knowing how to get data into Spark is the foundation for everything else.

## Setup: Sample Files

So this lesson runs top to bottom on your machine, the first block writes the small files we'll read later. The employees are the same people you'll meet in Lessons 7 and 8.

```python
import json
import os

employees_csv = """name,department,salary,start_date,is_active
Alice,Engineering,120000,2020-01-15,true
Bob,Marketing,95000,2019-06-01,true
Charlie,Engineering,130000,2021-03-20,false
Diana,Sales,88000,2022-11-10,true
Eve,Marketing,92000,2020-08-05,true
Frank,Engineering,145000,2018-04-12,true
Grace,Sales,97000,2021-07-22,false
"""
with open("employees.csv", "w") as f:
    f.write(employees_csv)

# JSON Lines: one JSON object per line
orders = [
    {"order_id": 1001, "customer_id": 101, "amount": 59.99, "order_date": "2024-01-15"},
    {"order_id": 1002, "customer_id": 102, "amount": 129.50, "order_date": "2024-01-16"},
    {"order_id": 1003, "customer_id": 101, "amount": 24.99, "order_date": "2024-01-17"},
    {"order_id": 1004, "customer_id": 103, "amount": 310.00, "order_date": "2024-01-18"},
]
with open("orders.json", "w") as f:
    for order in orders:
        f.write(json.dumps(order) + "\n")

# A single JSON array (the format many APIs return)
with open("orders_array.json", "w") as f:
    json.dump(orders, f, indent=2)

print(sorted(n for n in os.listdir(".") if n.startswith(("employees", "orders"))))
```

### Expected Output
```
['employees.csv', 'orders.json', 'orders_array.json']
```

## Way 1: From a List of Tuples (Quick Testing)

```python
from pyspark.sql import SparkSession

spark = SparkSession.builder.appName("CreateDF").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

# List of tuples: each tuple is a row
data = [
    ("Alice", "Engineering", 120000),
    ("Bob", "Marketing", 95000),
    ("Charlie", "Engineering", 130000),
]

# Column names as the second argument
df = spark.createDataFrame(data, ["name", "department", "salary"])
df.show()
df.printSchema()
```

### Expected Output
```
+-------+-----------+------+
|   name| department|salary|
+-------+-----------+------+
|  Alice|Engineering|120000|
|    Bob|  Marketing| 95000|
|Charlie|Engineering|130000|
+-------+-----------+------+

root
 |-- name: string (nullable = true)
 |-- department: string (nullable = true)
 |-- salary: long (nullable = true)
```

Spark looked at the Python values to pick the types. Python `int` becomes `long` (64-bit) because Python integers can be any size.

**Use this when:** you need sample data for testing, prototyping or unit tests.

## Way 2: From a List of Row Objects

PySpark's `Row` class lets each row carry its field names:

```python
from pyspark.sql import Row

data = [
    Row(name="Alice", age=30, city="Mumbai"),
    Row(name="Bob", age=25, city="Delhi"),
    Row(name="Charlie", age=35, city="Bangalore"),
]

df = spark.createDataFrame(data)
df.show()
```

### Expected Output
```
+-------+---+---------+
|   name|age|     city|
+-------+---+---------+
|  Alice| 30|   Mumbai|
|    Bob| 25|    Delhi|
|Charlie| 35|Bangalore|
+-------+---+---------+
```

**Use this when:** you want self-documenting test data where every row shows its field names.

## Way 3: From a List of Dictionaries

Data from an API often arrives as a list of dicts:

```python
people = [
    {"name": "Alice", "age": 30, "city": "Mumbai"},
    {"name": "Bob", "age": 25, "city": "Delhi"},
]

df = spark.createDataFrame(people)
df.show()
```

### Expected Output
```
+---+------+-----+
|age|  city| name|
+---+------+-----+
| 30|Mumbai|Alice|
| 25| Delhi|  Bob|
+---+------+-----+
```

Notice the column order: Spark sorted the dictionary keys alphabetically (`age, city, name`). If the order matters, follow with `.select("name", "age", "city")`, or pass an explicit schema (next lesson).

## Way 4: From a pandas DataFrame

If you're coming from pandas, convert directly. Spark uses Apache Arrow for this by default, so it's fast:

```python
import pandas as pd

pdf = pd.DataFrame({
    "product": ["Laptop", "Phone", "Tablet"],
    "price": [999.99, 699.99, 449.99],
    "stock": [50, 200, 100],
})

df = spark.createDataFrame(pdf)
df.show()
df.printSchema()
```

### Expected Output
```
+-------+------+-----+
|product| price|stock|
+-------+------+-----+
| Laptop|999.99|   50|
|  Phone|699.99|  200|
| Tablet|449.99|  100|
+-------+------+-----+

root
 |-- product: string (nullable = true)
 |-- price: double (nullable = true)
 |-- stock: long (nullable = true)
```

**Use this when:** you prototyped in pandas and want to scale up, or you need to hand small results back and forth (`df.toPandas()` goes the other way).

## Way 5: From a CSV File

This is the most common real-world case:

```python
df = spark.read.csv("employees.csv", header=True, inferSchema=True)
df.show(5)
df.printSchema()
```

### Expected Output
```
+-------+-----------+------+----------+---------+
|   name| department|salary|start_date|is_active|
+-------+-----------+------+----------+---------+
|  Alice|Engineering|120000|2020-01-15|     true|
|    Bob|  Marketing| 95000|2019-06-01|     true|
|Charlie|Engineering|130000|2021-03-20|    false|
|  Diana|      Sales| 88000|2022-11-10|     true|
|    Eve|  Marketing| 92000|2020-08-05|     true|
+-------+-----------+------+----------+---------+
only showing top 5 rows
root
 |-- name: string (nullable = true)
 |-- department: string (nullable = true)
 |-- salary: integer (nullable = true)
 |-- start_date: date (nullable = true)
 |-- is_active: boolean (nullable = true)
```

The two options:

- `header=True`: the first line holds column names, not data
- `inferSchema=True`: Spark scans the data to guess each column's type (here it found `int`, `date` and `boolean`). Without it, every CSV column is a string.

You can write the same read in the longer `format(...).option(...)` style, which you'll see a lot in production code:

```python
df = spark.read \
    .format("csv") \
    .option("header", "true") \
    .option("inferSchema", "true") \
    .option("sep", ",") \
    .load("employees.csv")
print(df.count())
```

### Expected Output
```
7
```

## Way 6: From JSON Files

JSON is common for API data. By default Spark expects **JSON Lines**: one complete JSON object per line.

```python
orders_df = spark.read.json("orders.json")
orders_df.show()
orders_df.printSchema()
```

### Expected Output
```
+------+-----------+----------+--------+
|amount|customer_id|order_date|order_id|
+------+-----------+----------+--------+
| 59.99|        101|2024-01-15|    1001|
| 129.5|        102|2024-01-16|    1002|
| 24.99|        101|2024-01-17|    1003|
| 310.0|        103|2024-01-18|    1004|
+------+-----------+----------+--------+

root
 |-- amount: double (nullable = true)
 |-- customer_id: long (nullable = true)
 |-- order_date: string (nullable = true)
 |-- order_id: long (nullable = true)
```

Two things to notice:

- Columns come back in **alphabetical order**, because JSON objects have no fixed field order.
- `order_date` is a **string**. JSON has no date type, so Spark leaves dates as text unless you give it a schema or convert them.

If your file is a single JSON array (`[{...}, {...}]`) spread over many lines, turn on `multiLine`:

```python
array_df = spark.read.option("multiLine", "true").json("orders_array.json")
print(array_df.count())
```

### Expected Output
```
4
```

## Way 7: From Parquet Files

Parquet is the file format most data platforms use underneath. It's columnar, compressed and stores its own schema. (Lakehouse tables such as Delta Lake and Apache Iceberg store their data as Parquet files too.) Let's write the employees out as Parquet, then read them back:

```python
employees = spark.read.csv("employees.csv", header=True, inferSchema=True)
employees.write.mode("overwrite").parquet("data/employees.parquet")

# Read Parquet: no header or inferSchema options needed
pq = spark.read.parquet("data/employees.parquet")
pq.printSchema()
print(pq.count())
```

### Expected Output
```
root
 |-- name: string (nullable = true)
 |-- department: string (nullable = true)
 |-- salary: integer (nullable = true)
 |-- start_date: date (nullable = true)
 |-- is_active: boolean (nullable = true)

7
```

There's no `header` or `inferSchema`: the types came back exactly as they were written, because Parquet files carry their schema. That's one reason data engineers prefer Parquet (or a table format built on it) over CSV. Lesson 12 covers file formats in depth.

## inferSchema: Convenient but Costly

When you set `inferSchema=True` on a CSV, Spark has to read the data **one extra time** just to work out the types, then read it again to load it ([CSV data source docs](https://spark.apache.org/docs/latest/sql-data-sources-csv.html)). On a small file you won't notice. On a 100 GB CSV, that's an extra 100 GB of reading.

It can also guess wrong for your purposes: a column of zip codes like `07001` becomes an integer and loses its leading zero. In production, give Spark an explicit schema instead. That's the next lesson.

## Common Mistakes

- **Forgetting `header=True` when reading CSV.** Spark then treats the header line as data and names the columns `_c0`, `_c1`, `_c2`.
- **Relying on `inferSchema=True` for large production files.** It adds a full extra pass over the data, and the guesses can change if the data changes. Define the schema explicitly (Lesson 7).
- **Assuming JSON means a JSON array.** Spark expects JSON Lines by default. A pretty-printed array needs `multiLine=true`, otherwise you get a `_corrupt_record` column instead of your data.
- **Expecting dict or JSON columns in your original order.** Both come back sorted alphabetically; `select` the order you want.

## Key Takeaways

- Use tuples, `Row`s or dicts for quick test data; convert from pandas when you prototyped there.
- `spark.read.csv(path, header=True)` reads CSV; add `inferSchema=True` for typed columns, at the cost of an extra pass.
- `spark.read.json` expects one object per line; use `multiLine` for JSON arrays. JSON dates arrive as strings.
- Parquet stores its own schema, so it needs no reading options.

## Practice

These use the files created at the top of the lesson.

**1. Read `employees.csv` without `inferSchema` and print the schema. What type is `salary`?**

<details><summary>Show answer</summary>

```python
raw = spark.read.csv("employees.csv", header=True)
raw.printSchema()
```

```
root
 |-- name: string (nullable = true)
 |-- department: string (nullable = true)
 |-- salary: string (nullable = true)
 |-- start_date: string (nullable = true)
 |-- is_active: string (nullable = true)
```

Every column is a `string`, including `salary`, because Spark doesn't guess types unless you ask it to.

</details>

**2. Read `orders.json` and show only `order_id` and `amount`, in that order.**

<details><summary>Show answer</summary>

```python
spark.read.json("orders.json").select("order_id", "amount").show()
```

```
+--------+------+
|order_id|amount|
+--------+------+
|    1001| 59.99|
|    1002| 129.5|
|    1003| 24.99|
|    1004| 310.0|
+--------+------+
```

</details>

**3. Build a DataFrame from a list of two dicts describing products (`product`, `price`), then convert it to pandas.**

<details><summary>Show answer</summary>

```python
items = [{"product": "Laptop", "price": 999.99}, {"product": "Phone", "price": 699.99}]
items_df = spark.createDataFrame(items).select("product", "price")
print(items_df.toPandas())
```

```
  product   price
0  Laptop  999.99
1   Phone  699.99
```

</details>

## Next Lesson

We said `inferSchema` is costly and that explicit schemas are better. In **Lesson 7: Schemas and Data Types**, we'll define schemas, look at the data types PySpark supports, and see what happens when data doesn't match.
