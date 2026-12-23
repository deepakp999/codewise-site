---
title: "PySpark Joins — Inner, Left, Right, Anti, and Cross"
description: "Master all PySpark join types with clear examples and real output. Learn when to use each join type, how to handle duplicate column names, and when joins shuffle."
order: 15
module: "spark-sql"
module_title: "Spark SQL"
tags: ["pyspark", "join", "left join", "inner join", "anti join", "beginner"]
prev_slug: "temp-views"
next_slug: "subqueries-and-ctes"
---

# Joins — Inner, Left, Right, Anti, and Cross

## What You'll Learn
- How joins work conceptually and in PySpark code
- The join types (inner, left, right, full, anti, cross) and when to use each
- How to join using both the DataFrame API and SQL
- How to handle duplicate column names after joins
- When joins shuffle data, and when they don't (a preview of Module 4)

## Setup: Two Related Tables

Joins need two tables that share a key. Here is a small shop: orders, and the customers who placed them. The same five customers come back in Lesson 16, with a longer orders table.

```python
from pyspark.sql import SparkSession
from pyspark.sql.functions import col

spark = SparkSession.builder.appName("Joins").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

# Orders table
orders_data = [
    (1, 101, "laptop", 999.99),
    (2, 102, "phone", 699.99),
    (3, 101, "tablet", 449.99),
    (4, 103, "laptop", 999.99),
    (5, 104, "keyboard", 79.99),
    (6, 999, "mouse", 29.99),   # customer_id 999 doesn't exist in customers
]
orders = spark.createDataFrame(orders_data, ["order_id", "customer_id", "product", "amount"])

# Customers table
customers_data = [
    (101, "Alice", "Mumbai"),
    (102, "Bob", "Delhi"),
    (103, "Charlie", "Bangalore"),
    (104, "Diana", "Chennai"),
    (105, "Eve", "Pune"),         # Eve has no orders
]
customers = spark.createDataFrame(customers_data, ["customer_id", "name", "city"])

orders.show()
customers.show()
```

### Expected Output
```
+--------+-----------+--------+------+
|order_id|customer_id| product|amount|
+--------+-----------+--------+------+
|       1|        101|  laptop|999.99|
|       2|        102|   phone|699.99|
|       3|        101|  tablet|449.99|
|       4|        103|  laptop|999.99|
|       5|        104|keyboard| 79.99|
|       6|        999|   mouse| 29.99|
+--------+-----------+--------+------+

+-----------+-------+---------+
|customer_id|   name|     city|
+-----------+-------+---------+
|        101|  Alice|   Mumbai|
|        102|    Bob|    Delhi|
|        103|Charlie|Bangalore|
|        104|  Diana|  Chennai|
|        105|    Eve|     Pune|
+-----------+-------+---------+
```

Notice: Order 6 has `customer_id=999` (no matching customer), and Eve (`customer_id=105`) has no orders. These edge cases show how the join types handle mismatches.

Join results come back in no guaranteed order, so the examples below end with `orderBy` to make the output repeatable.

## Inner Join (Default)

Returns only rows that have a match in **both** tables.

```python
# DataFrame API
inner = orders.join(customers, on="customer_id", how="inner")
inner.orderBy("order_id").show()
```

### Expected Output
```
+-----------+--------+--------+------+-------+---------+
|customer_id|order_id| product|amount|   name|     city|
+-----------+--------+--------+------+-------+---------+
|        101|       1|  laptop|999.99|  Alice|   Mumbai|
|        102|       2|   phone|699.99|    Bob|    Delhi|
|        101|       3|  tablet|449.99|  Alice|   Mumbai|
|        103|       4|  laptop|999.99|Charlie|Bangalore|
|        104|       5|keyboard| 79.99|  Diana|  Chennai|
+-----------+--------+--------+------+-------+---------+
```

Order 6 (customer 999) is gone: no matching customer. Eve is gone: no matching order. An inner join only keeps matches. With `on="customer_id"`, the key appears once, as the first column.

The same join in SQL:

```python
orders.createOrReplaceTempView("orders")
customers.createOrReplaceTempView("customers")

spark.sql("""
    SELECT o.order_id, c.name, o.product, o.amount, c.city
    FROM orders o
    INNER JOIN customers c ON o.customer_id = c.customer_id
    ORDER BY o.order_id
""").show()
```

