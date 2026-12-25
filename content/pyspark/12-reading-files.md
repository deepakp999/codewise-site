---
title: "Reading CSV, JSON, and Parquet Files in PySpark"
description: "Master file I/O in PySpark: read CSV, JSON, and Parquet files with schemas, delimiters, malformed-row modes and partitioned folders, write them back out, and see where Delta Lake and Iceberg fit."
order: 12
module: "dataframes-deep-dive"
module_title: "DataFrames Deep Dive"
tags: ["pyspark", "read csv", "read json", "parquet", "delta lake", "file formats", "beginner"]
prev_slug: "handling-nulls"
next_slug: "sql-queries-on-dataframes"
---

# Reading CSV, JSON, and Parquet Files

## What You'll Learn
- How to read CSV files with the options that matter (header, schema, delimiter, nulls, malformed rows)
- How to read JSON Lines, multi-line JSON, and nested JSON
- Why Parquet is the preferred file format for data engineers
- How to write data back out, including partitioned folders
- Where table formats such as Delta Lake and Apache Iceberg come in

## The Three Formats You'll Use

In data engineering, you'll meet three file formats constantly:

- **CSV**: human-readable and universal, but untyped, uncompressed and error-prone at scale
- **JSON**: flexible and nested, common from APIs, but verbose and slow to parse
- **Parquet**: binary, columnar, compressed and typed. The standard storage format for analytics

Think of it this way: CSV is a letter, JSON is an email, and Parquet is a database export. You use all three, but for serious work you want Parquet, usually wrapped in a table format (more on that at the end).

## Step 0: Create the Sample Files

So you can run this lesson top to bottom, the first block writes small sample files into a `data/` folder next to where you run it. It uses plain Python, nothing Spark-specific.

```python
from pathlib import Path

base = Path("data")
(base / "sales_csv").mkdir(parents=True, exist_ok=True)

# Employees, with "NA" for a missing salary
(base / "employees.csv").write_text(
    "name,department,salary,start_date\n"
    "Alice,Engineering,120000,2020-01-15\n"
    "Bob,Marketing,95000,2019-06-01\n"
    "Charlie,Engineering,130000,2021-03-20\n"
    "Diana,Sales,88000,2022-11-10\n"
    "Eve,Marketing,NA,2020-08-05\n"
)

# One CSV per month of sales
months = {
    "2023-12": [(1001, 59.99, "2023-12-28"), (1002, 129.50, "2023-12-30")],
    "2024-01": [(1003, 999.99, "2024-01-15"), (1004, 449.99, "2024-01-17")],
    "2024-02": [(1005, 79.99, "2024-02-05")],
}
for month, rows in months.items():
    lines = ["order_id,amount,order_date"] + [f"{o},{a},{d}" for o, a, d in rows]
    (base / "sales_csv" / f"{month}.csv").write_text("\n".join(lines) + "\n")

# A CSV with problems: a word instead of a number, and an extra field
(base / "scores_bad.csv").write_text(
    "student,score\n"
    "Asha,92\n"
    "Bob,eighty\n"
    "Chitra,85,extra\n"
    "Dev,78\n"
)

# JSON Lines: one object per line
(base / "orders.jsonl").write_text(
    '{"order_id": 1001, "amount": 59.99, "date": "2024-01-15"}\n'
    '{"order_id": 1002, "amount": 129.50, "date": "2024-01-16"}\n'
)

# Standard JSON: one array spread over several lines
(base / "orders.json").write_text(
    '[\n'
    '  {"order_id": 1001, "amount": 59.99},\n'
    '  {"order_id": 1002, "amount": 129.50}\n'
    ']\n'
)

# Nested JSON Lines
(base / "users_nested.jsonl").write_text(
    '{"user": {"name": "Alice", "address": {"city": "Mumbai"}}, "orders": [1, 2, 3]}\n'
    '{"user": {"name": "Bob", "address": {"city": "Delhi"}}, "orders": [4]}\n'
)

print(sorted(str(p) for p in base.rglob("*") if p.is_file()))
```

