---
title: "Writing Production-Quality PySpark Code"
description: "Structure a PySpark job for production: a testable pipeline module, configuration, logging, error handling, pytest tests that pass, and spark-submit."
order: 27
module: "real-world-patterns"
module_title: "Real-World Patterns"
tags: ["pyspark", "production", "spark-submit", "testing", "pytest", "best practices", "advanced"]
prev_slug: "data-skew"
next_slug: "interview-questions"
---

# Writing Production-Quality PySpark Code

## What You'll Learn
- How to structure a PySpark job as a module with small, testable functions
- How to keep paths and settings out of the code
- Logging and failing loudly on bad input
- How to test transformations with pytest and `assertDataFrameEqual`
- How to run the job with `spark-submit`, locally and on a cluster

## From Notebook to Production

Everything so far ran interactively. A production job is different:

- It runs on a schedule (daily, hourly) with nobody watching.
- It runs on a cluster, where paths and resources differ from your laptop.
- It must log what happened and fail loudly when something is wrong.
- Re-running it for the same day must not duplicate data.
- Its logic must be testable without the real data.

The trick that makes all of this easier: **keep the transformation logic pure** (DataFrames in, DataFrame out, no reading or writing) and push all I/O to the edges.

## The Pipeline Module: `daily_etl.py`

We'll build one file, `daily_etl.py`, in parts. In a notebook, run each part in order.

### Part 1: configuration, logging, session

```python
"""
Daily orders ETL: reads one day of orders, enriches them with products
and customers, and writes order details for that day.

Usage:
    spark-submit daily_etl.py --date 2026-12-01 --env dev --base-path lake
"""
import argparse
import logging
import sys

from pyspark.sql import SparkSession
from pyspark.sql.functions import broadcast, col, round as spark_round
from pyspark.sql.types import StructType, StructField, StringType, IntegerType, DoubleType


class Config:
    """All paths in one place, built from the run date, environment and storage root."""

    def __init__(self, date: str, env: str, base_path: str):
        self.date = date
        self.env = env
        self.input_path = f"{base_path}/{env}/raw"
        self.output_path = f"{base_path}/{env}/processed"

    def __repr__(self):
        return f"Config(date={self.date}, env={self.env}, input={self.input_path})"


def setup_logging() -> logging.Logger:
    """Log to stdout with timestamps; cluster log collectors pick this up."""
    logger = logging.getLogger("daily_etl")
    logger.setLevel(logging.INFO)
    logger.handlers.clear()
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(logging.Formatter("%(asctime)s [%(levelname)s] %(message)s", "%Y-%m-%d %H:%M:%S"))
    logger.addHandler(handler)
    logger.propagate = False
    return logger


def create_spark_session(config: Config) -> SparkSession:
    # Only the app name is set here. Memory, cores and shuffle settings
    # come from spark-submit, so ops can tune them without a code change.
    return SparkSession.builder.appName(f"DailyETL-{config.env}-{config.date}").getOrCreate()
```

### Part 2: extract and validate

```python
ORDERS_SCHEMA = StructType([
    StructField("order_id", IntegerType()),
    StructField("customer_id", IntegerType()),
    StructField("product_id", IntegerType()),
    StructField("quantity", IntegerType()),
    StructField("unit_price", DoubleType()),
])
PRODUCTS_SCHEMA = "product_id INT, product_name STRING, category STRING"
CUSTOMERS_SCHEMA = "customer_id INT, customer_name STRING, city STRING"


def extract(spark, config, logger):
    """Read the day's orders plus the two lookup tables, each with an explicit schema."""
    orders_path = f"{config.input_path}/orders/date={config.date}"
    logger.info(f"Reading orders from {orders_path}")
    orders = spark.read.schema(ORDERS_SCHEMA).parquet(orders_path)
    products = spark.read.schema(PRODUCTS_SCHEMA).parquet(f"{config.input_path}/products")
    customers = spark.read.schema(CUSTOMERS_SCHEMA).parquet(f"{config.input_path}/customers")
    return orders, products, customers


def validate_input(df, table_name, logger, min_rows=1):
    """Fail fast if a table is empty or a key column is mostly null."""
    row_count = df.count()
    logger.info(f"{table_name}: {row_count} rows")
    if row_count < min_rows:
        raise ValueError(f"{table_name} has {row_count} rows, expected at least {min_rows}")
    key = df.columns[0]
    null_keys = df.filter(col(key).isNull()).count()
    if null_keys / row_count > 0.5:
        raise ValueError(f"{table_name}: {null_keys} of {row_count} rows have a null {key}")
```

