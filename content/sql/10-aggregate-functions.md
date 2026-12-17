---
title: "COUNT, SUM, AVG, MIN, MAX — Summarizing Data"
description: "Collapse many rows into one answer with SQL aggregate functions. Learn the three kinds of COUNT, how aggregates treat NULL, why SUM over no rows returns NULL, and how to calculate percentages correctly."
order: 10
module: "shaping-results"
module_title: "Shaping Results"
tags: ["sql", "beginner", "aggregate", "count", "sum", "avg"]
prev_slug: "case-expressions"
next_slug: "group-by-and-having"
---

# COUNT, SUM, AVG, MIN, MAX — Summarizing Data

## What You'll Learn
- How aggregate functions turn many rows into one result
- The difference between `COUNT(*)`, `COUNT(column)`, and `COUNT(DISTINCT column)`
- How `SUM`, `AVG`, `MIN`, and `MAX` work on numbers, dates, and text
- How aggregates treat `NULL`, and why `SUM` over zero rows is `NULL`
- How to calculate percentages and averages without falling into common traps

## From Rows to Answers

Every query so far returned one output row per input row. Most business questions want a **summary** instead: *How much did we sell? How many customers ordered? What's our cheapest product?* Aggregate functions answer them.

```sql
SELECT COUNT(*)                  AS line_items,
       SUM(quantity)             AS units_sold,
       SUM(quantity * unit_price) AS gross_revenue
FROM order_items;
```

| line_items | units_sold | gross_revenue |
|---|---|---|
| 23 | 27 | 2411.98 |

Twenty-three rows went in, one row came out. That's what an aggregate does: it **collapses** a set of rows into a single value.

Note that `gross_revenue` includes cancelled and pending orders, because `order_items` doesn't know an order's status. Excluding them means combining `order_items` with `orders`, which is exactly what joins do in Module 3. Always ask what a total *includes* before you report it.

## The Five Core Aggregates

| Function | Returns | Works on |
|---|---|---|
| `COUNT` | number of rows or values | anything |
| `SUM` | total | numbers |
| `AVG` | mean | numbers |
| `MIN` | smallest value | numbers, dates, text |
| `MAX` | largest value | numbers, dates, text |

```sql
SELECT MIN(price)           AS cheapest,
       MAX(price)           AS most_expensive,
       ROUND(AVG(price), 2) AS avg_price
FROM products;
```

| cheapest | most_expensive | avg_price |
|---|---|---|
| 25.00 | 399.00 | 121.65 |

`MIN` and `MAX` also work on dates, which is a quick way to see the time range of a table:

```sql
SELECT MIN(order_date) AS first_order,
       MAX(order_date) AS latest_order
FROM orders;
```

| first_order | latest_order |
|---|---|
| 2025-03-02 | 2025-09-28 |

On text, `MIN` and `MAX` return the first and last values in alphabetical order.

## Three Kinds of COUNT

```sql
SELECT COUNT(*)                    AS orders,
       COUNT(DISTINCT customer_id) AS customers_who_ordered
FROM orders;
```

| orders | customers_who_ordered |
|---|---|
| 15 | 9 |

- `COUNT(*)` counts **rows**.
- `COUNT(column)` counts rows where that column **isn't `NULL`** (Lesson 7).
- `COUNT(DISTINCT column)` counts **different** non-`NULL` values.

So the store has 15 orders from 9 different customers. With 10 customers in total, one has never ordered. You'll find out who in Module 3.

`COUNT(column)` is also a quick data-quality check. What share of customers have an email address?

```sql
SELECT COUNT(*)     AS customers,
       COUNT(email) AS with_email,
       ROUND(100.0 * COUNT(email) / COUNT(*), 1) AS pct_with_email
FROM customers;
```

| customers | with_email | pct_with_email |
|---|---|---|
| 10 | 8 | 80.0 |

See the `100.0`? Without the decimal, `COUNT(email) / COUNT(*)` is integer division (Lesson 8) and gives 0 in SQLite, PostgreSQL, and SQL Server. Multiplying by `100.0` first makes the whole calculation decimal.

## Aggregates With WHERE

`WHERE` filters rows **before** they're aggregated. Average price of Furniture only:

```sql
SELECT COUNT(*)             AS products,
       ROUND(AVG(price), 2) AS avg_price
FROM products
WHERE category = 'Furniture';
```

| products | avg_price |
|---|---|
| 3 | 158.67 |

Remember the order from Lesson 4: `FROM`, then `WHERE`, then the aggregate. This is why you can't write `WHERE SUM(quantity) > 10`. When `WHERE` runs, the sums don't exist yet. Filtering on an aggregate needs `HAVING`, coming in the next lesson.

## How Aggregates Treat NULL

`SUM`, `AVG`, `MIN`, `MAX`, and `COUNT(column)` all **skip** `NULL` values. Usually that's what you want. But think about `AVG` carefully: if a `rating` column has values 5, 3, and `NULL`, the average is 4, not 2.67. The missing rating is ignored, not counted as zero. If missing should mean zero, say so with `AVG(COALESCE(rating, 0))`.

## SUM of Nothing Is NULL

What happens when no rows match?

```sql
SELECT SUM(quantity) AS units
FROM order_items
WHERE order_id = 999;
```

| units |
|---|
| NULL |

`COUNT` returns 0 for an empty set, but `SUM`, `AVG`, `MIN`, and `MAX` return `NULL`. There's nothing to add up, so the sum is unknown. In a report, a blank where people expect 0 causes confusion, so wrap it:

```sql
SELECT COALESCE(SUM(quantity), 0) AS units
FROM order_items
WHERE order_id = 999;
```

## Average Order Value — An Average Trap

"What's our average order value?" sounds like `AVG(quantity * unit_price)`. But that's the average **order line**, not the average **order**. An order with three lines would count three times.

The correct calculation divides total revenue by the number of distinct orders:

```sql
SELECT ROUND(SUM(quantity * unit_price) / COUNT(DISTINCT order_id), 2) AS avg_order_value
FROM order_items;
```

| avg_order_value |
|---|
| 160.80 |

Before you average anything, ask: *one of what?* Average per line, per order, per customer, and per day are all different numbers. In the next lesson, `GROUP BY` gives you a cleaner way to do this: total each order first, then average the totals.

## Don't Mix Aggregates With Plain Columns

This query looks reasonable but is broken:

```sql
SELECT name, MAX(price)
FROM products;
```

`MAX(price)` collapses ten rows into one value, but `name` still has ten values. Which name belongs in the single output row? PostgreSQL, SQL Server, and Oracle refuse to run it. MySQL refuses with its default settings (the `ONLY_FULL_GROUP_BY` mode). SQLite runs it and, as a special case for `MIN` and `MAX`, returns the name from the row holding the maximum. Don't rely on that: it won't run anywhere else. Next lesson shows the correct way to pair labels with aggregates.

## Common Mistakes

- **Integer division in percentages.** Use `100.0 *` or `CAST` before dividing.
- **Treating `COUNT(column)` like `COUNT(*)`.** It skips `NULL`s, so the two can differ.
- **Averaging the wrong unit.** Per line, per order, and per customer averages are different. Decide which one the question means.
- **Reporting `NULL` as a total.** `SUM` over zero rows is `NULL`. Use `COALESCE(SUM(x), 0)`.
- **Filtering aggregates with `WHERE`.** `WHERE` runs before aggregation. Use `HAVING`.
- **Selecting plain columns next to aggregates without `GROUP BY`.** Most engines reject it, and the ones that don't give you an answer you shouldn't trust.

## Key Takeaways

- Aggregates collapse many rows into one value: `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`.
- `COUNT(*)` counts rows, `COUNT(col)` counts non-`NULL` values, and `COUNT(DISTINCT col)` counts unique values.
- `WHERE` filters rows before aggregation.
- Aggregates skip `NULL`s. `SUM` and `AVG` over zero rows return `NULL`, not 0.
- Watch for integer division when calculating rates.
- Always check what a total includes and what unit an average is "per".

## Next Lesson

One total for the whole table is useful. A total **per category**, **per customer**, or **per month** is far more useful. In **Lesson 11: GROUP BY and HAVING**, you'll split rows into groups, aggregate each group, and filter the groups themselves.