### Expected Output
```
['data/employees.csv', 'data/orders.json', 'data/orders.jsonl', 'data/sales_csv/2023-12.csv', 'data/sales_csv/2024-01.csv', 'data/sales_csv/2024-02.csv', 'data/scores_bad.csv', 'data/users_nested.jsonl']
```

## Reading CSV Files

### Basic read

```python
from pyspark.sql import SparkSession
from pyspark.sql.functions import col

spark = SparkSession.builder.appName("FileIO").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

df = spark.read.csv("data/employees.csv", header=True, inferSchema=True)
df.show()
df.printSchema()
```

### Expected Output
```
+-------+-----------+------+----------+
|   name| department|salary|start_date|
+-------+-----------+------+----------+
|  Alice|Engineering|120000|2020-01-15|
|    Bob|  Marketing| 95000|2019-06-01|
|Charlie|Engineering|130000|2021-03-20|
|  Diana|      Sales| 88000|2022-11-10|
|    Eve|  Marketing|    NA|2020-08-05|
+-------+-----------+------+----------+

root
 |-- name: string (nullable = true)
 |-- department: string (nullable = true)
 |-- salary: string (nullable = true)
 |-- start_date: date (nullable = true)
```

Two things went wrong quietly. Eve's salary is the text `NA`, so Spark inferred the whole `salary` column as a **string**. And `start_date` came back as a `date` only because the values happened to look like dates.

### Give Spark a schema and tell it what "null" looks like

```python
df = spark.read.csv(
    "data/employees.csv",
    header=True,
    schema="name STRING, department STRING, salary INT, start_date DATE",
    nullValue="NA",
)
df.show()
df.printSchema()
```

### Expected Output
```
+-------+-----------+------+----------+
|   name| department|salary|start_date|
+-------+-----------+------+----------+
|  Alice|Engineering|120000|2020-01-15|
|    Bob|  Marketing| 95000|2019-06-01|
|Charlie|Engineering|130000|2021-03-20|
|  Diana|      Sales| 88000|2022-11-10|
|    Eve|  Marketing|  NULL|2020-08-05|
+-------+-----------+------+----------+

root
 |-- name: string (nullable = true)
 |-- department: string (nullable = true)
 |-- salary: integer (nullable = true)
 |-- start_date: date (nullable = true)
```

Now `salary` is a number and Eve's value is a real `NULL`. An explicit schema also saves work: the [CSV data source docs](https://spark.apache.org/docs/latest/sql-data-sources-csv.html) note that `inferSchema` needs one extra pass over the data. On a few rows you won't notice; on billions you will. (Lesson 7 covers schemas in depth.)

### The CSV options you'll use most

```python
df = spark.read \
    .option("header", "true") \
    .option("sep", ",") \
    .option("quote", '"') \
    .option("escape", "\\") \
    .option("nullValue", "NA") \
    .option("dateFormat", "yyyy-MM-dd") \
    .option("encoding", "UTF-8") \
    .option("mode", "PERMISSIVE") \
    .schema("name STRING, department STRING, salary INT, start_date DATE") \
    .csv("data/employees.csv")
print(df.count())
```

### Expected Output
```
5
```

- `sep`: the delimiter. Use `"\t"` for tab-separated files (`spark.read.csv("export.tsv", sep="\t", header=True)`), `"|"` for pipe-separated.
- `nullValue`: the text that means null. Many files use `NA`, `NULL`, `None` or an empty string.
- `dateFormat`: how dates are written in the file.
- `mode`: what to do with malformed rows (next section).

### Malformed rows: PERMISSIVE, DROPMALFORMED, FAILFAST

`data/scores_bad.csv` has `eighty` where a number should be, and an extra field on Chitra's row. Here is what each mode does with it:

```python
schema = "student STRING, score INT, _corrupt_record STRING"

print("PERMISSIVE (default):")
spark.read.csv("data/scores_bad.csv", header=True, schema=schema, mode="PERMISSIVE").show()

print("DROPMALFORMED:")
spark.read.csv("data/scores_bad.csv", header=True, schema="student STRING, score INT",
               mode="DROPMALFORMED").show()

print("FAILFAST:")
try:
    spark.read.csv("data/scores_bad.csv", header=True, schema="student STRING, score INT",
                   mode="FAILFAST").show()
except Exception as e:
    import re
    print("Read failed:", re.search(r"\[([A-Z_.]+)\]", str(e)).group(1))
```

### Expected Output
```
PERMISSIVE (default):
+-------+-----+---------------+
|student|score|_corrupt_record|
+-------+-----+---------------+
|   Asha|   92|           NULL|
|    Bob| NULL|     Bob,eighty|
| Chitra|   85|Chitra,85,extra|
|    Dev|   78|           NULL|
+-------+-----+---------------+

DROPMALFORMED:
+-------+-----+
|student|score|
+-------+-----+
|   Asha|   92|
|    Dev|   78|
+-------+-----+

FAILFAST:
Read failed: FAILED_READ_FILE.NO_HINT
```

- **PERMISSIVE** keeps every row and sets the fields it can't parse to `NULL`. The raw line goes into a corrupt-record column **only if your schema has one**: here we added `_corrupt_record STRING` (rename it with the `columnNameOfCorruptRecord` option). Without that column you just get nulls, with no clue which rows were bad.
- **DROPMALFORMED** silently drops the bad rows.
- **FAILFAST** raises an error at the first bad row (the `FAILED_READ_FILE` error wraps the parse failure). Good for pipelines where bad input should stop everything.

### Reading multiple CSV files at once

```python
sales_schema = "order_id INT, amount DOUBLE, order_date DATE"

# Read every CSV in a folder
df_all = spark.read.csv("data/sales_csv/", header=True, schema=sales_schema)
print(df_all.count())

# Read only the 2024 files with a glob pattern
df_2024 = spark.read.csv("data/sales_csv/2024-*.csv", header=True, schema=sales_schema)
df_2024.orderBy("order_id").show()
```

### Expected Output
```
5
+--------+------+----------+
|order_id|amount|order_date|
+--------+------+----------+
|    1003|999.99|2024-01-15|
|    1004|449.99|2024-01-17|
|    1005| 79.99|2024-02-05|
+--------+------+----------+
```