### Expected Output
```
+--------+-------+--------+------+---------+
|order_id|   name| product|amount|     city|
+--------+-------+--------+------+---------+
|       1|  Alice|  laptop|999.99|   Mumbai|
|       2|    Bob|   phone|699.99|    Delhi|
|       3|  Alice|  tablet|449.99|   Mumbai|
|       4|Charlie|  laptop|999.99|Bangalore|
|       5|  Diana|keyboard| 79.99|  Chennai|
+--------+-------+--------+------+---------+
```

## Left Join (Left Outer)

Returns all rows from the **left** table, plus matching rows from the right. Where there's no match, the right-side columns are `NULL`.

```python
left = orders.join(customers, on="customer_id", how="left")
left.orderBy("order_id").show()
```

### Expected Output
```
+-----------+--------+--------+------+-------+---------+
|customer_id|order_id| product|amount|   name|     city|
+-----------+--------+--------+------+-------+---------+
|        101|       1|  laptop|999.99|  Alice|   Mumbai|
|        102|       2|   phone|699.99|    Bob|    Delhi|
|        101|       3|  tablet|449.99|  Alice|   Mumbai|
|        103|       4|  laptop|999.99|Charlie|Bangalore|
|        104|       5|keyboard| 79.99|  Diana|  Chennai|
|        999|       6|   mouse| 29.99|   NULL|     NULL|
+-----------+--------+--------+------+-------+---------+
```

