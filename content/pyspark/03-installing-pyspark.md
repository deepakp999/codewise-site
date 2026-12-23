---
title: "How to Set Up PySpark (Colab or Local Install)"
description: "Get PySpark 4.3 running in minutes with Google Colab, or install locally on Mac, Linux or Windows (via WSL2) with the right Python and Java versions."
order: 3
module: "getting-started"
module_title: "Getting Started"
tags: ["pyspark", "installation", "setup", "beginner", "java", "colab"]
prev_slug: "spark-vs-pandas"
next_slug: "first-sparksession"
---

# Setting Up PySpark

## What You'll Learn
- How to start using PySpark in a few minutes with Google Colab (no local install)
- What PySpark 4.3 needs: Python 3.11+ and Java 17 or 21
- How to install PySpark locally on Mac, Linux, or Windows (through WSL2)
- How to troubleshoot the most common installation errors

## What PySpark Needs

Every route below comes down to the same three things. These are the requirements for **PySpark 4.3.0**, the version `pip install pyspark` gives you today:

| Requirement | Version | Source |
|---|---|---|
| Python | **3.11 or newer** | [PySpark installation guide](https://spark.apache.org/docs/latest/api/python/getting_started/install.html) |
| Java | **17 or 21** (Java 25 also works; use 25.0.3 or later, as older 25 builds are deprecated) | [Spark 4.3 docs, Downloading](https://spark.apache.org/docs/latest/) |
| pandas + PyArrow | pandas ≥ 2.2 and below 3.0, PyArrow ≥ 18 (for DataFrame ↔ pandas work) | [PySpark installation guide](https://spark.apache.org/docs/latest/api/python/getting_started/install.html) |

If you're following an older tutorial: Python 3.9 and 3.10 no longer work with current PySpark, and Java 8 and 11 were dropped in Spark 4.0. The Spark 4.0 line itself reached end of support in November 2026 ([endoflife.date](https://endoflife.date/apache-spark)), so start on 4.3.

## Two Options — Pick One

**Option A: Google Colab (recommended for beginners)**
Runs in your browser. Free. Usually working in a few minutes.

**Option B: Local install**
Full control and works offline. Needs Python and Java set up. Takes 10–15 minutes.

Start with Colab. You can install locally later when you need it.

---

## Option A: Google Colab

Google Colab is a free online notebook environment. Lines that start with `!` run as shell commands in a Colab cell.

### Step 1: Open Colab

Go to [colab.research.google.com](https://colab.research.google.com) and create a new notebook.

### Step 2: Check Java and Python

Colab images change over time, so check before you install. In the first cell:

```python
# not-run: Colab cell (the ! lines are shell commands, not Python)
!java -version
!python --version
```

You need Java **17 or newer** and Python **3.11 or newer**. If `java` is missing or older than 17, install Java 17 in the same notebook and point Spark at it:

```python
# not-run: Colab cell (installs a system package with apt-get)
!apt-get install -y -qq openjdk-17-jdk-headless > /dev/null
import os
os.environ["JAVA_HOME"] = "/usr/lib/jvm/java-17-openjdk-amd64"
!java -version
```

### Step 3: Install PySpark

```python
# not-run: Colab cell (shell command)
!pip install -q "pyspark[sql]"
```

The `[sql]` part also installs pandas and PyArrow at the versions PySpark expects, which you'll use when converting between Spark and pandas.

### Step 4: Verify it works

In the next cell:

```python
from pyspark.sql import SparkSession

spark = SparkSession.builder.appName("ColabTest").getOrCreate()

data = [("Alice", 25), ("Bob", 30), ("Charlie", 35)]
df = spark.createDataFrame(data, ["name", "age"])
df.show()

print(f"PySpark version: {spark.version}")
```

### Expected Output
```
+-------+---+
|   name|age|
+-------+---+
|  Alice| 25|
|    Bob| 30|
|Charlie| 35|
+-------+---+

PySpark version: 4.3.0
```

You're ready. Every code example in this course runs in Colab: add the install cell at the top of each new notebook.

### Colab Limitations

Colab is great for learning but has limits:
- Idle sessions time out, and the runtime is reset now and then; re-run the install cell after a reset
- Free-tier memory is limited (check **Runtime → View resources**)
- Files in the runtime are deleted when it resets; save work to Google Drive
- For data much larger than the runtime's memory, use a local install or a managed Spark platform

---

## Option B: Local Install

### Windows users: use WSL2

On native Windows, writing files needs Hadoop's helper program `winutils.exe` and a `HADOOP_HOME` variable pointing at it ([Hadoop wiki: Windows problems](https://cwiki.apache.org/confluence/display/HADOOP2/WindowsProblems)), which trips up many beginners. The smoother route is **WSL2** (Windows Subsystem for Linux), which gives you a real Ubuntu terminal on Windows. In PowerShell opened as administrator:

```powershell
wsl --install
```

Restart, open the new **Ubuntu** app, and follow the **Linux** steps below inside it ([Microsoft: install WSL](https://learn.microsoft.com/en-us/windows/wsl/install)).

## Step 1: Check Your Python Version

Open a terminal and run:

```bash
python3 --version
```

### Expected Output
```
Python 3.13.18
```

Any version from 3.11 up is fine. If yours is older, install a newer Python from [python.org](https://www.python.org/downloads/) (or your system's package manager) before continuing.

## Step 2: Install Java

PySpark runs on the Java Virtual Machine (JVM) under the hood. You write Python, but Java must be installed. Spark 4.3 runs on Java 17, 21 or 25; this course uses 17 or 21.

### Check if Java Is Already Installed

```bash
java -version
```

### Expected Output (If Installed)
```
openjdk version "21.0.13.1" 2026-11-17
OpenJDK Runtime Environment (build 21.0.13.1+2-1-24.04.1-Ubuntu)
OpenJDK 64-Bit Server VM (build 21.0.13.1+2-1-24.04.1-Ubuntu, mixed mode, sharing)
```

Your exact build numbers will differ. If the first line says version 17 or 21, skip to Step 3. If you get "command not found" or an older version, install Java:

### Install Java on Mac

```bash
# Using Homebrew
brew install openjdk@17

# Add Java to your PATH (Apple Silicon path shown; Intel Macs use /usr/local/opt)
echo 'export PATH="/opt/homebrew/opt/openjdk@17/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc
```

### Install Java on Ubuntu / Linux / WSL2

```bash
sudo apt update
sudo apt install openjdk-17-jdk-headless

# Verify
java -version
```

### Set JAVA_HOME (If PySpark Can't Find Java Later)

The PySpark guide asks for Java 17 or later "with `JAVA_HOME` properly set". Some systems find Java on the `PATH` without it, but if PySpark complains, set it:

```bash
# Mac / Linux / WSL2 — add to ~/.bashrc or ~/.zshrc
export JAVA_HOME=$(dirname $(dirname $(readlink -f $(which java))))

# Verify
echo $JAVA_HOME
```

On a Mac, `export JAVA_HOME=$(/usr/libexec/java_home -v 17)` is the simplest form.

## Step 3: Install PySpark

Use a virtual environment so PySpark doesn't clash with other projects:

```bash
python3 -m venv spark-env
source spark-env/bin/activate
pip install "pyspark[sql]"
```

The download is big: the PySpark 4.3.0 package on [PyPI](https://pypi.org/project/pyspark/) is about 456 MB, because it bundles a complete local Spark engine. pip finishes with a `Successfully installed ...` line that lists `pyspark-4.3.0`.

What the options mean:

| Command | What you get |
|---|---|
| `pip install pyspark` | Spark plus its one required helper, py4j |
| `pip install "pyspark[sql]"` | Also pandas, PyArrow and NumPy, needed for `toPandas()`, pandas UDFs and Arrow transfer (recommended) |
| `pip install "pyspark[pandas_on_spark]"` | Everything for the pandas API on Spark |
| `pip install pyspark-client` | A small, pure-Python **Spark Connect** client with no bundled Spark and no Java, for talking to a remote Spark server only |

The quotes around `"pyspark[sql]"` stop shells such as zsh from treating the square brackets as a pattern.

## Step 4: Verify the Installation

Create a file called `test_spark.py` with this content:

```python
from pyspark.sql import SparkSession

# Create a Spark session
spark = SparkSession.builder.appName("InstallTest").getOrCreate()

# Create a simple DataFrame
data = [("Alice", 25), ("Bob", 30), ("Charlie", 35)]
df = spark.createDataFrame(data, ["name", "age"])

# Show the DataFrame
df.show()

# Print Spark version
print(f"PySpark version: {spark.version}")

# Clean up
spark.stop()
```

Run it:

```bash
python test_spark.py
```

### Expected Output
```
+-------+---+
|   name|age|
+-------+---+
|  Alice| 25|
|    Bob| 30|
|Charlie| 35|
+-------+---+

PySpark version: 4.3.0
```

Before the table you'll see a few log lines, for example `WARN NativeCodeLoader: Unable to load native-hadoop library for your platform`. Those warnings are normal and harmless on a laptop. Let's quiet them.

## Step 5: Reduce Log Noise

To hide the warnings for a session, set the log level in code right after creating it:

```python
from pyspark.sql import SparkSession

spark = SparkSession.builder.appName("QuietLogs").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")   # only show errors from now on
print("Log level set")
```

### Expected Output
```
Log level set
```

This course uses `setLogLevel("ERROR")` in most lessons. It works for local sessions like yours. It does **not** work on Spark Connect or Databricks serverless, where `spark.sparkContext` isn't available (Lesson 4 explains why).

You don't need a permanent change: local PySpark already starts at the `WARN` level (the start-up message says `Setting default log level to "WARN"`), and `ERROR` just hides the warnings too.

## Troubleshooting Common Errors

### "Java gateway process exited before sending its port number"

PySpark couldn't start Java. Almost always Java is missing, too old, or `JAVA_HOME` points to the wrong place.

Fix:
```bash
# Is Java on the PATH, and is it 17 or newer?
java -version

# If yes but PySpark still fails, set JAVA_HOME explicitly
export JAVA_HOME=$(dirname $(dirname $(readlink -f $(which java))))
```

### "UnsupportedClassVersionError" or errors mentioning "class file version"

You're running Java 8 or 11. Spark 4 needs Java 17 or newer. Install Java 17 or 21 and make sure `java -version` shows it.

### pip says "No matching distribution found for pyspark" or installs an old version

Your Python is older than 3.11, so pip can't use the current release (or falls back to an old one). Check `python3 --version` and upgrade Python.

### "ModuleNotFoundError: No module named 'pyspark'"

You installed PySpark in a different Python environment than the one you're running.

Fix:
```bash
# Make sure pip and python point to the same installation
which python
which pip

# Or use python -m pip to be safe
python -m pip install "pyspark[sql]"
```

### "PySparkImportError: [PACKAGE_NOT_INSTALLED] pandas >= 2.2.0 must be installed"

You installed plain `pyspark` and then called something that needs pandas or PyArrow, such as `toPandas()`. Install the extras: `pip install "pyspark[sql]"`.

## Common Mistakes

- **Following an old tutorial's versions.** Many posts still say Python 3.8+ and Java 8 or 11. Current PySpark needs Python 3.11+ and Java 17+. Check the [installation guide](https://spark.apache.org/docs/latest/api/python/getting_started/install.html) for the version you install.
- **Forgetting to restart the terminal after setting environment variables.** After adding `JAVA_HOME` or changing `PATH`, open a new terminal (or run `source ~/.zshrc`) for the change to take effect.
- **Trying to raise memory after the session has started.** If you hit `OutOfMemoryError` on larger practice data, set the driver memory when the session is *first* created. In a notebook, restart the kernel first, because `getOrCreate()` returns the existing session and ignores the new setting:
    ```python
    spark = SparkSession.builder \
        .appName("MyApp") \
        .config("spark.driver.memory", "4g") \
        .getOrCreate()
    ```

## Key Takeaways

- PySpark 4.3 needs Python 3.11+ and Java 17 or 21 (25 also works).
- Install with `pip install "pyspark[sql]"`; it includes a complete local Spark engine plus pandas and PyArrow.
- On Colab, check `!java -version` first and install Java 17 if needed. On Windows, use WSL2.
- Most install problems are Java: missing, too old, or `JAVA_HOME` wrong.
- `setLogLevel("ERROR")` quiets local sessions, but isn't available on Spark Connect or Databricks serverless.

## Practice

Use the `spark` session from Step 5.

**1. Print the Spark version and the Python version your session is using.**

<details><summary>Show answer</summary>

```python
import sys
print("Spark:", spark.version)
print("Python 3.11+?", sys.version_info >= (3, 11))
```

```
Spark: 4.3.0
Python 3.11+? True
```

</details>

**2. Check that PyArrow and pandas are installed at the versions PySpark needs (pandas 2.2 or newer but below 3.0, PyArrow ≥ 18).**

<details><summary>Show answer</summary>

```python
import pandas, pyarrow
pv = tuple(int(x) for x in pandas.__version__.split(".")[:2])
print("pandas 2.2 to 2.x:", (2, 2) <= pv < (3, 0))
print("pyarrow >= 18:", int(pyarrow.__version__.split(".")[0]) >= 18)
```

```
pandas 2.2 to 2.x: True
pyarrow >= 18: True
```

If either line says `False` (or the import fails), run `pip install "pyspark[sql]"`.

</details>

**3. Create a DataFrame of three cities with their populations in millions (rough example figures, not a statistic), and convert it to pandas to prove the Arrow path works.**

<details><summary>Show answer</summary>

```python
cities = spark.createDataFrame(
    [("Mumbai", 12.4), ("Delhi", 11.0), ("Bangalore", 8.4)],
    ["city", "population_m"],
)
print(cities.toPandas())
```

```
        city  population_m
0     Mumbai          12.4
1      Delhi          11.0
2  Bangalore           8.4
```

</details>

## Next Lesson

PySpark is installed and running. In **Lesson 4: Your First SparkSession**, we'll look at what a SparkSession actually is, how to configure it, and how Spark Connect changes things.
