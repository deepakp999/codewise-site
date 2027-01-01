---
title: "GROUP BY and HAVING — Summaries per Group"
description: "Split rows into groups and aggregate each one with GROUP BY, filter groups with HAVING, and learn the one rule that prevents most GROUP BY errors."
order: 11
module: "shaping-results"
module_title: "Shaping Results"
tags: ["sql", "beginner", "group by", "having", "aggregation"]
prev_slug: "aggregate-functions"
next_slug: "inner-joins"
---

# GROUP BY and HAVING — Summaries per Group

## What You'll Learn
- How `GROUP BY` splits rows into groups and aggregates each one
- The one rule about which columns can appear in `SELECT`
- Grouping by several columns and by calculated values such as month
- How `HAVING` filters groups, and how it differs from `WHERE`
- How `NULL` behaves as a group

## One Row per Group

In the last lesson, aggregates collapsed a whole table into one row. `GROUP BY` collapses it into **one row per group** instead:

```sql
SELECT category,
       COUNT(*)             AS products,
       ROUND(AVG(price), 2) AS avg_price
FROM products
GROUP BY category
ORDER BY avg_price DESC;
```

| category | products | avg_price |
|---|---|---|
| Displays | 1 | 249.00 |
| Furniture | 3 | 158.67 |
| Audio | 2 | 139.00 |
| Video | 1 | 59.99 |
| Accessories | 3 | 51.17 |

Here's what the database does:

1. Reads the 10 rows of `products`.
2. Puts rows with the same `category` into the same bucket: 5 buckets.
3. Runs `COUNT(*)` and `AVG(price)` separately inside each bucket.
4. Returns one row per bucket.

This is the SQL version of a pivot table, and it answers a huge share of everyday business questions. How many orders are in each status?

```sql
SELECT status, COUNT(*) AS orders
FROM orders
GROUP BY status
ORDER BY orders DESC, status;
```

| status | orders |
|---|---|
| delivered | 9 |
| cancelled | 2 |
| pending | 2 |
| shipped | 2 |

## The One Rule

**Every column in `SELECT` must either be in `GROUP BY` or be inside an aggregate function.**

```sql
SELECT category, name, COUNT(*)
FROM products
GROUP BY category;
```

This breaks the rule. The Accessories bucket holds three products, so which `name` should its single output row show? PostgreSQL, SQL Server, Oracle, and MySQL (with default settings) reject the query. SQLite runs it and picks one name from the group without telling you which, which is worse than an error.

When you get a "must appear in the GROUP BY clause" error, ask: *do I want this column as a group, or summarized?* Then either add it to `GROUP BY` or wrap it in an aggregate such as `MAX(name)` or `COUNT(DISTINCT name)`.

## Grouping by Several Columns

List more than one column, and you get a group for each unique **combination**:

```sql
SELECT country, city, COUNT(*) AS customers
FROM customers
WHERE country = 'India'
GROUP BY country, city
ORDER BY customers DESC, city;
```

| country | city | customers |
|---|---|---|
| India | Chennai | 2 |
| India | Bengaluru | 1 |
| India | Mumbai | 1 |

## Grouping by a Calculation

You can group by an expression, not only a column. Orders per month:

```sql
SELECT strftime('%Y-%m', order_date) AS month,
       COUNT(*)                      AS orders
FROM orders
GROUP BY strftime('%Y-%m', order_date)
ORDER BY month;
```

| month | orders |
|---|---|
| 2025-03 | 3 |
| 2025-04 | 3 |
| 2025-05 | 1 |
| 2025-06 | 2 |
| 2025-07 | 2 |
| 2025-08 | 2 |
| 2025-09 | 2 |