### Part 3: transform (pure) and load

```python
def transform(orders, products, customers):
    """Drop invalid orders, add product and customer details, compute revenue.
    No reading, writing or logging here, so tests can call it with tiny DataFrames."""
    valid = orders.filter((col("quantity") > 0) & (col("unit_price") > 0))
    return (valid
        .join(broadcast(products), on="product_id", how="left")
        .join(broadcast(customers), on="customer_id", how="left")
        .withColumn("revenue", spark_round(col("unit_price") * col("quantity"), 2))
        .select("order_id", "customer_id", "customer_name", "city",
                "product_id", "product_name", "category", "quantity", "unit_price", "revenue"))


def load(df, config, logger):
    """Overwrite only this date's folder, so a re-run replaces the day instead of duplicating it."""
    path = f"{config.output_path}/order_details/date={config.date}"
    logger.info(f"Writing to {path}")
    df.write.mode("overwrite").parquet(path)
```

The tables use different column names (`product_name`, `customer_name`), so the two joins can't produce two ambiguous `name` columns.

### Part 4: the entry point

```python
def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Daily orders ETL")
    parser.add_argument("--date", required=True, help="Processing date, YYYY-MM-DD")
    parser.add_argument("--env", default="prod", choices=["prod", "staging", "dev"])
    parser.add_argument("--base-path", default="s3://data-lake")
    args = parser.parse_args(argv)

    logger = setup_logging()
    config = Config(args.date, args.env, args.base_path)
    logger.info(f"Starting pipeline with {config}")

    try:
        spark = create_spark_session(config)
        orders, products, customers = extract(spark, config, logger)
        validate_input(orders, "orders", logger)
        enriched = transform(orders, products, customers)
        load(enriched, config, logger)
        logger.info("Pipeline completed successfully")
        return 0
    except Exception as e:
        logger.error(f"Pipeline failed: {e}", exc_info=True)
        return 1
```

The file ends with the usual guard, which `spark-submit` triggers:

```python
# not-run: entry point of daily_etl.py; spark-submit runs it, and the next block calls main() directly
if __name__ == "__main__":
    sys.exit(main())
```

`main()` returns an exit code instead of calling `sys.exit` inside the `try`. A scheduler (Airflow, a cron wrapper, Databricks Jobs) sees exit code 1 and marks the run failed, and `main()` stays easy to call from a test or notebook.

## Trying It Locally

Create a tiny "data lake" folder with one day of orders, then call `main()` with the arguments `spark-submit` would pass. Two orders are invalid (quantity 0, negative price) and one points at a product and customer that don't exist.

```python
spark = SparkSession.builder.appName("DailyETL-setup").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

raw = "lake/dev/raw"
spark.createDataFrame([
    (1, 101, 1, 2, 999.99),
    (2, 102, 2, 1, 25.50),
    (3, 101, 3, 3, 12.00),
    (4, 103, 2, 0, 25.50),    # invalid: quantity 0
    (5, 104, 1, 1, -5.00),    # invalid: negative price
    (6, 105, 9, 1, 40.00),    # unknown product and customer
], ORDERS_SCHEMA).write.mode("overwrite").parquet(f"{raw}/orders/date=2026-12-01")

spark.createDataFrame([(1, "Laptop", "Electronics"), (2, "Desk Lamp", "Home"), (3, "Notebook", "Stationery")],
                      PRODUCTS_SCHEMA).write.mode("overwrite").parquet(f"{raw}/products")
spark.createDataFrame([(101, "Alice", "Chennai"), (102, "Bob", "Mumbai"),
                       (103, "Chitra", "Delhi"), (104, "Dev", "Pune")],
                      CUSTOMERS_SCHEMA).write.mode("overwrite").parquet(f"{raw}/customers")

exit_code = main(["--date", "2026-12-01", "--env", "dev", "--base-path", "lake"])
print("exit code:", exit_code)

spark.read.parquet("lake/dev/processed/order_details/date=2026-12-01") \
    .orderBy("order_id").select("order_id", "customer_name", "product_name", "revenue").show()
```

