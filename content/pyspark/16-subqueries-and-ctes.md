---
title: "Subqueries and CTEs in Spark SQL"
description: "Write complex Spark SQL queries using subqueries, Common Table Expressions (WITH clause), and correlated subqueries with practical examples and real output."
order: 16
module: "spark-sql"
module_title: "Spark SQL"
tags: ["pyspark", "subquery", "cte", "with clause", "spark sql", "intermediate"]
prev_slug: "joins"
next_slug: "udfs"
---

# Subqueries and CTEs in Spark SQL

## What You'll Learn
- How to use subqueries in WHERE, FROM, and SELECT clauses
- How correlated subqueries and `EXISTS` work, and why `NOT IN` is risky with nulls
- How to write readable queries with CTEs (WITH clause)
- When to use subqueries vs CTEs vs multiple views

## Setup

```python
from pyspark.sql import SparkSession

spark = SparkSession.builder.appName("SubqueriesCTEs").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

orders_data = [
    (1, 101, "laptop", 999.99, "2024-01-15"),
    (2, 102, "phone", 699.99, "2024-01-16"),
    (3, 101, "tablet", 449.99, "2024-01-17"),
    (4, 103, "laptop", 999.99, "2024-02-01"),
    (5, 104, "keyboard", 79.99, "2024-02-05"),
    (6, 101, "mouse", 29.99, "2024-02-10"),
    (7, 102, "laptop", 999.99, "2024-03-01"),
    (8, 105, "phone", 699.99, "2024-03-15"),
]
orders = spark.createDataFrame(orders_data, ["order_id", "customer_id", "product", "amount", "order_date"])
orders.createOrReplaceTempView("orders")

customers_data = [
    (101, "Alice", "Mumbai"),
    (102, "Bob", "Delhi"),
    (103, "Charlie", "Bangalore"),
    (104, "Diana", "Chennai"),
    (105, "Eve", "Pune"),
]
customers = spark.createDataFrame(customers_data, ["customer_id", "name", "city"])
customers.createOrReplaceTempView("customers")
```

The average order here is 619.99 (4,959.92 across 8 orders). Several examples compare against it.

## Subqueries in WHERE

The most common use: filter based on a value computed by another query.

```python
# Find orders above the average order amount
spark.sql("""
    SELECT order_id, product, amount
    FROM orders
    WHERE amount > (SELECT AVG(amount) FROM orders)
    ORDER BY amount DESC, order_id
""").show()
```

### Expected Output
```
+--------+-------+------+
|order_id|product|amount|
+--------+-------+------+
|       1| laptop|999.99|
|       4| laptop|999.99|
|       7| laptop|999.99|
|       2|  phone|699.99|
|       8|  phone|699.99|
+--------+-------+------+
```

Three orders tie at 999.99, so `order_id` is added to the `ORDER BY` as a tie-breaker. Without it, tied rows can come back in any order.

### Subquery with IN

```python
# Customers who have bought a laptop
spark.sql("""
    SELECT name, city
    FROM customers
    WHERE customer_id IN (SELECT customer_id FROM orders WHERE product = 'laptop')
    ORDER BY name
""").show()
```

### Expected Output
```
+-------+---------+
|   name|     city|
+-------+---------+
|  Alice|   Mumbai|
|    Bob|    Delhi|
|Charlie|Bangalore|
+-------+---------+
```

### Subquery with NOT IN

```python
# Customers who have NOT placed any order above 500
spark.sql("""
    SELECT name, city
    FROM customers
    WHERE customer_id NOT IN (
        SELECT customer_id
        FROM orders
        WHERE amount > 500
    )
""").show()
```

### Expected Output
```
+-----+-------+
| name|   city|
+-----+-------+
|Diana|Chennai|
+-----+-------+
```

### Why NOT IN breaks when the subquery contains a NULL

