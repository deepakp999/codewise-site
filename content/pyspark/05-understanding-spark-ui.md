---
title: "Understanding the Spark UI"
description: "Learn to read the Spark Web UI: jobs, stages and tasks, the SQL / DataFrame tab with adaptive query execution, and where to look when a job is slow."
order: 5
module: "getting-started"
module_title: "Getting Started"
tags: ["pyspark", "spark-ui", "debugging", "monitoring", "aqe"]
prev_slug: "first-sparksession"
next_slug: "creating-dataframes"
---

# Understanding the Spark UI

## What You'll Learn
- How to open the Spark Web UI and what each tab is for
- What jobs, stages and tasks are, and how to see them from code
- How to read the SQL / DataFrame tab, including plans changed by adaptive query execution (AQE)
- Which metrics point to slow or skewed work
- Where the UI isn't available, and what to use instead

## Opening the Spark UI

When you create a classic SparkSession, Spark starts a small web server for that application:

```python
from pyspark.sql import SparkSession

spark = SparkSession.builder \
    .appName("UIExplorer") \
    .master("local[*]") \
    .config("spark.sql.shuffle.partitions", "4") \
    .config("spark.ui.showConsoleProgress", "false") \
    .getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

print(f"Spark UI: {spark.sparkContext.uiWebUrl}")
```

### Expected Output
```
Spark UI: http://192.0.2.2:4040
```

The host part shows your own machine's name or address; on a laptop, `http://localhost:4040` opens the same page. If port 4040 is taken (say, a second notebook is running Spark), Spark tries 4041, 4042 and so on, and logs the port it picked ([Spark Web UI docs](https://spark.apache.org/docs/latest/web-ui.html)).

The UI lives only as long as the application. After `spark.stop()` the page is gone; to look at finished applications you enable event logging and run the Spark History Server.

## The Main Tabs

| Tab | What it shows | When you'll use it |
|---|---|---|
| **Jobs** | Every job, its status, duration and stages | "Which action was slow?" |
| **Stages** | Each stage with its tasks, shuffle sizes and timings | Finding skew and big shuffles |
| **Storage** | Cached / persisted DataFrames and their memory use | Checking a `cache()` worked (Lesson 24) |
| **Environment** | Every Spark setting and library version in effect | "Did my config actually apply?" |
| **Executors** | Memory, cores, task counts and GC time per executor | Spotting memory pressure |
| **SQL / DataFrame** | Each DataFrame or SQL query as a plan graph with per-operator metrics | Understanding what Spark actually ran |