In PostgreSQL you'd write `DATE_TRUNC('month', order_date)`, and in MySQL `DATE_FORMAT(order_date, '%Y-%m')` (Lesson 8). Many engines, including SQLite, PostgreSQL, and MySQL ([MySQL Handling of GROUP BY](https://dev.mysql.com/doc/refman/8.4/en/group-by-handling.html)), also let you write `GROUP BY month` using the alias. SQL Server doesn't ([GROUP BY clause](https://learn.microsoft.com/sql/t-sql/queries/select-group-by-transact-sql)), and Oracle added it only in its newest releases ([Oracle new SQL features](https://docs.oracle.com/en/database/oracle/oracle-database/26/nfcoa/appdev_sql.html)), so repeating the expression is the portable choice.

Notice that months with no orders simply don't appear. `GROUP BY` only creates groups for values that exist. Filling in missing months needs a list of every month to join against, the same idea as the report grid in Lesson 14.

Top 3 products by revenue:

```sql
SELECT product_id,
       SUM(quantity)              AS units,
       SUM(quantity * unit_price) AS revenue
FROM order_items
GROUP BY product_id
ORDER BY revenue DESC, product_id
LIMIT 3;
```

| product_id | units | revenue |
|---|---|---|
| 3 | 3 | 747.00 |
| 6 | 3 | 597.00 |
| 1 | 3 | 267.00 |

Product IDs aren't very readable. After Module 3, you'll join to `products` and show names instead.

## HAVING — Filtering Groups

Which customers have placed at least two orders? You can't use `WHERE COUNT(*) >= 2`, because `WHERE` runs before the counting happens. `HAVING` runs after grouping, so it can filter on aggregates:

```sql
SELECT customer_id, COUNT(*) AS orders
FROM orders
GROUP BY customer_id
HAVING COUNT(*) >= 2
ORDER BY orders DESC, customer_id;
```

| customer_id | orders |
|---|---|
| 1 | 3 |
| 2 | 2 |
| 4 | 2 |
| 5 | 2 |
| 7 | 2 |

Orders worth more than 200 in total:

```sql
SELECT order_id,
       SUM(quantity * unit_price) AS order_total
FROM order_items
GROUP BY order_id
HAVING SUM(quantity * unit_price) > 200
ORDER BY order_total DESC, order_id;
```

| order_id | order_total |
|---|---|
| 109 | 448.00 |
| 103 | 278.00 |
| 102 | 249.00 |
| 105 | 249.00 |

## WHERE and HAVING Together

They do different jobs, and you'll often need both:

- `WHERE` filters **rows** before grouping.
- `HAVING` filters **groups** after aggregating.

Repeat customers, but this time count only orders that weren't cancelled:

```sql
SELECT customer_id, COUNT(*) AS orders
FROM orders
WHERE status <> 'cancelled'
GROUP BY customer_id
HAVING COUNT(*) >= 2
ORDER BY orders DESC, customer_id;
```

| customer_id | orders |
|---|---|
| 1 | 3 |
| 2 | 2 |
| 7 | 2 |

Customers 4 and 5 have dropped out. Each had one cancelled order, so once cancelled rows are removed by `WHERE`, they're left with one order each, and `HAVING` filters them out.

Here's the full processing order, now that you know every clause in this module:

```text
FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT
```

A practical tip: if a condition doesn't involve an aggregate, put it in `WHERE`. Filtering rows early means less data to group, and it's clearer to read.

## NULL Is a Group Too

```sql
SELECT city, COUNT(*) AS customers
FROM customers
GROUP BY city
ORDER BY city;
```

| city | customers |
|---|---|
| NULL | 1 |
| Austin | 1 |
| Bengaluru | 1 |
| Berlin | 1 |
| Chennai | 2 |
| Dubai | 1 |
| London | 1 |
| Mumbai | 1 |
| Tokyo | 1 |

Unlike comparisons, `GROUP BY` puts all `NULL`s into one group. In a report, label it clearly with `COALESCE(city, 'Unknown')` so nobody mistakes it for a blank row.

## Common Mistakes

- **Selecting a column that isn't grouped or aggregated.** Most engines reject it. SQLite returns an arbitrary value. Follow the one rule.
- **Using `WHERE` for aggregate conditions.** `WHERE COUNT(*) > 1` fails. Use `HAVING`.
- **Putting row filters in `HAVING`.** `HAVING status <> 'cancelled'` belongs in `WHERE`. It's clearer and usually faster.
- **Expecting groups for values that don't exist.** Missing months or categories won't appear with a count of zero.
- **Grouping by too much.** Adding `order_id` to `GROUP BY` "to make the error go away" changes the question. Now every order is its own group.

## Practice

Use the store database from Lesson 3.

**1.** How many customers live in each country? Show the countries with the most customers first.

<details><summary>Show answer</summary>

```sql
SELECT country, COUNT(*) AS customers
FROM customers
GROUP BY country
ORDER BY customers DESC, country;
```

| country | customers |
|---|---|
| India | 4 |
| Germany | 2 |
| Japan | 1 |
| UAE | 1 |
| UK | 1 |
| USA | 1 |

India has four customers, Germany two, and every other country one.

</details>

**2.** Which customers (by `customer_id`) have placed more than one order, and how many?

<details><summary>Show answer</summary>

```sql
SELECT customer_id, COUNT(*) AS orders
FROM orders
GROUP BY customer_id
HAVING COUNT(*) > 1
ORDER BY orders DESC, customer_id;
```

| customer_id | orders |
|---|---|
| 1 | 3 |
| 2 | 2 |
| 4 | 2 |
| 5 | 2 |
| 7 | 2 |

`HAVING` filters the groups after counting. `WHERE COUNT(*) > 1` would fail, because `WHERE` runs before the counts exist. Lesson 12 shows how to add the names.

</details>

## Key Takeaways

- `GROUP BY` returns one row per unique value (or combination of values) and runs aggregates inside each group.
- Every selected column must be grouped or aggregated.
- You can group by expressions, such as the month of a date.
- `WHERE` filters rows before grouping. `HAVING` filters groups after aggregation.
- Processing order: `FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT`.
- `NULL` values form one group of their own.

## Next Lesson

Module 2 is complete. You can filter, sort, calculate, label, and summarize data from one table. But our product totals still show IDs instead of names, and we still can't tell which customer never ordered. **Module 3: Joins** fixes both, starting with **Lesson 12: Inner Joins**: how to combine tables row by row, correctly.