### Expected Output
```
2026-12-23 14:59:34 [INFO] Starting pipeline with Config(date=2026-12-01, env=dev, input=lake/dev/raw)
2026-12-23 14:59:34 [INFO] Reading orders from lake/dev/raw/orders/date=2026-12-01
2026-12-23 14:59:35 [INFO] orders: 6 rows
2026-12-23 14:59:36 [INFO] Writing to lake/dev/processed/order_details/date=2026-12-01
2026-12-23 14:59:37 [INFO] Pipeline completed successfully
exit code: 0
+--------+-------------+------------+-------+
|order_id|customer_name|product_name|revenue|
+--------+-------------+------------+-------+
|       1|        Alice|      Laptop|1999.98|
|       2|          Bob|   Desk Lamp|   25.5|
|       3|        Alice|    Notebook|   36.0|
|       6|         NULL|        NULL|   40.0|
+--------+-------------+------------+-------+
```

Your timestamps will differ (and so will the folder in the error path below). Order 6 survives with nulls: a left join keeps orders whose product or customer is missing, so nothing silently disappears. And a date with no data fails loudly instead of writing an empty folder:

```python
print("exit code:", main(["--date", "2026-12-02", "--env", "dev", "--base-path", "lake"]))
```

### Expected Output
```
2026-12-23 14:59:38 [INFO] Starting pipeline with Config(date=2026-12-02, env=dev, input=lake/dev/raw)
2026-12-23 14:59:38 [INFO] Reading orders from lake/dev/raw/orders/date=2026-12-02
2026-12-23 14:59:38 [ERROR] Pipeline failed: [PATH_NOT_FOUND] Path does not exist: file:/tmp/pyspark-run/g4/lake/dev/raw/orders/date=2026-12-02. SQLSTATE: 42K03
Traceback (most recent call last):
...
pyspark.errors.exceptions.captured.AnalysisException: [PATH_NOT_FOUND] Path does not exist: file:/tmp/pyspark-run/g4/lake/dev/raw/orders/date=2026-12-02. SQLSTATE: 42K03
exit code: 1
```

(The full stack trace, printed by `exc_info=True`, is cut here.)

## Testing With pytest