Spark 4.2 refreshed the UI: it added dark mode, a searchable and zoomable SQL plan view, and a side-by-side view of the initial and final plan for AQE queries ([Spark 4.2.0 release notes](https://spark.apache.org/releases/spark-release-4-2-0.html)).

## Jobs, Stages and Tasks

This hierarchy is the key to reading the UI:

| Level | What it is | Created by |
|-------|-----------|--------------|
| **Job** | A unit of work Spark submits to run | An action (`.show()`, `.count()`, `.write`), and with AQE sometimes more than one per action |
| **Stage** | A group of tasks with no shuffle between them | Shuffle boundaries (`groupBy`, `join`, `orderBy`) |
| **Task** | Work on one partition of data in one stage | One task per partition per stage |

```mermaid
graph LR
    A[Action: show / count / write] --> B[Job]
    B --> C[Stage 1: scan + filter + partial aggregate]
    C -->|shuffle| D[Stage 2: final aggregate]
    C --> E[Task per partition]
    D --> F[Task per partition]
```

## Triggering Jobs to Observe

Let's create some data and run two actions. Keep the UI open in another browser tab while you do this:

```python
from pyspark.sql.functions import col, avg, count

# 10,000 purchases spread over 5 products
data = [(f"user_{i}", f"product_{i % 5}", i * 10.0) for i in range(10000)]
df = spark.createDataFrame(data, ["user", "product", "amount"])

# Action 1: a filter and a count
expensive = df.filter(col("amount") > 50000)
print(f"Expensive purchases: {expensive.count()}")

# Action 2: group, aggregate and show
summary = df.groupBy("product").agg(
    avg("amount").alias("avg_amount"),
    count("*").alias("total")
).orderBy("product")
summary.show()
```

### Expected Output
```
Expensive purchases: 4999
+---------+----------+-----+
|  product|avg_amount|total|
+---------+----------+-----+
|product_0|   49975.0| 2000|
|product_1|   49985.0| 2000|
|product_2|   49995.0| 2000|
|product_3|   50005.0| 2000|
|product_4|   50015.0| 2000|
+---------+----------+-----+
```

Open the **Jobs** tab and you'll see the jobs these two actions created, newest at the top. You may see more jobs than actions. That's AQE at work: it runs the query in stages and re-plans between them, and each stage it runs can appear as its own job.

### Counting jobs from code

You can see the same thing without the browser. Tag the work with a job group, then ask Spark's status tracker which jobs ran under that tag:

```python
sc = spark.sparkContext
sc.setJobGroup("demo", "summary by product")
summary.collect()

job_ids = sorted(sc.statusTracker().getJobIdsForGroup("demo"))
print(f"Jobs for one collect(): {len(job_ids)}")
```

### Expected Output
```
Jobs for one collect(): 4
```

The description you pass to `setJobGroup` also appears next to those jobs in the Jobs tab, which makes them easy to find. (Like `setLogLevel`, this uses `sparkContext`, so it only works on classic sessions.)

## Reading a Stage

Click a job, then one of its stages. The stage page holds the most useful numbers:

1. **Shuffle Read / Shuffle Write**: how much data moved between stages. Large shuffles are the usual cause of slow jobs.
2. **Task duration (min / median / max)**: if the max is far above the median, one partition has much more data than the others. That's **data skew** (Lesson 26).
3. **GC Time**: a lot of time in garbage collection means executors are short of memory.
4. **Input Size / Records**: check Spark read the amount of data you expected.
5. **Spill**: data written to disk because it didn't fit in memory; a sign partitions are too big.

The **Event Timeline** on the same page draws each task as a bar. Ideally the bars are about the same length. One bar much longer than the rest is skew.

The job page also has a **DAG visualization** of its stages. Each box is a stage, and each arrow into a new box is a shuffle. Stages Spark could reuse from an earlier job (for example shuffle output it already wrote) are listed as **skipped**.

## The SQL / DataFrame Tab and AQE

For DataFrame code this tab is the most useful one. Every action that runs a DataFrame or SQL query appears in its list, not only queries written as SQL strings. Clicking a query shows:

- A **graph of operators** (scan, filter, aggregate, exchange) with metrics such as rows output, shuffle bytes and spill on each node
- A **Details** section with the parsed, analysed and optimised logical plans and the physical plan
- For AQE queries, the **initial** plan Spark started with and the **final** plan it actually ran

Let's run a SQL query and compare the plan before and after it runs:

```python
df.createOrReplaceTempView("purchases")
result = spark.sql("""
    SELECT product, AVG(amount) AS avg_amount
    FROM purchases
    WHERE amount > 1000
    GROUP BY product
    ORDER BY avg_amount DESC
""")

# Before running: AQE has only an initial plan
result.explain()
```

### Expected Output
```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=false
+- Sort [avg_amount#41 DESC NULLS LAST], true, 0
   +- Exchange rangepartitioning(avg_amount#41 DESC NULLS LAST, 4), ENSURE_REQUIREMENTS, [plan_id=211]
      +- HashAggregate(keys=[product#1], functions=[avg(amount#2)])
         +- Exchange hashpartitioning(product#1, 4), ENSURE_REQUIREMENTS, [plan_id=208]
            +- HashAggregate(keys=[product#1], functions=[partial_avg(amount#2)])
               +- Project [product#1, amount#2]
                  +- Filter (isnotnull(amount#2) AND (amount#2 > 1000.0))
                     +- Scan ExistingRDD[user#0,product#1,amount#2]
```

`AdaptiveSparkPlan isFinalPlan=false` means AQE is on (it is by default since Spark 3.2, per the [performance tuning guide](https://spark.apache.org/docs/latest/sql-performance-tuning.html)) and the plan may still change. Each `Exchange` is a shuffle, so this query has two stage boundaries. Now run it and look again. We use `collect()` rather than `show()` here, because `show()` runs a variant of the query with a row limit added, which leaves `result`'s own plan un-run:

```python
result.collect()   # run exactly this query
result.explain()
```

### Expected Output
```
== Physical Plan ==
AdaptiveSparkPlan isFinalPlan=true
+- == Final Plan ==
   ResultQueryStage 2
   +- *(3) Sort [avg_amount#41 DESC NULLS LAST], true, 0
      +- AQEShuffleRead coalesced
         +- ShuffleQueryStage 1
            +- Exchange rangepartitioning(avg_amount#41 DESC NULLS LAST, 4), ENSURE_REQUIREMENTS, [plan_id=255]
               +- *(2) HashAggregate(keys=[product#1], functions=[avg(amount#2)])
                  +- AQEShuffleRead coalesced
                     +- ShuffleQueryStage 0
                        +- Exchange hashpartitioning(product#1, 4), ENSURE_REQUIREMENTS, [plan_id=230]
                           +- *(1) HashAggregate(keys=[product#1], functions=[partial_avg(amount#2)])
                              +- *(1) Project [product#1, amount#2]
                                 +- *(1) Filter (isnotnull(amount#2) AND (amount#2 > 1000.0))
                                    +- *(1) Scan ExistingRDD[user#0,product#1,amount#2]
+- == Initial Plan ==
   Sort [avg_amount#41 DESC NULLS LAST], true, 0
   +- Exchange rangepartitioning(avg_amount#41 DESC NULLS LAST, 4), ENSURE_REQUIREMENTS, [plan_id=211]
      +- HashAggregate(keys=[product#1], functions=[avg(amount#2)])
         +- Exchange hashpartitioning(product#1, 4), ENSURE_REQUIREMENTS, [plan_id=208]
            +- HashAggregate(keys=[product#1], functions=[partial_avg(amount#2)])
               +- Project [product#1, amount#2]
                  +- Filter (isnotnull(amount#2) AND (amount#2 > 1000.0))
                     +- Scan ExistingRDD[user#0,product#1,amount#2]
```

Now the plan says `isFinalPlan=true` and shows both versions: `== Final Plan ==` (what ran) and `== Initial Plan ==` (what Spark started with). In the final plan, `ShuffleQueryStage` marks the stages AQE ran one at a time, and `AQEShuffleRead coalesced` shows AQE merging the small shuffle partitions after measuring them. The numbers after `#` and in `plan_id=` will differ on your machine; the shape won't. This is exactly what the SQL / DataFrame tab draws as a graph, with row counts on every node. Lesson 18 goes deeper into reading plans.

## When There Is No Spark UI

- **Databricks serverless** compute has no Spark UI. Use the **query profile** instead ([Databricks serverless limitations](https://docs.databricks.com/aws/en/compute/serverless/limitations.md)).
- **Spark Connect**: the UI belongs to the Spark server, not to your client, so open it on the server's host (or the platform's own monitoring page).
- **Finished applications**: use the Spark History Server, which rebuilds the UI from event logs.

## Common Mistakes

- **Guessing instead of looking.** If a job is slow, the Stages and SQL tabs show where the time went. Check them before changing settings.
- **Missing skew.** One task taking ten minutes while the rest take seconds means one partition holds most of the data. The task duration summary shows it instantly.
- **Reading the initial plan as the final one.** With AQE on, the plan you see before running isn't necessarily what runs. Look for `isFinalPlan=true` (or the final plan in the SQL tab).
- **Forgetting the UI disappears when the session stops.** Keep the session open while you investigate, or set up the History Server.

## Key Takeaways
- The Spark UI runs at `localhost:4040` (or the next free port) while a classic session is alive.
- Jobs → stages → tasks: actions create jobs, shuffles split jobs into stages, and each partition gets a task.
- With AQE, one action can run as several jobs, and the final plan can differ from the initial one.
- The SQL / DataFrame tab shows per-operator metrics and, since Spark 4.2, the initial and final AQE plans side by side.
- Databricks serverless has no Spark UI; use the query profile there.

## Practice

Use the `spark` session and the `df` of 10,000 purchases from this lesson.

**1. Count the purchases for `product_3` with an amount under 10,000, and find the job in the Jobs tab by giving it a job group first.**

<details><summary>Show answer</summary>

```python
sc.setJobGroup("practice1", "product_3 under 10k")
n = df.filter((col("product") == "product_3") & (col("amount") < 10000)).count()
print(n)
print(len(sc.statusTracker().getJobIdsForGroup("practice1")) > 0)
```

```
200
True
```

</details>

**2. Run a query that finds the maximum amount per product, then print its final plan and check it contains `AQEShuffleRead`.**

<details><summary>Show answer</summary>

```python
from pyspark.sql.functions import max as max_

top = df.groupBy("product").agg(max_("amount").alias("max_amount"))
top.collect()   # run it first so the final plan exists

plan = top._jdf.queryExecution().executedPlan().toString()
print("isFinalPlan=true" in plan, "AQEShuffleRead" in plan)
```

```
True True
```

`_jdf` reaches into the JVM object, which is fine for a quick check on a local session; in everyday work just call `top.explain()` and read it.

</details>

**3. Cache the `df`, run a count, and confirm Spark now reports it as cached (this is what the Storage tab shows).**

<details><summary>Show answer</summary>

```python
df.cache()
df.count()
print(df.is_cached, df.storageLevel)
```

```
True Disk Memory Deserialized 1x Replicated
```

Open the Storage tab and you'll see the cached DataFrame and how much memory it uses. Lesson 24 covers caching properly.

</details>

## Next Lesson
You now know what Spark is, when to use it, how to install it, how to create a session and how to watch it work. In the next module we dive into DataFrames, the data structure you'll use every day, starting with all the ways to create one.