`x NOT IN (a, b, NULL)` means `x != a AND x != b AND x != NULL`. The last comparison is never true (it's unknown), so the whole condition is never true and **no rows come back**. Watch it happen with one order that has no customer:

```python
spark.createDataFrame(
    [(9, None, "cable", 9.99, "2024-03-20")],
    "order_id INT, customer_id BIGINT, product STRING, amount DOUBLE, order_date STRING",
).union(orders).createOrReplaceTempView("orders_with_null")

print("NOT IN:")
spark.sql("""
    SELECT name FROM customers
    WHERE customer_id NOT IN (SELECT customer_id FROM orders_with_null WHERE amount < 100)
""").show()

print("NOT EXISTS:")
spark.sql("""
    SELECT name FROM customers c
    WHERE NOT EXISTS (
        SELECT 1 FROM orders_with_null o
        WHERE o.customer_id = c.customer_id AND o.amount < 100
    )
    ORDER BY name
""").show()
```

### Expected Output
```
NOT IN:
+----+
|name|
+----+
+----+

NOT EXISTS:
+-------+
|   name|
+-------+
|    Bob|
|Charlie|
|    Eve|
+-------+
```

The question was "customers with no order under 100" and the answer is Bob, Charlie and Eve. `NOT IN` returned nothing because of a single `NULL` customer_id; `NOT EXISTS` got it right.

## Correlated Subqueries

The `NOT EXISTS` above is a **correlated** subquery: it refers to `c.customer_id` from the outer query, so conceptually it runs once per customer. Correlated subqueries also work for comparisons. This finds each customer's orders that are above *that customer's own* average:

```python
spark.sql("""
    SELECT o.order_id, o.customer_id, o.product, o.amount
    FROM orders o
    WHERE o.amount > (
        SELECT AVG(i.amount) FROM orders i WHERE i.customer_id = o.customer_id
    )
    ORDER BY o.order_id
""").show()
```

### Expected Output
```
+--------+-----------+-------+------+
|order_id|customer_id|product|amount|
+--------+-----------+-------+------+
|       1|        101| laptop|999.99|
|       7|        102| laptop|999.99|
+--------+-----------+-------+------+
```

Alice (101) averages 493.32, so only her laptop counts; Bob (102) averages 849.99, so only his laptop counts. Customers with a single order can't be above their own average. Spark doesn't literally loop: it rewrites correlated subqueries into joins.

## Subqueries in FROM (Derived Tables)

Use a subquery as a temporary table inside FROM:

```python
# Revenue per customer, then keep the big spenders
spark.sql("""
    SELECT name, total_spent
    FROM (
        SELECT customer_id, ROUND(SUM(amount), 2) AS total_spent
        FROM orders
        GROUP BY customer_id
    ) AS customer_totals
    JOIN customers ON customer_totals.customer_id = customers.customer_id
    WHERE total_spent > 1000
    ORDER BY total_spent DESC
""").show()
```

### Expected Output
```
+-----+-----------+
| name|total_spent|
+-----+-----------+
|  Bob|    1699.98|
|Alice|    1479.97|
+-----+-----------+
```

`ROUND(SUM(amount), 2)` matters with `DOUBLE` money columns: sums of values like 999.99 pick up floating-point noise such as `2149.9700000000003`. Real pipelines often store money as `DECIMAL(10,2)` instead, which adds exactly.

## CTEs: The Clean Alternative (WITH Clause)

CTEs (Common Table Expressions) do the same job as derived tables, but you name each step up front, so the query reads top to bottom:

```python
spark.sql("""
    WITH customer_totals AS (
        SELECT customer_id, ROUND(SUM(amount), 2) AS total_spent, COUNT(*) AS order_count
        FROM orders
        GROUP BY customer_id
    )
    SELECT c.name, c.city, ct.total_spent, ct.order_count
    FROM customer_totals ct
    JOIN customers c ON ct.customer_id = c.customer_id
    WHERE ct.total_spent > 500
    ORDER BY ct.total_spent DESC
""").show()
```

### Expected Output
```
+-------+---------+-----------+-----------+
|   name|     city|total_spent|order_count|
+-------+---------+-----------+-----------+
|    Bob|    Delhi|    1699.98|          2|
|  Alice|   Mumbai|    1479.97|          3|
|Charlie|Bangalore|     999.99|          1|
|    Eve|     Pune|     699.99|          1|
+-------+---------+-----------+-----------+
```

### Multiple CTEs

You can define several CTEs, each building on the ones before:

```python
spark.sql("""
    WITH monthly_revenue AS (
        SELECT
            SUBSTRING(order_date, 1, 7) AS month,
            ROUND(SUM(amount), 2) AS revenue,
            COUNT(*) AS order_count
        FROM orders
        GROUP BY SUBSTRING(order_date, 1, 7)
    ),
    ranked_months AS (
        SELECT
            month,
            revenue,
            order_count,
            RANK() OVER (ORDER BY revenue DESC) AS revenue_rank
        FROM monthly_revenue
    )
    SELECT * FROM ranked_months
    ORDER BY month
""").show()
```

### Expected Output
```
+-------+-------+-----------+------------+
|  month|revenue|order_count|revenue_rank|
+-------+-------+-----------+------------+
|2024-01|2149.97|          3|           1|
|2024-02|1109.97|          3|           3|
|2024-03|1699.98|          2|           2|
+-------+-------+-----------+------------+
```

January (2,149.97) has the highest revenue, so it's rank 1; March (1,699.98) is rank 2; February (1,109.97) is rank 3. Each CTE is defined once and can be used by the CTEs that follow it or by the final query, which is much easier to follow than nested subqueries.

## Subqueries in SELECT (Scalar Subqueries)

A subquery that returns exactly one value can be used as a column:

```python
spark.sql("""
    SELECT
        order_id,
        product,
        amount,
        ROUND(amount / (SELECT AVG(amount) FROM orders), 2) AS ratio_to_avg
    FROM orders
    ORDER BY ratio_to_avg DESC, order_id
""").show()
```

### Expected Output
```
+--------+--------+------+------------+
|order_id| product|amount|ratio_to_avg|
+--------+--------+------+------------+
|       1|  laptop|999.99|        1.61|
|       4|  laptop|999.99|        1.61|
|       7|  laptop|999.99|        1.61|
|       2|   phone|699.99|        1.13|
|       8|   phone|699.99|        1.13|
|       3|  tablet|449.99|        0.73|
|       5|keyboard| 79.99|        0.13|
|       6|   mouse| 29.99|        0.05|
+--------+--------+------+------------+
```

Against the average of 619.99, a laptop is 1.61 times the average order and a mouse 0.05 times.

## CTEs vs Subqueries vs Multiple Views

All three can express the same logic. When to use each:

**CTEs (WITH clause):** best for complex logic within one SQL statement. Self-contained and readable.

**Subqueries:** fine for a simple, one-off filter. They get hard to read beyond two levels of nesting.

**Multiple views (createOrReplaceTempView):** best when several later steps, or both SQL and DataFrame code, need the same intermediate result.

```python
# Same logic, three styles:

# Style 1: Nested subquery (hard to read)
q1 = spark.sql("""
    SELECT name, total FROM (
        SELECT customer_id, SUM(amount) AS total FROM orders GROUP BY customer_id
    ) t JOIN customers c ON t.customer_id = c.customer_id WHERE total > 1000
""")

# Style 2: CTE (readable, self-contained)
q2 = spark.sql("""
    WITH totals AS (
        SELECT customer_id, SUM(amount) AS total FROM orders GROUP BY customer_id
    )
    SELECT name, total FROM totals JOIN customers USING (customer_id) WHERE total > 1000
""")

# Style 3: Multiple views (reusable)
spark.sql("SELECT customer_id, SUM(amount) AS total FROM orders GROUP BY customer_id") \
    .createOrReplaceTempView("totals")
q3 = spark.sql("SELECT name, total FROM totals JOIN customers USING (customer_id) WHERE total > 1000")

print(sorted(q1.collect()) == sorted(q2.collect()) == sorted(q3.collect()))
```

### Expected Output
```
True
```

## Common Mistakes

- **Using `NOT IN` with a subquery that might return null.** One `NULL` and you get no rows at all, with no error. Use `NOT EXISTS`, or add `WHERE column IS NOT NULL` inside the subquery.
- **Ordering by a column with ties and expecting a fixed order.** Add a tie-breaker such as an ID to the `ORDER BY`.
- **Over-nesting subqueries.** Beyond two levels, switch to CTEs. `SELECT * FROM (SELECT * FROM (SELECT ...))` is a maintenance nightmare.
- **A scalar subquery that returns more than one row.** `(SELECT amount FROM orders WHERE customer_id = 101)` returns three values and fails at runtime with `SCALAR_SUBQUERY_TOO_MANY_ROWS`. Aggregate it (`MAX`, `AVG`) or use `IN`.

## Practice

These use the `orders` and `customers` views.

**1.** With a subquery, list the products that have been ordered more than once, with how many times. Sort by count descending, then product.

<details><summary>Show answer</summary>

```python
spark.sql("""
    SELECT product, times
    FROM (SELECT product, COUNT(*) AS times FROM orders GROUP BY product)
    WHERE times > 1
    ORDER BY times DESC, product
""").show()
```

```
+-------+-----+
|product|times|
+-------+-----+
| laptop|    3|
|  phone|    2|
+-------+-----+
```

</details>

**2.** With `EXISTS`, list the customers who placed at least one order in February 2024. Sort by name.

<details><summary>Show answer</summary>

```python
spark.sql("""
    SELECT name FROM customers c
    WHERE EXISTS (
        SELECT 1 FROM orders o
        WHERE o.customer_id = c.customer_id AND o.order_date LIKE '2024-02%'
    )
    ORDER BY name
""").show()
```

```
+-------+
|   name|
+-------+
|  Alice|
|Charlie|
|  Diana|
+-------+
```

</details>

**3.** With a CTE, find each customer's largest single order and show the customer's name, city and that amount, sorted by amount descending then name.

<details><summary>Show answer</summary>

```python
spark.sql("""
    WITH biggest AS (
        SELECT customer_id, MAX(amount) AS largest_order
        FROM orders
        GROUP BY customer_id
    )
    SELECT c.name, c.city, b.largest_order
    FROM biggest b JOIN customers c USING (customer_id)
    ORDER BY b.largest_order DESC, c.name
""").show()
```

```
+-------+---------+-------------+
|   name|     city|largest_order|
+-------+---------+-------------+
|  Alice|   Mumbai|       999.99|
|    Bob|    Delhi|       999.99|
|Charlie|Bangalore|       999.99|
|    Eve|     Pune|       699.99|
|  Diana|  Chennai|        79.99|
+-------+---------+-------------+
```

</details>

## Key Takeaways

- Subqueries work in WHERE (filtering), FROM (derived tables), and SELECT (scalar values).
- A correlated subquery refers to the outer row; Spark turns it into a join behind the scenes.
- Use `NOT EXISTS` instead of `NOT IN` when the subquery might contain nulls.
- CTEs (WITH clause) are the readable alternative to nested subqueries, and several can chain together.
- Add a tie-breaker to `ORDER BY` and round `DOUBLE` sums before you show or compare them.

## Next Lesson

Sometimes SQL's built-in functions aren't enough and you need custom logic. In **Lesson 17: UDFs — Writing Custom Functions**, we'll create User Defined Functions in PySpark, and see when you should avoid them.