Because `transform` is pure, a test can feed it three hand-made rows and compare the result with `assertDataFrameEqual` from `pyspark.testing`, which the [PySpark testing guide](https://spark.apache.org/docs/latest/api/python/getting_started/testing_pyspark.html) recommends. It compares rows and schema, and by default ignores row order.

Save this next to `daily_etl.py` as `test_daily_etl.py` (install pytest with `pip install pytest`):

```python
# not-run: this is the file test_daily_etl.py; pytest runs it (output below)
import pytest
from pyspark.sql import SparkSession
from pyspark.testing import assertDataFrameEqual

from daily_etl import transform, ORDERS_SCHEMA, PRODUCTS_SCHEMA, CUSTOMERS_SCHEMA


@pytest.fixture(scope="session")
def spark():
    """One local SparkSession for the whole test run, stopped at the end."""
    spark = (SparkSession.builder
             .master("local[2]")
             .appName("daily-etl-tests")
             .config("spark.sql.shuffle.partitions", "2")
             .getOrCreate())
    yield spark
    spark.stop()


@pytest.fixture
def lookups(spark):
    products = spark.createDataFrame([(1, "Laptop", "Electronics")], PRODUCTS_SCHEMA)
    customers = spark.createDataFrame([(101, "Alice", "Chennai")], CUSTOMERS_SCHEMA)
    return products, customers


def test_transform_drops_invalid_orders(spark, lookups):
    orders = spark.createDataFrame([
        (1, 101, 1, 1, 10.0),
        (2, 101, 1, -1, 20.0),   # negative quantity
        (3, 101, 1, 0, 30.0),    # zero quantity
        (4, 101, 1, 1, 0.0),     # zero price
    ], ORDERS_SCHEMA)
    result = transform(orders, *lookups)
    assert [r.order_id for r in result.collect()] == [1]


def test_transform_enriches_and_computes_revenue(spark, lookups):
    orders = spark.createDataFrame([(1, 101, 1, 2, 999.99)], ORDERS_SCHEMA)
    expected = spark.createDataFrame(
        [(1, 101, "Alice", "Chennai", 1, "Laptop", "Electronics", 2, 999.99, 1999.98)],
        "order_id INT, customer_id INT, customer_name STRING, city STRING, product_id INT, "
        "product_name STRING, category STRING, quantity INT, unit_price DOUBLE, revenue DOUBLE",
    )
    assertDataFrameEqual(transform(orders, *lookups), expected)


def test_transform_keeps_orders_with_unknown_product(spark, lookups):
    orders = spark.createDataFrame([(7, 999, 42, 1, 5.0)], ORDERS_SCHEMA)
    row = transform(orders, *lookups).first()
    assert row.order_id == 7
    assert row.product_name is None and row.customer_name is None
```

Run it from the folder that holds both files:

```bash
python -m pytest -q test_daily_etl.py
```

### Expected Output
```
...                                                                      [100%]
3 passed in 16.29s
```

The run time depends on your machine; most of it is starting Spark.

The same check works in a notebook, which is handy while you write the test:

```python
from pyspark.testing import assertDataFrameEqual

products = spark.createDataFrame([(1, "Laptop", "Electronics")], PRODUCTS_SCHEMA)
customers = spark.createDataFrame([(101, "Alice", "Chennai")], CUSTOMERS_SCHEMA)
orders = spark.createDataFrame([(1, 101, 1, 2, 999.99)], ORDERS_SCHEMA)
expected = spark.createDataFrame(
    [(1, 101, "Alice", "Chennai", 1, "Laptop", "Electronics", 2, 999.99, 1999.98)],
    "order_id INT, customer_id INT, customer_name STRING, city STRING, product_id INT, "
    "product_name STRING, category STRING, quantity INT, unit_price DOUBLE, revenue DOUBLE",
)
assertDataFrameEqual(transform(orders, products, customers), expected)
print("transform output matches")
```

### Expected Output
```
transform output matches
```

## Running with spark-submit

`spark-submit` ships with PySpark (the pip package puts it on your PATH).

```bash
# Local mode: the same run as above, from a terminal
spark-submit daily_etl.py --date 2026-12-01 --env dev --base-path lake

# YARN cluster
spark-submit \
    --master yarn \
    --deploy-mode cluster \
    --num-executors 10 \
    --executor-memory 4g \
    --executor-cores 4 \
    --driver-memory 2g \
    daily_etl.py --date 2026-12-01

# Kubernetes
spark-submit \
    --master k8s://https://<api-server>:443 \
    --deploy-mode cluster \
    --conf spark.kubernetes.container.image=<your-spark-image> \
    daily_etl.py --date 2026-12-01
```

Key options:
- `--master`: where to run (`local[*]`, `yarn`, `k8s://...`).
- `--deploy-mode`: `client` runs the driver on the machine you submit from; `cluster` runs it on the cluster.
- `--num-executors`, `--executor-memory`, `--executor-cores`, `--driver-memory`: resources.
- `--conf key=value`: any other Spark property.

Managed platforms (Databricks Jobs, Microsoft Fabric, EMR, Google's Managed Service for Apache Spark) replace `spark-submit` with their own job definitions, but the module structure stays the same.

## Configuration Without Surprises

The [configuration guide](https://spark.apache.org/docs/latest/configuration.html) gives the order of precedence: settings in your code (the builder or `SparkConf`) win over `spark-submit --conf` flags, which win over `spark-defaults.conf`. So a `.config(...)` in the builder silently overrides whatever ops pass at submit time.

```python
import os

# DON'T: hard-code paths or cluster settings in the job
# spark.read.parquet("s3://my-bucket/data/2026-12-01/orders.parquet")
# SparkSession.builder.config("spark.sql.shuffle.partitions", 200)

# DO: build paths from arguments (the Config class above) ...
config = Config("2026-12-01", "dev", "lake")
print(config.input_path)

# ... and only apply a setting in code when the caller explicitly asked for it
builder = SparkSession.builder.appName("DailyETL")
override = os.environ.get("ETL_SHUFFLE_PARTITIONS")
if override:
    builder = builder.config("spark.sql.shuffle.partitions", override)
```

### Expected Output
```
lake/dev/raw
```

Resource settings such as `spark.executor.memory` must be set before the session starts (`spark-submit` flags are the usual place). Lesson 29 lists which settings can change at runtime.

## Safe Writes: Use a Table Format

`load()` overwrites one date folder, which makes re-runs safe. It isn't *atomic*, though: a plain Parquet overwrite deletes the old files first, so a job that dies mid-write leaves that day empty or half-written, and a reader may see the gap.

Table formats such as Delta Lake and Apache Iceberg fix this with transaction logs: a write is a commit, and readers see either the old version or the new one. With Delta Lake the per-day overwrite looks like this:

```python
# not-run: needs the delta-spark package, which this course's local setup doesn't install
from pyspark.sql.functions import lit

(enriched.withColumn("date", lit(config.date))   # the predicate's column must be in the data
    .write.format("delta")
    .mode("overwrite")
    .option("replaceWhere", f"date = '{config.date}'")
    .save(f"{config.output_path}/order_details"))
```

Delta checks that every row you write matches the `replaceWhere` predicate and fails the write if one doesn't ([selective overwrite](https://docs.databricks.com/aws/en/delta/selective-overwrite)), so a bug can't spill into another day.

On [Databricks](https://docs.databricks.com/aws/en/delta/) and in [Microsoft Fabric lakehouses](https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-and-delta-tables), Delta is the default table format, so you get this without extra setup. Lesson 30 points to where to learn them.

## Common Mistakes

- **One giant script.** Split extract, transform and load into functions; keep `transform` free of I/O so it can be tested.
- **Not logging enough.** Log the config, row counts and every failure with its stack trace. You can't add a print statement to last night's run.
- **Using `client` deploy mode for scheduled jobs.** The driver then lives on the machine that submitted the job; if it goes down, the job dies. Use `cluster` mode.
- **Letting empty input through.** If yesterday's data didn't arrive, the job should fail, not write an empty folder that breaks everything downstream.
- **Overwriting a whole table to update one day.** With `partitionBy` and a plain overwrite, Spark replaces every partition by default. Write the day's folder (as here), use dynamic partition overwrite (Lesson 23), or a table format.

## Key Takeaways

- Structure: Config → logging → session → extract → validate → pure transform → load, with `main()` returning an exit code.
- Keep paths and cluster settings out of the code; settings in code override `spark-submit`.
- Test pure functions with a session-scoped pytest fixture and `assertDataFrameEqual`.
- Make re-runs safe by overwriting only the run's date; use Delta Lake or Iceberg for atomic commits.
- `spark-submit` runs the same file locally or on YARN/Kubernetes.

## Practice

These use the functions and the `lake/` folder from this lesson.

**1. Check that `validate_input` raises a `ValueError` for an empty orders DataFrame, using `pytest.raises` as a test would.**

<details><summary>Show answer</summary>

```python
import pytest

empty_orders = spark.createDataFrame([], ORDERS_SCHEMA)
with pytest.raises(ValueError) as err:
    validate_input(empty_orders, "orders", setup_logging())
print("raised:", err.value)
```

```
2026-12-23 14:59:40 [INFO] orders: 0 rows
raised: orders has 0 rows, expected at least 1
```

</details>

**2. Prove the job is idempotent: run `main()` for 2026-12-01 twice more and confirm the output still has 4 rows.**

<details><summary>Show answer</summary>

```python
logging.getLogger("daily_etl").disabled = True      # keep the output short
for _ in range(2):
    main(["--date", "2026-12-01", "--env", "dev", "--base-path", "lake"])
logging.getLogger("daily_etl").disabled = False

spark = SparkSession.builder.getOrCreate()
print(spark.read.parquet("lake/dev/processed/order_details/date=2026-12-01").count())
```

```
4
```

Because `load()` overwrites only that date's folder, re-running replaces the day rather than appending to it.

</details>

**3. Make `assertDataFrameEqual` fail on purpose: compare the transform output with an expected revenue of 1990.0 instead of 1999.98 and print the first line of the error. Then try 2000.0. What happens?**

<details><summary>Show answer</summary>

```python
from pyspark.errors import PySparkAssertionError

actual = transform(orders, products, customers)
for revenue in [1990.0, 2000.0]:
    wrong = spark.createDataFrame(
        [(1, 101, "Alice", "Chennai", 1, "Laptop", "Electronics", 2, 999.99, revenue)],
        expected.schema,
    )
    try:
        assertDataFrameEqual(actual, wrong)
        print(f"{revenue}: passed")
    except PySparkAssertionError as e:
        print(f"{revenue}: {str(e).splitlines()[0]}")
```

```
1990.0: [DIFFERENT_ROWS] Results do not match: ( 100.00000 % )
2000.0: passed
```

The full error message then lists the differing rows side by side. 2000.0 passes because floating-point columns are compared with a relative tolerance (`rtol=1e-5` by default): 2000.0 is within 0.001% of 1999.98. For money, test with a tighter `rtol`, or store amounts as `DECIMAL`.

</details>

## Next Lesson

Module 5 is complete. In **Module 6: Interview Prep & Next Steps**, we start with **Lesson 28: PySpark Interview Questions**, including scenario questions on AQE, Spark Connect and ANSI mode.
