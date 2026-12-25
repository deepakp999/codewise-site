---
title: "Your First SparkSession"
description: "Create and configure your first SparkSession. Understand the session lifecycle, which settings can change at runtime, and how Spark Connect sessions differ."
order: 4
module: "getting-started"
module_title: "Getting Started"
tags: ["pyspark", "sparksession", "basics", "spark connect"]
prev_slug: "installing-pyspark"
next_slug: "understanding-spark-ui"
---

# Your First SparkSession

## What You'll Learn
- What a SparkSession is and why every program needs one
- How to create and configure a session with the builder
- Which settings you can change while a session runs, and which you can't
- The session lifecycle: create → use → stop
- What changes when you connect with Spark Connect

## What is a SparkSession?

The SparkSession is your **entry point to Spark**. Every PySpark program starts by creating one. Think of it as opening a connection to the Spark engine: you use it to create DataFrames, read files, run SQL and change settings.

Before Spark 2.0 you juggled several objects (`SparkContext`, `SQLContext`, `HiveContext`). SparkSession replaced them with one object. In a classic local session, the older `SparkContext` still exists underneath as `spark.sparkContext`; `SQLContext` and `HiveContext` are legacy and you won't need them.

```mermaid
graph TD
    A[SparkSession: your entry point] --> B[DataFrames, SQL, reading and writing]
    A --> C[spark.conf: runtime settings]
    A --> D["spark.sparkContext (classic sessions only)"]
    E["SQLContext / HiveContext (legacy, replaced by SparkSession)"] -.-> A
    style A fill:#4A90D9,color:#fff
```

## Creating a SparkSession

The simplest way:

```python
from pyspark.sql import SparkSession

spark = SparkSession.builder \
    .appName("MyFirstApp") \
    .getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

print(f"Spark version: {spark.version}")
print(f"App name: {spark.sparkContext.appName}")
```

### Expected Output
```
Spark version: 4.3.0
App name: MyFirstApp
```

> **Note:** `spark.sparkContext.setLogLevel("ERROR")`, used in most lessons to hide warnings, only works on classic sessions like this one. On Spark Connect and Databricks serverless there is no `sparkContext`, so leave that line out there.

## getOrCreate() Returns the Existing Session

`getOrCreate()` returns the **session that's already running**, if there is one, and only creates a new one when there isn't:

```python
# Second call: returns the SAME session, so the new appName is ignored
spark2 = SparkSession.builder.appName("App2").getOrCreate()

print(spark is spark2)
print(spark2.sparkContext.appName)
```

### Expected Output
```
True
MyFirstApp
```

