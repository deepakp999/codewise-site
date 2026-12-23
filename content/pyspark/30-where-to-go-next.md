---
title: "Where to Go Next — Your PySpark Learning Roadmap"
description: "After this course: SQL, table formats (Delta Lake, Iceberg), Structured Streaming, orchestration, cloud Spark platforms, Databricks Free Edition and current certifications, with links to official docs."
order: 30
module: "interview-prep"
module_title: "Interview Prep & Next Steps"
tags: ["pyspark", "learning path", "career", "data engineering", "guide"]
prev_slug: "performance-tuning-cheatsheet"
next_slug: null
---

# Where to Go Next

## What You've Accomplished

You started this course knowing Python and some pandas. You now understand:

- How Spark splits data across executors, and why that matters
- The DataFrame API: creating, transforming, filtering, joining and aggregating
- Spark SQL, and how to mix it with Python
- Internals: lazy evaluation, plans, partitions, shuffles, Catalyst and AQE
- Production patterns: ETL pipelines, caching, broadcast joins, skew, tests and `spark-submit`

Here's what to learn next, in the order this course recommends. The order is our view, not a survey of job postings.

## Keep the Official Docs Open

The Apache Spark documentation is the reference everything else is built on, and it's versioned, so you can read the page for the Spark version you run:

- [PySpark overview and API reference](https://spark.apache.org/docs/latest/api/python/index.html), including the [PySpark upgrade guide](https://spark.apache.org/docs/latest/api/python/migration_guide/pyspark_upgrade.html) for what changed between versions
- [Performance tuning guide](https://spark.apache.org/docs/latest/sql-performance-tuning.html) (AQE, joins, partitions)
- [ANSI compliance](https://spark.apache.org/docs/latest/sql-ref-ansi-compliance.html) (Spark 4's default SQL behaviour)
- [Spark Connect overview](https://spark.apache.org/docs/latest/spark-connect-overview.html)

## Priority 1: SQL

PySpark is half the job; SQL is the other half. Pipelines, ad-hoc questions and conversations with analysts all happen in SQL, and everything you write with DataFrames can be written in Spark SQL too.

**Focus on:** window functions (you started in Lesson 10), joins and set operations, CTEs, and reading query plans.

**Start with:** the Codewise [SQL Fundamentals](/sql) course, a free hands-on course on a sample database.

## Priority 2: Table Formats (Delta Lake and Apache Iceberg)

Plain Parquet (Lesson 12) has no transactions: an overwrite deletes files first, and there's no safe way to update a few rows. Table formats add a transaction log on top of Parquet files, which gives you:

- atomic commits (readers see the old version or the new one, never half a write)
- `MERGE` for upserts, plus `UPDATE` and `DELETE`
- schema enforcement and evolution
- time travel: query the table as it was at an earlier version

Delta Lake is the default table format on [Databricks](https://docs.databricks.com/aws/en/delta/) and in [Microsoft Fabric lakehouses](https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-and-delta-tables); Iceberg is widely supported across engines. Learn one well and the other comes easily.

**Start with:** the [Delta Lake docs](https://docs.delta.io/) and Iceberg's [Spark getting-started page](https://iceberg.apache.org/docs/latest/spark-getting-started/).

## Priority 3: Structured Streaming

Everything in this course was batch: read, transform, write. Structured Streaming runs the same DataFrame code on data that keeps arriving, processing it in small incremental batches and recording progress in a checkpoint folder so it can resume after a failure.

You can try it locally with a folder of JSON files as the source. `trigger(availableNow=True)` processes whatever has arrived and then stops, which suits scheduled jobs (and this lesson):

```python
import json
import os
import shutil

from pyspark.sql import SparkSession
import pyspark.sql.functions as F

spark = SparkSession.builder.appName("StreamingTaste").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

# Two "arrivals" of orders as JSON-lines files
shutil.rmtree("stream_in", ignore_errors=True)
shutil.rmtree("checkpoints/city_totals", ignore_errors=True)   # start fresh each run of this demo
os.makedirs("stream_in")
batches = [
    [{"order_id": 1, "city": "Chennai", "amount": 120.0}, {"order_id": 2, "city": "Pune", "amount": 80.0}],
    [{"order_id": 3, "city": "Chennai", "amount": 45.5}],
]
for i, rows in enumerate(batches):
    with open(f"stream_in/batch_{i}.json", "w") as f:
        f.write("\n".join(json.dumps(r) for r in rows))

# Same DataFrame API as batch, but readStream / writeStream
orders = spark.readStream.schema("order_id INT, city STRING, amount DOUBLE").json("stream_in")
city_totals = orders.groupBy("city").agg(F.sum("amount").alias("revenue"))

query = (city_totals.writeStream
    .format("memory").queryName("city_totals")       # an in-memory table, for demos
    .outputMode("complete")
    .option("checkpointLocation", "checkpoints/city_totals")
    .trigger(availableNow=True)
    .start())
query.awaitTermination()

spark.sql("SELECT * FROM city_totals ORDER BY city").show()
```

### Expected Output
```
+-------+-------+
|   city|revenue|
+-------+-------+
|Chennai|  165.5|
|   Pune|   80.0|
+-------+-------+
```

In production the source is usually Kafka (or a cloud equivalent) and the sink a Delta or Iceberg table. The Kafka connector isn't bundled with `pip install pyspark`; you add it at launch, for example `spark-submit --packages org.apache.spark:spark-sql-kafka-0-10_2.13:4.3.0 my_stream.py`, matching the version to your Spark ([Kafka integration guide](https://spark.apache.org/docs/latest/streaming/structured-streaming-kafka-integration.html)):

```python
# not-run: needs a Kafka broker and the spark-sql-kafka package added with --packages
from pyspark.sql.functions import col

stream_df = (spark.readStream.format("kafka")
    .option("kafka.bootstrap.servers", "localhost:9092")
    .option("subscribe", "orders")
    .load())

orders = stream_df.select(col("value").cast("string").alias("json"), col("timestamp"))

query = (orders.writeStream.format("parquet")
    .option("checkpointLocation", "/checkpoints/orders")
    .start("/output/orders"))
```

**Learn next:** output modes (append, update, complete), watermarks for late data, triggers, and exactly-once writes to table formats. The [Structured Streaming programming guide](https://spark.apache.org/docs/latest/streaming/apis-on-dataframes-and-datasets.html) covers all of them.

## Priority 4: Orchestration

In Lesson 27 the job ran when you called it. In production something has to run it on schedule, in the right order, with retries and alerts.

- **Apache Airflow** is the common open-source choice: pipelines are Python DAGs of tasks ([Airflow docs](https://airflow.apache.org/docs/)).
- **Platform schedulers** (Databricks Jobs, Microsoft Fabric pipelines, cloud workflow services) do the same inside their platforms.
- **Spark Declarative Pipelines**, a recent addition to Spark 4, let you declare tables and views and have Spark work out the order to build them, run with the `spark-pipelines` command ([programming guide](https://spark.apache.org/docs/latest/declarative-pipelines-programming-guide.html)).

## Priority 5: A Cloud Spark Platform

Most production Spark runs on a managed service. The PySpark code is the same everywhere; what changes is cluster management, storage paths, security and how jobs are scheduled. Pick the one your target employer uses.

**Databricks.** A widely used managed Spark platform, from Spark's original creators. To practise for free, use **[Databricks Free Edition](https://docs.databricks.com/aws/en/getting-started/free-edition)**. It replaced the old Community Edition, which was retired in 2025 ([migration note](https://docs.databricks.com/aws/en/getting-started/ce-migration)). Know its limits before you start ([Free Edition limitations](https://docs.databricks.com/aws/en/getting-started/free-edition-limitations), [serverless limitations](https://docs.databricks.com/aws/en/compute/serverless/limitations.md)):

- serverless compute only, with usage quotas, and not for commercial use
- Python and SQL only (no R or Scala)
- it runs on Spark Connect, so there are no RDD APIs and no `spark.sparkContext` (drop `setLogLevel` from this course's code), and no Spark UI (use the query profile)

**Microsoft Fabric.** Microsoft's current home for Spark: notebooks and Spark job definitions on OneLake, with Delta tables by default. Fabric Runtime 2.0 runs Spark 4.1 ([Fabric runtime page](https://learn.microsoft.com/en-us/fabric/data-engineering/runtime)). Teams on Azure Synapse Spark have official guides for moving to Fabric ([Synapse migration](https://learn.microsoft.com/en-us/fabric/data-engineering/synapse-migration-hms-data)). Azure Databricks is the other main Azure option.

**AWS: Amazon EMR** (clusters and EMR Serverless), integrated with S3 and Glue ([Spark on EMR](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-spark.html)).

**Google Cloud: Managed Service for Apache Spark**, the new name for Dataproc and Google Cloud Serverless for Apache Spark ([docs](https://docs.cloud.google.com/dataproc-serverless/docs)).

Managed platforms often run an older Spark than the 4.3 used here, so check the runtime's Spark version against the upgrade guide when something behaves differently.

## Priority 6: Spark MLlib (If You're Heading Toward ML)

MLlib is Spark's distributed machine learning library: feature transformers (`VectorAssembler`, `StringIndexer`), pipelines of transformers and estimators, and common algorithms. It's worth it when training data is too big for one machine; otherwise most ML work happens in scikit-learn, PyTorch and similar libraries. Start with the [MLlib guide](https://spark.apache.org/docs/latest/ml-guide.html).

## Certifications

Certifications don't replace a portfolio, but they give a study plan and a line on a CV. Checked on the vendors' sites in December 2026:

- **[Databricks Certified Associate Developer for Apache Spark](https://www.databricks.com/learn/certification/apache-spark-developer-associate)**: the closest match to this course. Python only, 45 scored multiple-choice questions in 90 minutes, USD 200. Its topics include Spark architecture, Spark SQL, the DataFrame API, troubleshooting and tuning, Structured Streaming, Spark Connect and the pandas API on Spark.
- **Databricks Certified Data Engineer Associate**, then **Professional**: pipelines, Delta Lake and the Databricks platform ([all Databricks certifications](https://www.databricks.com/learn/certification); they're valid for two years).
- **[Microsoft Certified: Fabric Data Engineer Associate](https://learn.microsoft.com/en-us/credentials/certifications/fabric-data-engineer-associate/)** (exam DP-700): data engineering in Fabric with SQL, PySpark and KQL.

Exam fees and syllabi change; check the vendor's page before you book.

## The Data Engineering Toolkit

```
Core (you have this):
  ✓ Python
  ✓ PySpark / Apache Spark 4
  ✓ SQL

Storage and formats:
  ✓ Parquet
  → Delta Lake / Apache Iceberg
  → Cloud object storage (S3, ADLS / OneLake, GCS)

Pipelines and orchestration:
  → Apache Airflow or a platform scheduler
  → dbt (SQL transformations)

Platforms (pick one):
  → Databricks
  → Microsoft Fabric
  → AWS (EMR, Glue)
  → Google Cloud (Managed Service for Apache Spark, BigQuery)

Streaming (when needed):
  → Kafka
  → Spark Structured Streaming

Engineering practice:
  ✓ Git, tests (Lesson 27)
  → CI/CD (GitHub Actions or similar)
  → Data quality checks
```

You don't need all of it to get hired. PySpark, SQL, one table format and one platform cover a lot of data engineering roles.

## Building Your Portfolio

1. **Build a public project:** an ETL pipeline over a real public dataset (city transport, weather, open government data) that ends in an analysis or a dashboard.
2. **Make it production-shaped:** the Lesson 27 structure, tests that pass, a re-runnable load, a README that explains your choices.
3. **Show your code** on GitHub, with sample data so others can run it.
4. **Contribute to open source:** even a documentation fix to PySpark or a related project shows you can work in a real codebase.

## What Codewise Is Building Next

The [SQL Fundamentals](/sql) course is live, with joins, subqueries and window functions coming next. We're also planning:

- Apache Airflow for Beginners
- dbt Fundamentals

Follow [codewise.lumivoxx.com](https://codewise.lumivoxx.com) for updates.

## Key Takeaways

- Next priorities: SQL, a table format (Delta Lake or Iceberg), Structured Streaming, orchestration, and one cloud platform.
- Practise for free on Databricks Free Edition (it replaced Community Edition), remembering it's serverless: no RDDs, no `sparkContext`, no Spark UI.
- On Azure, Microsoft Fabric is the current Spark platform; on AWS, EMR; on Google Cloud, Managed Service for Apache Spark.
- The Databricks Spark Developer Associate exam is the closest certification to this course.
- Keep the versioned official docs open; they're the source of truth when a default changes.

## Thank You

You made it through 30 lessons, from "what is Spark?" to partitions, shuffles, AQE, broadcast joins, skew and production code. That's a real achievement.

Go build something. Get hired. Come back and tell us about it.