Spark combines all matching files into one DataFrame (the row order across files isn't guaranteed, hence the `orderBy`). One catch with CSV: columns are matched to the schema **by position**, not by header name. By default the `enforceSchema` option applies your schema and ignores the header names, so a file whose columns come in a different order is read with the values in the wrong columns, without an error. The CSV docs recommend setting `enforceSchema` to `false` so Spark checks the headers against the schema. For Parquet, which stores column names in each file, files whose schemas differ can be combined with the `mergeSchema` option (see the [Parquet docs](https://spark.apache.org/docs/latest/sql-data-sources-parquet.html)).

## Reading JSON Files

### JSON Lines (one object per line): the default

```python
df_jl = spark.read.json("data/orders.jsonl")
df_jl.show()
df_jl.printSchema()
```

### Expected Output
```
+------+----------+--------+
|amount|      date|order_id|
+------+----------+--------+
| 59.99|2024-01-15|    1001|
| 129.5|2024-01-16|    1002|
+------+----------+--------+

root
 |-- amount: double (nullable = true)
 |-- date: string (nullable = true)
 |-- order_id: long (nullable = true)
```

JSON fields come back in alphabetical order, and Spark infers the types from the values.

### Standard JSON (an array of objects)

```python
df_arr = spark.read.option("multiLine", "true").json("data/orders.json")
df_arr.show()
```

### Expected Output
```
+------+--------+
|amount|order_id|
+------+--------+
| 59.99|    1001|
| 129.5|    1002|
+------+--------+
```

Without `multiLine`, Spark expects one complete object per line. Each line of this file is only a fragment, so you'd get a DataFrame with nothing but a `_corrupt_record` column.

### Nested JSON

JSON often has nested structures that CSV can't represent:

```python
df_nested = spark.read.json("data/users_nested.jsonl")
df_nested.printSchema()
```

### Expected Output
```
root
 |-- orders: array (nullable = true)
 |    |-- element: long (containsNull = true)
 |-- user: struct (nullable = true)
 |    |-- address: struct (nullable = true)
 |    |    |-- city: string (nullable = true)
 |    |-- name: string (nullable = true)
```

Reach into nested fields with dots:

```python
df_nested.select(
    col("user.name").alias("user_name"),
    col("user.address.city").alias("city"),
    "orders",
).show()
```

### Expected Output
```
+---------+------+---------+
|user_name|  city|   orders|
+---------+------+---------+
|    Alice|Mumbai|[1, 2, 3]|
|      Bob| Delhi|      [4]|
+---------+------+---------+
```

## Parquet

### Why Parquet?

Parquet is a columnar format: instead of storing data row by row, it stores each column together. That matters for three reasons:

1. **Speed**: if you query 3 columns out of 50, Spark reads only those 3 columns from disk. CSV has to read every byte of every row.
2. **Compression**: similar values sit next to each other, so a column compresses far better than mixed rows. Parquet files are usually much smaller than the same data as CSV.
3. **Schema embedded**: column names and types are stored in the file. No `header`, no `inferSchema`, no `sep`.

### Write and read Parquet

```python
# Convert the employees CSV into Parquet
df = spark.read.csv("data/employees.csv", header=True, nullValue="NA",
                    schema="name STRING, department STRING, salary INT, start_date DATE")
df.write.mode("overwrite").parquet("output/employees_parquet")

df_pq = spark.read.parquet("output/employees_parquet")
df_pq.printSchema()
```

### Expected Output
```
root
 |-- name: string (nullable = true)
 |-- department: string (nullable = true)
 |-- salary: integer (nullable = true)
 |-- start_date: date (nullable = true)
```

The types survived the round trip. That's the main practical win over CSV.

### Partitioned Parquet

Production data is usually stored in partitioned folders, one sub-folder per value of a column you often filter on. `partitionBy` writes that layout for you:

```python
from pyspark.sql.functions import year, month

sales = spark.read.csv("data/sales_csv/", header=True, schema=sales_schema) \
    .withColumn("year", year("order_date")) \
    .withColumn("month", month("order_date"))

sales.write.mode("overwrite").partitionBy("year", "month").parquet("output/sales")

print(sorted(str(p.relative_to("output/sales")) for p in Path("output/sales").glob("year=*/month=*")))
```

### Expected Output
```
['year=2023/month=12', 'year=2024/month=1', 'year=2024/month=2']
```

Reading the top folder rediscovers the partitions and turns them back into columns:

```python
df_sales = spark.read.parquet("output/sales")
df_sales.printSchema()
```

### Expected Output
```
root
 |-- order_id: integer (nullable = true)
 |-- amount: double (nullable = true)
 |-- order_date: date (nullable = true)
 |-- year: integer (nullable = true)
 |-- month: integer (nullable = true)
```

The `year` and `month` values live in the folder names, not inside the files, and Spark infers their types (integers here). When you filter on a partition column, Spark only reads the matching folders. This is called **partition pruning**:

```python
# Only the year=2024 folders are read; the 2023 files are skipped
df_sales.filter(col("year") == 2024).orderBy("order_id").show()
```

### Expected Output
```
+--------+------+----------+----+-----+
|order_id|amount|order_date|year|month|
+--------+------+----------+----+-----+
|    1003|999.99|2024-01-15|2024|    1|
|    1004|449.99|2024-01-17|2024|    1|
|    1005| 79.99|2024-02-05|2024|    2|
+--------+------+----------+----+-----+
```

## Writing Data

```python
df.write.mode("overwrite").csv("output/employees_csv", header=True)
df.write.mode("overwrite").json("output/employees_json")
df.write.mode("overwrite").parquet("output/employees_parquet")

# Spark writes a folder of part files, not a single file
# (part file names end in a random ID, so we print just the start)
print(sorted(p.name[:10] for p in Path("output/employees_csv").iterdir() if not p.name.startswith(".")))
```

### Expected Output
```
['_SUCCESS', 'part-00000']
```

Each output path is a **folder**. Spark writes one `part-...` file per partition of the DataFrame plus a `_SUCCESS` marker, because every executor writes its own piece in parallel.

### Write modes

- `overwrite`: replace what's at the path
- `append`: add new files next to the existing ones
- `ignore`: do nothing if data already exists
- `error` / `errorifexists` (default): raise an error if data already exists

Be careful with `overwrite` on a partitioned folder: by default it replaces the **whole** folder, every partition, not just the ones in your DataFrame. Lesson 23 shows how to overwrite only the partitions you're writing.

### Controlling the number of output files

```python
# One file (fine for small results only: one task writes everything)
df.coalesce(1).write.mode("overwrite").csv("output/single_file", header=True)

# Four files
df.repartition(4).write.mode("overwrite").parquet("output/four_files")

print(len(list(Path("output/single_file").glob("part-*"))),
      len(list(Path("output/four_files").glob("part-*"))))
```

### Expected Output
```
1 4
```

We'll explain `coalesce` and `repartition` in detail in Lesson 22.

## Beyond Plain Files: Delta Lake and Apache Iceberg

A folder of Parquet files has no transaction log. If a job dies halfway through an `overwrite`, readers can see half-old, half-new data, and there's no undo.

**Table formats** fix this by adding a transaction log on top of Parquet files. The two you'll meet most are [Delta Lake](https://delta.io/) (the default on [Databricks](https://docs.databricks.com/aws/en/delta/) and in [Microsoft Fabric lakehouses](https://learn.microsoft.com/fabric/data-engineering/lakehouse-and-delta-tables)) and [Apache Iceberg](https://iceberg.apache.org/) (widely used with Spark, Trino, Flink and cloud warehouses). Both give you:

- **Atomic commits**: a write either fully appears or doesn't appear at all
- **Time travel**: read the table as it was at an earlier version
- **Schema evolution**: add or rename columns safely
- **MERGE / UPDATE / DELETE**: change rows in place, which plain Parquet can't do

From PySpark, using Delta looks almost exactly like writing Parquet. You need the `delta-spark` package and two session settings (see the [Delta quick start](https://docs.delta.io/latest/quick-start.html), and check its compatibility table for your Spark version: in December 2026 the newest Delta release, 4.4.0, is built on Spark 4.2, per [delta.io](https://delta.io/), so check before pairing it with Spark 4.3):

```python
# not-run: needs the delta-spark package, which this course's local setup doesn't install
df.write.format("delta").mode("overwrite").save("output/employees_delta")
spark.read.format("delta").load("output/employees_delta").show()

# Read the table as it was at its first version
spark.read.format("delta").option("versionAsOf", 0).load("output/employees_delta").show()
```

On Databricks and Fabric, Delta is already set up; there, `df.write.saveAsTable("employees")` creates a Delta table by default. For learning on your laptop, plain Parquet is enough. For production lakehouse tables, use a table format.

## Format Comparison

```
Feature          CSV           JSON          Parquet        Delta / Iceberg
─────────────    ──────────    ──────────    ──────────     ───────────────
Human readable   Yes           Yes           No             No
Schema embedded  No            Partial       Yes            Yes
Compression      Optional      Optional      Excellent      Excellent (Parquet)
Column pruning   No            No            Yes            Yes
Nested data      No            Yes           Yes            Yes
Safe overwrites  No            No            No             Yes
Typical use      Import/export API data      Lake files     Lakehouse tables
```

**Rule of thumb:** read CSV/JSON when data arrives from outside, convert it to Parquet (or a Delta/Iceberg table) straight away, and do all processing there. Write CSV/JSON only when an external system needs it.

## Common Mistakes

- **Writing CSV for internal use.** If producer and consumer are both Spark, use Parquet or a table format. CSV loses types, has no compression, and can't skip columns.
- **Forgetting `multiLine=true` for standard JSON.** Spark expects one JSON object per line by default; an array spread over lines comes back as `_corrupt_record`.
- **Trusting PERMISSIVE mode without a corrupt-record column.** Bad values just become `NULL`. Add `_corrupt_record STRING` to the schema, or use `FAILFAST` when bad input should stop the job.
- **Assuming CSV columns match by header name.** They match by position. Set `enforceSchema=false` to have the headers checked.
- **Not partitioning large datasets.** If years of sales sit in one folder and you need "just January 2024," Spark reads everything. Partition by the columns you filter on most.
- **Using `inferSchema` in production.** It costs an extra pass and guesses types from whatever values it sees. Define the schema.

## Practice

These use the files from Step 0.

**1.** Read `data/employees.csv` with an explicit schema and `nullValue="NA"`, then show only the people who started in 2020, sorted by name.

<details><summary>Show answer</summary>

```python
emp = spark.read.csv("data/employees.csv", header=True, nullValue="NA",
                     schema="name STRING, department STRING, salary INT, start_date DATE")
emp.filter(year("start_date") == 2020).orderBy("name").show()
```

```
+-----+-----------+------+----------+
| name| department|salary|start_date|
+-----+-----------+------+----------+
|Alice|Engineering|120000|2020-01-15|
|  Eve|  Marketing|  NULL|2020-08-05|
+-----+-----------+------+----------+
```

</details>

**2.** Read `data/scores_bad.csv` in PERMISSIVE mode with a corrupt-record column and show only the bad rows.

<details><summary>Show answer</summary>

```python
scores = spark.read.csv("data/scores_bad.csv", header=True,
                        schema="student STRING, score INT, _corrupt_record STRING")
scores.filter(col("_corrupt_record").isNotNull()).show(truncate=False)
```

```
+-------+-----+---------------+
|student|score|_corrupt_record|
+-------+-----+---------------+
|Bob    |NULL |Bob,eighty     |
|Chitra |85   |Chitra,85,extra|
+-------+-----+---------------+
```

One quirk: a query whose *only* column is the corrupt-record column, such as `scores.select("_corrupt_record")`, is refused with `UNSUPPORTED_FEATURE.QUERY_ONLY_CORRUPT_RECORD_COLUMN`. Keep another column in the query, or `cache()` the DataFrame first.

</details>

**3.** Read the partitioned `output/sales` folder, keep only `month == 1`, and show the total amount per year, rounded to 2 decimals.

<details><summary>Show answer</summary>

```python
from pyspark.sql import functions as F

spark.read.parquet("output/sales") \
    .filter(col("month") == 1) \
    .groupBy("year") \
    .agg(F.round(F.sum("amount"), 2).alias("total")) \
    .show()
```

```
+----+-------+
|year|  total|
+----+-------+
|2024|1449.98|
+----+-------+
```

Only January 2024 exists in the sample data, so there's one row.

</details>

## Key Takeaways

- CSV is for import/export, JSON for API data, Parquet for files you process, and Delta Lake or Iceberg for tables you keep.
- Give CSV and JSON an explicit schema in production; `inferSchema` costs an extra pass and guesses.
- PERMISSIVE mode keeps bad rows as nulls; add a corrupt-record column to see them, or use FAILFAST.
- CSV columns line up by position, not header name.
- Partitioned folders let Spark skip files it doesn't need (partition pruning).
- Spark writes folders of part files; write modes control what happens when data already exists.

## Next Lesson

Module 2 is complete! You can now create, inspect, transform, clean, and read and write data in PySpark. In **Module 3**, we'll add SQL to your toolkit, starting with **Lesson 13: Running SQL Queries on DataFrames**.