This is handy in notebooks (re-running a cell doesn't start a second Spark), but it surprises people: settings you pass to the builder are **not** applied to a session that already exists.

## Runtime Settings vs Start-up Settings

Spark settings come in two kinds:

- **Runtime SQL settings** (most `spark.sql.*` keys) can be read and changed on a running session with `spark.conf`.
- **Start-up settings** such as `spark.driver.memory` or `spark.executor.memory` size the JVM and executors. They only take effect when the session is first created. Changing them later doesn't work.

```python
# Read the current value of a runtime setting
print(spark.conf.get("spark.sql.shuffle.partitions"))

# Change it for this session
spark.conf.set("spark.sql.shuffle.partitions", "4")
print(spark.conf.get("spark.sql.shuffle.partitions"))

# Two Spark 4 defaults worth knowing
print("ANSI mode:", spark.conf.get("spark.sql.ansi.enabled"))
print("Adaptive query execution:", spark.conf.get("spark.sql.adaptive.enabled"))
```

### Expected Output
```
200
4
ANSI mode: true
Adaptive query execution: true
```

Now try to change a start-up setting on the running session:

```python
try:
    spark.conf.set("spark.executor.memory", "4g")
except Exception as e:
    print(type(e).__name__, str(e).splitlines()[0])
```

### Expected Output
```
AnalysisException [CANNOT_MODIFY_CONFIG] Cannot modify the value of the Spark config: "spark.executor.memory".
```

Spark refuses, because executor memory is fixed when the session starts. Set it in the builder before the first `getOrCreate()`, or with `spark-submit --conf` on a cluster.

The default of 200 shuffle partitions is a starting point; adaptive query execution (AQE, on by default) merges small partitions at run time, which you'll see in Lesson 19. On tiny laptop data, `4` keeps plans and the Spark UI easier to read.

## Stopping a SparkSession

Stop your session when you're done:

```python
spark.stop()
```

This releases memory, ports and threads, and shuts down the Spark UI. In a script, put it at the end. In a notebook, stop it when you've finished experimenting, or when you need to restart with different start-up settings.

## The Builder Pattern

With the old session stopped, the next `getOrCreate()` creates a fresh one, so every builder setting is applied. You chain settings before creating it:

```python
spark = SparkSession.builder \
    .appName("ConfiguredApp") \
    .master("local[*]") \
    .config("spark.sql.shuffle.partitions", "4") \
    .config("spark.driver.memory", "2g") \
    .config("spark.ui.showConsoleProgress", "false") \
    .getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

print(spark.sparkContext.appName)
print(spark.conf.get("spark.driver.memory"))
print(spark.conf.get("spark.sql.shuffle.partitions"))
```

### Expected Output
```
ConfiguredApp
2g
4
```

### Key Configuration Options

| Config | What it does | Good value for learning |
|--------|-------------|--------------|
| `appName` | Names your app (shows in the Spark UI) | Always set this |
| `master` | Where to run (see below) | `local[*]` |
| `spark.driver.memory` | Memory for the driver (start-up setting) | `2g`–`4g` |
| `spark.sql.shuffle.partitions` | Starting number of partitions after a shuffle | `4` on a laptop; leave the default on a cluster and let AQE tune it |
| `spark.ui.showConsoleProgress` | Show progress bars in the console | `false` to reduce noise |

### The `master` Setting

The `master` URL tells a classic session where to run:

| Value | Meaning |
|---|---|
| `local[*]` | Run locally, using all CPU cores |
| `local[4]` | Run locally with exactly 4 worker threads |
| `local[1]` | Single thread, handy for debugging |
| `yarn`, `k8s://...`, `spark://host:7077` | A cluster. In production this is set by `spark-submit` or the platform, not in your code |

For learning, use `local[*]`.

## Separate Sessions on One Engine: newSession()

If you need a second session with its own settings and temporary views, but sharing the same Spark engine, use `newSession()`:

```python
other = spark.newSession()
other.conf.set("spark.sql.shuffle.partitions", "8")

print(spark.conf.get("spark.sql.shuffle.partitions"))
print(other.conf.get("spark.sql.shuffle.partitions"))
print(spark.sparkContext is other.sparkContext)
```

### Expected Output
```
4
8
True
```

## Spark Connect: Sessions on a Remote Server

Everything above is a **classic** session: your Python process starts a JVM and runs Spark itself. With **Spark Connect** (added in Spark 3.4), your program is only a client. It sends query plans over the network to a Spark server and gets results back ([Spark Connect overview](https://spark.apache.org/docs/latest/spark-connect-overview.html)). Databricks serverless compute supports only Spark Connect APIs ([Databricks serverless limitations](https://docs.databricks.com/aws/en/compute/serverless/limitations.md)).

You create a Connect session with `.remote()` instead of `.master()`:

```python
# not-run: needs a running Spark Connect server (and pip install "pyspark[connect]")
from pyspark.sql import SparkSession

spark = SparkSession.builder.remote("sc://localhost:15002").getOrCreate()
spark.range(5).show()
```

What changes for you:

- **DataFrames and SQL work the same.** Almost all the code in this course runs unchanged.
- **No `spark.sparkContext` and no RDDs.** The Connect client has no access to the SparkContext, so `spark.sparkContext.setLogLevel(...)` and anything built on RDDs won't work.
- **Errors can appear later.** A classic session checks column names as soon as you write a transformation. Connect defers that check until the plan goes to the server (on an action, or when you ask for `df.columns` or `df.schema`), so a typo may only fail at `show()` ([Spark Connect vs Classic](https://spark.apache.org/docs/latest/spark-connect-gotchas.html)).
- **Start-up settings belong to the server.** Memory and cluster settings are set where the server is started, not in your client code.

To try it locally, the Spark docs show how to start a server with `./sbin/start-connect-server.sh` from a Spark download and connect to `sc://localhost`.

## A Complete Example

Here's a full program that creates a session and does some work. Because `getOrCreate()` would hand back the `ConfiguredApp` session that's still running, stop it first so the program starts fresh:

```python
spark.stop()
```

```python
from pyspark.sql import SparkSession

# 1. Create the session
spark = SparkSession.builder \
    .appName("EmployeeAnalysis") \
    .master("local[*]") \
    .config("spark.sql.shuffle.partitions", "4") \
    .getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

# 2. Create sample data (the course's seven employees, used again from Lesson 6 on)
employees = [
    ("Alice", "Engineering", 120000),
    ("Bob", "Marketing", 95000),
    ("Charlie", "Engineering", 130000),
    ("Diana", "Sales", 88000),
    ("Eve", "Marketing", 92000),
    ("Frank", "Engineering", 145000),
    ("Grace", "Sales", 97000),
]

df = spark.createDataFrame(employees, ["name", "department", "salary"])

# 3. Analyze
print("All employees:")
df.show()

print("Average salary by department:")
df.groupBy("department").avg("salary").orderBy("department").show()
```

### Expected Output
```
All employees:
+-------+-----------+------+
|   name| department|salary|
+-------+-----------+------+
|  Alice|Engineering|120000|
|    Bob|  Marketing| 95000|
|Charlie|Engineering|130000|
|  Diana|      Sales| 88000|
|    Eve|  Marketing| 92000|
|  Frank|Engineering|145000|
|  Grace|      Sales| 97000|
+-------+-----------+------+

Average salary by department:
+-----------+------------------+
| department|       avg(salary)|
+-----------+------------------+
|Engineering|131666.66666666666|
|  Marketing|           93500.0|
|      Sales|           92500.0|
+-----------+------------------+
```

The program would normally end with `spark.stop()`; we keep the session open here for the practice exercises.

## Common Mistakes

- **Expecting the builder to change a running session.** `getOrCreate()` hands back the existing session, so new start-up settings (like `spark.driver.memory`) are ignored. Stop the session (or restart the notebook kernel) first.
- **Hard-coding `master` in production code.** The cluster manager or platform sets it. Use `.master("local[*]")` only for local development.
- **Using `spark.sparkContext` in code meant for Spark Connect or serverless platforms.** It isn't available there. Stick to DataFrame, SQL and `spark.conf` APIs if your code has to run in both places.
- **Not calling `spark.stop()` in scripts.** The JVM and its ports stay busy until your process ends.

## Key Takeaways
- SparkSession is the single entry point to Spark; `SQLContext` and `HiveContext` are legacy.
- `getOrCreate()` reuses an existing session and ignores new builder settings for it.
- Runtime `spark.sql.*` settings change with `spark.conf.set`; start-up settings such as memory must be set before the session starts.
- ANSI mode and AQE are both on by default in Spark 4.
- Spark Connect sessions (`.remote("sc://...")`) run the same DataFrame code but have no SparkContext, so `setLogLevel` and RDDs aren't available.

## Practice

Use the `spark` session and `df` from the complete example.

**1. Show the highest salary in each department.**

<details><summary>Show answer</summary>

```python
df.groupBy("department").max("salary").orderBy("department").show()
```

```
+-----------+-----------+
| department|max(salary)|
+-----------+-----------+
|Engineering|     145000|
|  Marketing|      95000|
|      Sales|      97000|
+-----------+-----------+
```

</details>

**2. Print the app name and the current value of `spark.sql.shuffle.partitions`.**

<details><summary>Show answer</summary>

```python
print(spark.sparkContext.appName)
print(spark.conf.get("spark.sql.shuffle.partitions"))
```

```
EmployeeAnalysis
4
```

</details>

**3. Create a second session with `newSession()`, set its shuffle partitions to 2, and show that the original session still says 4.**

<details><summary>Show answer</summary>

```python
s2 = spark.newSession()
s2.conf.set("spark.sql.shuffle.partitions", "2")
print(s2.conf.get("spark.sql.shuffle.partitions"), spark.conf.get("spark.sql.shuffle.partitions"))
```

```
2 4
```

</details>

## Next Lesson
Your session started a web UI at `localhost:4040`. Next, we'll use it to see what Spark is doing and why a job is slow.
