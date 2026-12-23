---
title: "Schemas and Data Types — Why Explicit Schemas Matter"
description: "Learn how to define PySpark schemas with StructType and DDL strings, the data types you'll use (including Spark 4's VARIANT), and how Spark handles data that doesn't match."
order: 7
module: "dataframes-deep-dive"
module_title: "DataFrames Deep Dive"
tags: ["pyspark", "schema", "data types", "structtype", "beginner"]
prev_slug: "creating-dataframes"
next_slug: "selecting-filtering-sorting"
---

# Schemas and Data Types — Why Explicit Schemas Matter

## What You'll Learn
- How to define a schema with `StructType` / `StructField` and with DDL strings
- The common PySpark data types, plus newer Spark 4 types
- What `nullable` really does (and doesn't do)
- How Spark handles rows that don't match the schema: `PERMISSIVE`, `DROPMALFORMED`, `FAILFAST`

## The Problem with inferSchema

In the last lesson we read a CSV with `inferSchema=True`. It worked, but two things happened behind the scenes:

1. Spark read the data **one extra time** just to guess the types, then read it again to load it ([CSV data source docs](https://spark.apache.org/docs/latest/sql-data-sources-csv.html)). On a 100 GB file that's a whole extra 100 GB of reading.
2. Spark **guessed**. Zip codes become integers (losing leading zeros), and if next month's file has a stray text value in a number column, the guessed type changes and your pipeline breaks somewhere downstream.

An explicit schema fixes both: one pass over the data, and types you chose on purpose.

## Setup: Sample Files

The same employee file as Lesson 6, plus a "messy" file with one bad row that we'll use later:

```python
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

messy_csv = """name,department,salary
Alice,Engineering,120000
Bob,Marketing,ninety-five thousand
Charlie,Engineering,130000
"""
with open("messy.csv", "w") as f:
    f.write(messy_csv)
```

## Defining a Schema

Instead of letting Spark guess, you tell it exactly what to expect:

```python
from pyspark.sql import SparkSession
from pyspark.sql.types import (
    StructType, StructField,
    StringType, IntegerType, DoubleType, DateType, BooleanType
)

spark = SparkSession.builder.appName("SchemaDemo").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

schema = StructType([
    StructField("name", StringType(), nullable=True),
    StructField("department", StringType(), nullable=True),
    StructField("salary", IntegerType(), nullable=True),
    StructField("start_date", DateType(), nullable=True),
    StructField("is_active", BooleanType(), nullable=True),
])

# Read the CSV with the explicit schema: no inferSchema, one pass
df = spark.read.csv("employees.csv", header=True, schema=schema)
df.printSchema()
df.show(3)
```

### Expected Output
```
root
 |-- name: string (nullable = true)
 |-- department: string (nullable = true)
 |-- salary: integer (nullable = true)
 |-- start_date: date (nullable = true)
 |-- is_active: boolean (nullable = true)

+-------+-----------+------+----------+---------+
|   name| department|salary|start_date|is_active|
+-------+-----------+------+----------+---------+
|  Alice|Engineering|120000|2020-01-15|     true|
|    Bob|  Marketing| 95000|2019-06-01|     true|
|Charlie|Engineering|130000|2021-03-20|    false|
+-------+-----------+------+----------+---------+
only showing top 3 rows
```

The parts:

- `StructType([...])` describes the whole table: a list of column definitions
- `StructField("salary", IntegerType(), nullable=True)` is one column: its name, its type, and whether it may hold nulls

## What `nullable` Really Means

`nullable` is a promise *about* the data, not a check *on* it. What happens when you set `nullable=False` depends on where the data comes from:

**Reading files:** Spark ignores your `nullable=False` and reports the column as nullable, because a file can always contain an empty value:

```python
strict_schema = StructType([
    StructField("name", StringType(), nullable=False),   # we ask for NOT NULL...
    StructField("department", StringType(), True),
    StructField("salary", IntegerType(), True),
    StructField("start_date", DateType(), True),
    StructField("is_active", BooleanType(), True),
])

spark.read.csv("employees.csv", header=True, schema=strict_schema).printSchema()
```

### Expected Output
```
root
 |-- name: string (nullable = true)
 |-- department: string (nullable = true)
 |-- salary: integer (nullable = true)
 |-- start_date: date (nullable = true)
 |-- is_active: boolean (nullable = true)
```

**Creating a DataFrame from Python data:** here PySpark does check, and rejects a `None` in a non-nullable field:

```python
try:
    spark.createDataFrame([(None, "Sales")], "name STRING NOT NULL, department STRING").show()
except Exception as e:
    print(type(e).__name__, str(e).splitlines()[0])
```

### Expected Output
```
PySparkValueError [FIELD_NOT_NULLABLE_WITH_NAME] field name: This field is not nullable, but got None.
```

So don't rely on `nullable` to keep bad data out of a pipeline. If a column must never be empty, check it explicitly, for example with `df.filter(col("name").isNull()).count()`, and fail or quarantine those rows. Lesson 11 covers null handling.

## Common Data Types

The types you'll use most often:

```python
from pyspark.sql.types import (
    StringType,        # Text: "Alice", "Engineering"
    IntegerType,       # Whole numbers, 32-bit: up to about 2.1 billion
    LongType,          # Whole numbers, 64-bit (what Spark infers from Python ints)
    DoubleType,        # Decimal numbers, 64-bit floating point: 3.14
    FloatType,         # 32-bit floating point (less precision)
    BooleanType,       # True or False
    DateType,          # Date only: 2024-01-15
    TimestampType,     # Date + time, adjusted to the session time zone
    TimestampNTZType,  # Date + time with No Time Zone ("wall clock" time)
    DecimalType,       # Exact decimals for money: DecimalType(10, 2)
    ArrayType,         # A list of values: [1, 2, 3]
    MapType,           # Key-value pairs: {"a": 1, "b": 2}
    VariantType,       # Semi-structured JSON-like data (Spark 4.0+)
)
```

**A practical rule:** use `StringType` for anything you won't calculate with (names, IDs, zip codes, phone numbers), `IntegerType`/`LongType` for counts, `DoubleType` for measurements, and `DecimalType` for money.

### Newer types in Spark 4

Spark 4.0 added two features worth knowing about ([Spark 4.0 release notes](https://spark.apache.org/releases/spark-release-4-0-0.html)), and one slightly older type is worth knowing too:

- **VARIANT** stores semi-structured data (like JSON from an API) in an efficient binary form, so you don't have to define every nested field up front. `parse_json` creates it and `variant_get` pulls a field out with a JSON path.
- **Collations** let a string column compare without case, for example `UTF8_LCASE`.
- `TIMESTAMP_NTZ` (timestamp without time zone) has been a full SQL type since Spark 3.4 ([Spark 3.4.0 release notes](https://spark.apache.org/releases/spark-release-3-4-0.html)), handy for "local" times such as a shop's opening hours.

```python
from pyspark.sql import functions as F

events = spark.createDataFrame(
    [('{"device": "phone", "os": {"name": "android", "version": 15}}',)],
    ["raw"],
)
v = events.select(F.parse_json("raw").alias("payload"))
v.printSchema()
v.select(F.variant_get("payload", "$.os.name", "string").alias("os_name")).show()

# Case-insensitive comparison with a collation
spark.sql("SELECT 'Alice' COLLATE UTF8_LCASE = 'ALICE' AS same_name").show()
```

### Expected Output
```
root
 |-- payload: variant (nullable = true)

+-------+
|os_name|
+-------+
|android|
+-------+

+---------+
|same_name|
+---------+
|     true|
+---------+
```

## Creating DataFrames with Explicit Schemas

Schemas also work when you build DataFrames from Python data:

```python
product_schema = StructType([
    StructField("product", StringType(), True),
    StructField("price", DoubleType(), True),
    StructField("quantity", IntegerType(), True),
])

data = [
    ("Laptop", 999.99, 50),
    ("Phone", 699.99, 200),
    ("Tablet", None, 100),  # price is null
]

products = spark.createDataFrame(data, product_schema)
products.show()
products.printSchema()
```

### Expected Output
```
+-------+------+--------+
|product| price|quantity|
+-------+------+--------+
| Laptop|999.99|      50|
|  Phone|699.99|     200|
| Tablet|  NULL|     100|
+-------+------+--------+

root
 |-- product: string (nullable = true)
 |-- price: double (nullable = true)
 |-- quantity: integer (nullable = true)
```

Without the schema, `quantity` would have been a `long`; with it, you get exactly the `integer` you asked for.

## Using DDL Strings (The Shortcut)

If `StructType` feels verbose, PySpark also accepts a DDL string, the same column syntax as SQL `CREATE TABLE`:

```python
schema_ddl = "name STRING, department STRING, salary INT, start_date DATE, is_active BOOLEAN"

df_ddl = spark.read.csv("employees.csv", header=True, schema=schema_ddl)
df_ddl.printSchema()
```

### Expected Output
```
root
 |-- name: string (nullable = true)
 |-- department: string (nullable = true)
 |-- salary: integer (nullable = true)
 |-- start_date: date (nullable = true)
 |-- is_active: boolean (nullable = true)
```

DDL strings support `NOT NULL` too (`"name STRING NOT NULL, ..."`), and you already used one with `createDataFrame` above. They're quick to write and easy to read. `StructType` is handy when you build schemas in code, for example from a config file.

## Checking a Schema After Loading

You can always inspect what schema Spark is using:

```python
# The schema as a StructType object
print(df.schema)

# Just the column names
print(df.columns)

# Column names and types as (name, type) pairs
print(df.dtypes)
```

### Expected Output
```
StructType([StructField('name', StringType(), True), StructField('department', StringType(), True), StructField('salary', IntegerType(), True), StructField('start_date', DateType(), True), StructField('is_active', BooleanType(), True)])
['name', 'department', 'salary', 'start_date', 'is_active']
[('name', 'string'), ('department', 'string'), ('salary', 'int'), ('start_date', 'date'), ('is_active', 'boolean')]
```

`df.printSchema()` (used above) prints the same information as a tree, which is easier to read for nested data.

## When the Data Doesn't Match the Schema

`messy.csv` has a salary of `"ninety-five thousand"`, which can't be an `INT`. What Spark does depends on the `mode` option.

**PERMISSIVE (the default):** the row is kept and the fields that couldn't be parsed become null:

```python
messy_schema = "name STRING, department STRING, salary INT"

spark.read.csv("messy.csv", header=True, schema=messy_schema).show()
```

### Expected Output
```
+-------+-----------+------+
|   name| department|salary|
+-------+-----------+------+
|  Alice|Engineering|120000|
|    Bob|  Marketing|  NULL|
|Charlie|Engineering|130000|
+-------+-----------+------+
```

That silent `NULL` is easy to miss. To keep the original bad line for inspection, add a string column named `_corrupt_record` to your schema; Spark puts the raw text of malformed rows there:

```python
spark.read.csv(
    "messy.csv", header=True,
    schema=messy_schema + ", _corrupt_record STRING",
).show(truncate=False)
```

### Expected Output
```
+-------+-----------+------+----------------------------------+
|name   |department |salary|_corrupt_record                   |
+-------+-----------+------+----------------------------------+
|Alice  |Engineering|120000|NULL                              |
|Bob    |Marketing  |NULL  |Bob,Marketing,ninety-five thousand|
|Charlie|Engineering|130000|NULL                              |
+-------+-----------+------+----------------------------------+
```

If the schema has no such column, the bad text is simply not kept. (You can choose another column name with the `columnNameOfCorruptRecord` option.)

**DROPMALFORMED:** bad rows are dropped silently:

```python
spark.read.csv("messy.csv", header=True, schema=messy_schema, mode="DROPMALFORMED").show()
```

### Expected Output
```
+-------+-----------+------+
|   name| department|salary|
+-------+-----------+------+
|  Alice|Engineering|120000|
|Charlie|Engineering|130000|
+-------+-----------+------+
```

**FAILFAST:** the first bad row stops the job. Because reading is lazy, the error appears at the action (`show()`), not at `read`:

```python
failfast = spark.read.csv("messy.csv", header=True, schema=messy_schema, mode="FAILFAST")
try:
    failfast.show()
except Exception as e:
    print("Failed:", "MALFORMED_RECORD_IN_PARSING" in str(e))
```

### Expected Output
```
Failed: True
```

Your console will also show Spark's own error log for the failed task; that's expected.

Which to use? `FAILFAST` while you're developing, so mismatches surface at once. In production, `PERMISSIVE` with a `_corrupt_record` column lets the good rows through while you count, log or quarantine the bad ones. Avoid `DROPMALFORMED` unless losing rows silently is genuinely acceptable.

## Common Mistakes

- **Using `IntegerType` for values that can exceed about 2.1 billion.** Large IDs or amounts in cents overflow a 32-bit integer; in `PERMISSIVE` mode they turn into nulls. Use `LongType` when in doubt.
- **Treating zip codes and phone numbers as numbers.** Zip code `07001` becomes `7001` as an integer. Use `StringType` for identifiers that happen to look numeric.
- **Trusting `nullable=False` to block nulls.** File reads report every column as nullable whatever you set. Validate required columns explicitly.
- **Not noticing PERMISSIVE nulls.** A typo in a number column silently becomes `NULL`. Add a `_corrupt_record` column, or count nulls after loading.

## Key Takeaways

- Explicit schemas avoid `inferSchema`'s extra pass over the data and stop Spark guessing types.
- Use `StructType`/`StructField` or a DDL string such as `"name STRING NOT NULL, salary INT"`.
- `nullable` is not enforced on file reads; check required columns yourself.
- Spark 4 adds `VARIANT` for semi-structured data and string collations; `TIMESTAMP_NTZ` (since 3.4) stores wall-clock times.
- `PERMISSIVE` (default) nulls bad fields and can keep the raw line in `_corrupt_record`; `DROPMALFORMED` drops rows; `FAILFAST` stops at the first bad row.

## Practice

These use `employees.csv` and `messy.csv` from the setup block.

**1. Read `employees.csv` with a DDL schema in which `salary` is a `LONG` and `start_date` is a `STRING`, and print the schema.**

<details><summary>Show answer</summary>

```python
ex1 = spark.read.csv(
    "employees.csv", header=True,
    schema="name STRING, department STRING, salary LONG, start_date STRING, is_active BOOLEAN",
)
ex1.printSchema()
```

```
root
 |-- name: string (nullable = true)
 |-- department: string (nullable = true)
 |-- salary: long (nullable = true)
 |-- start_date: string (nullable = true)
 |-- is_active: boolean (nullable = true)
```

</details>

**2. Read `messy.csv` in PERMISSIVE mode with a `_corrupt_record` column, and count how many rows were malformed.**

<details><summary>Show answer</summary>

```python
from pyspark.sql.functions import col

checked = spark.read.csv(
    "messy.csv", header=True,
    schema="name STRING, department STRING, salary INT, _corrupt_record STRING",
)
checked.cache()   # Spark asks you to cache before filtering on the corrupt-record column alone
print(checked.filter(col("_corrupt_record").isNotNull()).count())
```

```
1
```

</details>

**3. Store this JSON in a VARIANT column and extract the `version` as an integer: `{"device": "tablet", "os": {"name": "ios", "version": 18}}`.**

<details><summary>Show answer</summary>

```python
raw = spark.createDataFrame(
    [('{"device": "tablet", "os": {"name": "ios", "version": 18}}',)], ["raw"]
)
(raw.select(F.parse_json("raw").alias("payload"))
    .select(F.variant_get("payload", "$.os.version", "int").alias("os_version"))
    .show())
```

```
+----------+
|os_version|
+----------+
|        18|
+----------+
```

</details>

## Next Lesson

You can create DataFrames and control their structure. Now let's work with the data inside them. In **Lesson 8: Selecting, Filtering, and Sorting**, we'll learn the operations you'll use in almost every PySpark program.