Order 6 is kept (it's in the left table) but `name` and `city` are `NULL`. Eve still doesn't appear: she's not in the left table (orders).

**Use this when:** you want all records from your main table, with optional details from a lookup table.

## Right Join (Right Outer)

Returns all rows from the **right** table, plus matching rows from the left.

```python
right = orders.join(customers, on="customer_id", how="right")
right.orderBy("customer_id", "order_id").show()
```

### Expected Output
```
+-----------+--------+--------+------+-------+---------+
|customer_id|order_id| product|amount|   name|     city|
+-----------+--------+--------+------+-------+---------+
|        101|       1|  laptop|999.99|  Alice|   Mumbai|
|        101|       3|  tablet|449.99|  Alice|   Mumbai|
|        102|       2|   phone|699.99|    Bob|    Delhi|
|        103|       4|  laptop|999.99|Charlie|Bangalore|
|        104|       5|keyboard| 79.99|  Diana|  Chennai|
|        105|    NULL|    NULL|  NULL|    Eve|     Pune|
+-----------+--------+--------+------+-------+---------+
```

Now Eve appears (she's in the right table) with `NULL` order fields. Order 6 is gone: customer 999 isn't in the right table.

**In practice:** right joins are rare. You can always swap the tables and use a left join, which most people find easier to read.

## Full Outer Join

Returns all rows from **both** tables, with `NULL` on whichever side has no match.

```python
full = orders.join(customers, on="customer_id", how="full")
full.orderBy("customer_id", "order_id").show()
```

### Expected Output
```
+-----------+--------+--------+------+-------+---------+
|customer_id|order_id| product|amount|   name|     city|
+-----------+--------+--------+------+-------+---------+
|        101|       1|  laptop|999.99|  Alice|   Mumbai|
|        101|       3|  tablet|449.99|  Alice|   Mumbai|
|        102|       2|   phone|699.99|    Bob|    Delhi|
|        103|       4|  laptop|999.99|Charlie|Bangalore|
|        104|       5|keyboard| 79.99|  Diana|  Chennai|
|        105|    NULL|    NULL|  NULL|    Eve|     Pune|
|        999|       6|   mouse| 29.99|   NULL|     NULL|
+-----------+--------+--------+------+-------+---------+
```

Both Order 6 (no customer) and Eve (no orders) appear.

## Anti Join (Left Anti)

Returns rows from the left table that have **no match** in the right table. Very useful for finding missing data.

```python
# Orders with no matching customer
orphan_orders = orders.join(customers, on="customer_id", how="left_anti")
orphan_orders.show()

# Customers with no orders
inactive_customers = customers.join(orders, on="customer_id", how="left_anti")
inactive_customers.show()
```

### Expected Output
```
+-----------+--------+-------+------+
|customer_id|order_id|product|amount|
+-----------+--------+-------+------+
|        999|       6|  mouse| 29.99|
+-----------+--------+-------+------+

+-----------+----+----+
|customer_id|name|city|
+-----------+----+----+
|        105| Eve|Pune|
+-----------+----+----+
```

An anti join only returns the left table's columns. Its opposite, `how="left_semi"`, returns the left rows that **do** have a match, also without adding any right-side columns.

**Use this when:** finding orphan records, checking referential integrity, or finding customers who haven't ordered.

## Cross Join

Produces every combination of rows from both tables. Use with extreme caution.

```python
# 6 orders × 5 customers = 30 rows
cross = orders.crossJoin(customers)
print(f"Cross join rows: {cross.count()}")
```

### Expected Output
```
Cross join rows: 30
```

**Use this when:** you genuinely need all combinations (for example every store × every day for a calendar). Most of the time a cross join is a mistake that multiplies your row count.

## Joining on Multiple Columns

Pass a list to `on` when a match needs more than one column. Here a promotion applies to a specific customer *and* product:

```python
promos = spark.createDataFrame(
    [(101, "laptop", 0.10), (103, "laptop", 0.05), (102, "tablet", 0.20)],
    ["customer_id", "product", "discount"],
)

orders.join(promos, on=["customer_id", "product"], how="left") \
    .orderBy("order_id").show()
```

### Expected Output
```
+-----------+--------+--------+------+--------+
|customer_id| product|order_id|amount|discount|
+-----------+--------+--------+------+--------+
|        101|  laptop|       1|999.99|     0.1|
|        102|   phone|       2|699.99|    NULL|
|        101|  tablet|       3|449.99|    NULL|
|        103|  laptop|       4|999.99|    0.05|
|        104|keyboard|       5| 79.99|    NULL|
|        999|   mouse|       6| 29.99|    NULL|
+-----------+--------+--------+------+--------+
```

Only orders 1 and 4 match on both columns. Bob's promo is for a tablet, but he bought a phone, so order 2 gets `NULL`.

## Joining on Different Column Names

When the key has a different name on each side, pass a condition instead of a name, then drop the copy you don't need:

```python
clients = customers.withColumnRenamed("customer_id", "client_id")

orders.join(clients, orders["customer_id"] == clients["client_id"], how="inner") \
    .drop("client_id") \
    .orderBy("order_id").show()
```

### Expected Output
```
+--------+-----------+--------+------+-------+---------+
|order_id|customer_id| product|amount|   name|     city|
+--------+-----------+--------+------+-------+---------+
|       1|        101|  laptop|999.99|  Alice|   Mumbai|
|       2|        102|   phone|699.99|    Bob|    Delhi|
|       3|        101|  tablet|449.99|  Alice|   Mumbai|
|       4|        103|  laptop|999.99|Charlie|Bangalore|
|       5|        104|keyboard| 79.99|  Diana|  Chennai|
+--------+-----------+--------+------+-------+---------+
```

## Duplicate Column Names After a Join

`on="customer_id"` keeps one copy of the **key**. It does nothing about other columns that happen to share a name. Suppose each customer has an account manager, and that table also calls its column `name`:

```python
managers = spark.createDataFrame(
    [(101, "Ravi"), (102, "Meera"), (103, "Ravi"), (104, "Sana")],
    ["customer_id", "name"],
)

joined = customers.join(managers, on="customer_id")
print(joined.columns)

try:
    joined.select("name").show()
except Exception as e:
    print(type(e).__name__, e.getCondition())
```

### Expected Output
```
['customer_id', 'name', 'city', 'name']
AnalysisException AMBIGUOUS_REFERENCE
```

Two `name` columns, and Spark can't tell which one you mean. Two ways out:

```python
# 1. Rename before joining (clearest)
customers.join(managers.withColumnRenamed("name", "manager"), on="customer_id") \
    .orderBy("customer_id").show()

# 2. Alias each DataFrame and pick columns through the alias
c, m = customers.alias("c"), managers.alias("m")
c.join(m, on="customer_id") \
    .select("customer_id", col("c.name").alias("customer"), col("m.name").alias("manager")) \
    .orderBy("customer_id").show()
```

### Expected Output
```
+-----------+-------+---------+-------+
|customer_id|   name|     city|manager|
+-----------+-------+---------+-------+
|        101|  Alice|   Mumbai|   Ravi|
|        102|    Bob|    Delhi|  Meera|
|        103|Charlie|Bangalore|   Ravi|
|        104|  Diana|  Chennai|   Sana|
+-----------+-------+---------+-------+

+-----------+--------+-------+
|customer_id|customer|manager|
+-----------+--------+-------+
|        101|   Alice|   Ravi|
|        102|     Bob|  Meera|
|        103| Charlie|   Ravi|
|        104|   Diana|   Sana|
+-----------+--------+-------+
```

## Do Joins Shuffle?

To join two big tables, Spark usually **shuffles** both of them: rows with the same key are sent over the network to the same executor, then matched (a *sort-merge join*). On large tables, that's the expensive part of the job.

There's an important exception. If one side is small, Spark can copy it whole to every executor and skip the shuffle of the big side: a **broadcast join**. According to the [performance tuning guide](https://spark.apache.org/docs/latest/sql-performance-tuning.html), Spark does this automatically when it knows a table is under `spark.sql.autoBroadcastJoinThreshold` (10 MB by default), and Adaptive Query Execution (on by default since Spark 3.2) can switch a sort-merge join to a broadcast join at runtime once it sees the real sizes. You can also ask for it with `broadcast(df)` or a `/*+ BROADCAST */` hint. Lessons 20 and 25 go deeper.

## Common Mistakes

- **Expecting `on=` to fix every duplicate name.** It merges the key column only. Rename or alias other same-named columns.
- **Joining with a condition and keeping both keys.** `orders["customer_id"] == customers["customer_id"]` keeps both `customer_id` columns. Use `on="customer_id"` when the names match, or `.drop()` one side.
- **Accidental cross joins.** `orders.join(customers)` with no `on` gives every combination: 6 × 5 = 30 rows instead of 5. Always pass the key.
- **Using inner join when you need left join.** An inner join silently drops rows without a match. If 10 of a million orders have unknown customers, they vanish without a warning. Use a left join and count the `NULL`s, or run a `left_anti` join to list them.
- **Assuming every join is expensive.** Joining a big table to a small lookup table can be broadcast and skip the shuffle. Joining two big tables is the costly case.

## Practice

These use `orders`, `customers` and `promos` from the lesson.

**1.** List every customer with their number of orders, including customers with zero orders. Sort by customer_id.

<details><summary>Show answer</summary>

```python
from pyspark.sql import functions as F

customers.join(orders, on="customer_id", how="left") \
    .groupBy("customer_id", "name") \
    .agg(F.count("order_id").alias("orders")) \
    .orderBy("customer_id").show()
```

```
+-----------+-------+------+
|customer_id|   name|orders|
+-----------+-------+------+
|        101|  Alice|     2|
|        102|    Bob|     1|
|        103|Charlie|     1|
|        104|  Diana|     1|
|        105|    Eve|     0|
+-----------+-------+------+
```

`F.count("order_id")` counts non-null values, so Eve's joined row (with a `NULL` order_id) counts as 0. `F.count("*")` would wrongly give her 1.

</details>

**2.** Show the customers who placed at least one laptop order, with no order columns in the result.

<details><summary>Show answer</summary>

```python
laptop_orders = orders.filter(col("product") == "laptop")
customers.join(laptop_orders, on="customer_id", how="left_semi") \
    .orderBy("customer_id").show()
```

```
+-----------+-------+---------+
|customer_id|   name|     city|
+-----------+-------+---------+
|        101|  Alice|   Mumbai|
|        103|Charlie|Bangalore|
+-----------+-------+---------+
```

A semi join keeps each matching customer once, even if they had several laptop orders.

</details>

**3.** Compute each order's price after its promo discount (no promo means no discount), with the customer's name. Round to 2 decimals and sort by order_id. Skip orders with unknown customers.

<details><summary>Show answer</summary>

```python
orders.join(customers, on="customer_id", how="inner") \
    .join(promos, on=["customer_id", "product"], how="left") \
    .withColumn("final_amount",
                F.round(col("amount") * (1 - F.coalesce(col("discount"), F.lit(0.0))), 2)) \
    .select("order_id", "name", "product", "amount", "final_amount") \
    .orderBy("order_id").show()
```

```
+--------+-------+--------+------+------------+
|order_id|   name| product|amount|final_amount|
+--------+-------+--------+------+------------+
|       1|  Alice|  laptop|999.99|      899.99|
|       2|    Bob|   phone|699.99|      699.99|
|       3|  Alice|  tablet|449.99|      449.99|
|       4|Charlie|  laptop|999.99|      949.99|
|       5|  Diana|keyboard| 79.99|       79.99|
+--------+-------+--------+------+------------+
```

</details>

## Key Takeaways

- **Inner join**: only matching rows. **Left join**: all left rows plus matches. **Right join**: rare; swap and use left. **Full outer**: everything from both sides.
- **Anti join**: left rows with no match (find orphans). **Semi join**: left rows with a match, no right columns.
- **Cross join**: every combination. Use sparingly and on purpose.
- `on="key"` merges the key column only; rename or alias other duplicate names.
- Large-to-large joins shuffle both sides; a small table can be broadcast instead, automatically or with a hint.

## Next Lesson

SQL gets more powerful with subqueries and CTEs. In **Lesson 16: Subqueries and CTEs in Spark SQL**, we'll write nested queries and use Common Table Expressions for multi-step analysis.
