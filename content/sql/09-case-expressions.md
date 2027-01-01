---
title: "CASE — If/Else Logic Inside a Query"
description: "Use CASE expressions to label, bucket, and reorder data in SQL. Covers searched and simple CASE, why the order of WHEN matters, the missing ELSE, custom sort orders, and conditional counting."
order: 9
module: "shaping-results"
module_title: "Shaping Results"
tags: ["sql", "beginner", "case", "conditional logic", "bucketing"]
prev_slug: "calculations-and-functions"
next_slug: "aggregate-functions"
---

# CASE — If/Else Logic Inside a Query

## What You'll Learn
- How a `CASE` expression returns different values based on conditions
- The two forms: searched `CASE` and simple `CASE`
- Why the order of `WHEN` clauses changes the result
- What happens when no condition matches and there's no `ELSE`
- Using `CASE` to build custom sort orders and conditional counts

## Labels From Rules

Business people think in categories: premium vs budget, domestic vs international, on time vs late. The data usually stores raw values. `CASE` translates one into the other.

```sql
SELECT name,
       price,
       CASE
           WHEN price >= 200 THEN 'Premium'
           WHEN price >= 50  THEN 'Mid-range'
           ELSE 'Budget'
       END AS tier
FROM products
ORDER BY price DESC;
```

| name | price | tier |
|---|---|---|
| Standing Desk | 399.00 | Premium |
| 27-inch Monitor | 249.00 | Premium |
| Noise-Cancelling Headphones | 199.00 | Mid-range |
| Mechanical Keyboard | 89.00 | Mid-range |
| Bluetooth Speaker | 79.00 | Mid-range |
| HD Webcam | 59.99 | Mid-range |
| Laptop Stand | 45.00 | Budget |
| USB-C Hub | 39.50 | Budget |
| Desk Lamp | 32.00 | Budget |
| Wireless Mouse | 25.00 | Budget |

Read it like an if/else chain: for each row, check each `WHEN` in order, return the `THEN` value of the **first** one that's true, and fall back to `ELSE`. `END` closes the expression, and `AS tier` names the new column.

`CASE` is an **expression**, not a statement. It produces a single value, so you can use it anywhere a value fits: in `SELECT`, `WHERE`, `ORDER BY`, `GROUP BY`, and inside functions.

## Order Matters

`CASE` stops at the first true `WHEN`. Swap the first two conditions and see what happens:

```sql
SELECT name,
       price,
       CASE
           WHEN price >= 50  THEN 'Mid-range'
           WHEN price >= 200 THEN 'Premium'
           ELSE 'Budget'
       END AS tier
FROM products
WHERE product_id IN (3, 10)
ORDER BY price;
```

| name | price | tier |
|---|---|---|
| 27-inch Monitor | 249.00 | Mid-range |
| Standing Desk | 399.00 | Mid-range |

The 399.00 desk is "Mid-range" because `price >= 50` is true and checked first. The Premium branch can never be reached. With ranges, put the most restrictive condition first, or write each range in full (`WHEN price >= 50 AND price < 200`) so the order doesn't matter.

## The Missing ELSE

If no `WHEN` matches and there's no `ELSE`, `CASE` returns `NULL`:

```sql
SELECT name,
       country,
       CASE WHEN country = 'India' THEN 'Domestic' END AS market
FROM customers
WHERE customer_id IN (1, 4)
ORDER BY customer_id;
```

| name | country | market |
|---|---|---|
| Asha Menon | India | Domestic |
| Tom Becker | Germany | NULL |

Sometimes that's what you want. More often it's a forgotten `ELSE` that later shows up as a blank category in a dashboard. Make it a habit to always write an `ELSE`, even if it's `ELSE 'Other'`.

## Simple CASE — Matching Exact Values

When every condition compares the same column for equality, the shorter **simple** form reads better:

```sql
SELECT order_id,
       status,
       CASE status
           WHEN 'delivered' THEN 'Complete'
           WHEN 'shipped'   THEN 'In transit'
           WHEN 'pending'   THEN 'Awaiting dispatch'
           ELSE 'Closed'
       END AS status_label
FROM orders
WHERE order_id IN (101, 105, 108, 110)
ORDER BY order_id;
```

| order_id | status | status_label |
|---|---|---|
| 101 | delivered | Complete |
| 105 | cancelled | Closed |
| 108 | shipped | In transit |
| 110 | pending | Awaiting dispatch |

Simple `CASE` only does equality. It also can't test for `NULL`, because `CASE email WHEN NULL` compares with `=` (Lesson 7). Use the searched form for anything else:

```sql
SELECT name,
       CASE
           WHEN email IS NULL                THEN 'Missing'
           WHEN email LIKE '%@example.com'   THEN 'OK'
           ELSE 'Check'
       END AS email_check
FROM customers
WHERE customer_id IN (1, 3)
ORDER BY customer_id;
```

| name | email_check |
|---|---|
| Asha Menon | OK |
| Priya Nair | Missing |

## Custom Sort Orders

Alphabetical order is rarely the order people want. An operations team wants to see pending orders first, then shipped, then delivered, then everything else:

```sql
SELECT order_id, status
FROM orders
ORDER BY CASE status
             WHEN 'pending'   THEN 1
             WHEN 'shipped'   THEN 2
             WHEN 'delivered' THEN 3
             ELSE 4
         END,
         order_id;
```

First 6 rows:

| order_id | status |
|---|---|
| 110 | pending |
| 115 | pending |
| 108 | shipped |
| 112 | shipped |
| 101 | delivered |
| 102 | delivered |

The `CASE` turns each status into a number, and the rows are sorted by that number. `order_id` is the tie-breaker you learned about in Lesson 6.

## Conditional Counting — A Preview

One of the most useful `CASE` patterns combines it with `SUM` to count several things in a single pass:

```sql
SELECT COUNT(*) AS total_orders,
       SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS delivered,
       SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled
FROM orders;
```

| total_orders | delivered | cancelled |
|---|---|---|
| 15 | 9 | 2 |

Each `CASE` turns a row into 1 or 0, and `SUM` adds them up. You get a whole status summary in one row, without running three queries. You'll use this pattern constantly once you learn aggregates in the next lesson. (PostgreSQL and SQLite also offer a shorter form, `COUNT(*) FILTER (WHERE status = 'delivered')`.)

## Common Mistakes

- **Overlapping conditions in the wrong order.** The first true `WHEN` wins. Put narrow conditions first, or make ranges explicit.
- **Forgetting `ELSE`.** Unmatched rows become `NULL`, which shows up as a blank group in reports.
- **Forgetting `END`.** Every `CASE` needs one. The error message is often confusing, so check this first.
- **Mixing result types.** `THEN 1` in one branch and `THEN 'none'` in another fails in strict engines like PostgreSQL. Keep all branches the same type.
- **Testing `NULL` with simple `CASE`.** `CASE col WHEN NULL` never matches. Use `CASE WHEN col IS NULL`.

## Practice

Use the store database from Lesson 3.

**1.** Label each product as `budget` (under 50), `mid` (50 to under 200) or `premium` (200 and over).

<details><summary>Show answer</summary>

```sql
SELECT name,
       price,
       CASE
           WHEN price < 50  THEN 'budget'
           WHEN price < 200 THEN 'mid'
           ELSE 'premium'
       END AS price_band
FROM products
ORDER BY price;
```

| name | price | price_band |
|---|---|---|
| Wireless Mouse | 25.00 | budget |
| Desk Lamp | 32.00 | budget |
| USB-C Hub | 39.50 | budget |
| Laptop Stand | 45.00 | budget |
| HD Webcam | 59.99 | mid |
| Bluetooth Speaker | 79.00 | mid |
| Mechanical Keyboard | 89.00 | mid |
| Noise-Cancelling Headphones | 199.00 | mid |
| 27-inch Monitor | 249.00 | premium |
| Standing Desk | 399.00 | premium |

`CASE` stops at the first true branch, so the second test only needs `price < 200`.

</details>

**2.** In one row, count the orders that were delivered and the orders that weren't.

<details><summary>Show answer</summary>

```sql
SELECT SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END)  AS delivered,
       SUM(CASE WHEN status <> 'delivered' THEN 1 ELSE 0 END) AS not_delivered
FROM orders;
```

| delivered | not_delivered |
|---|---|
| 9 | 6 |

The two counts add up to 15, the number of orders, which is a quick check that every row landed in one bucket.

</details>

## Key Takeaways

- `CASE` returns a value based on conditions and can be used anywhere a value fits.
- Searched `CASE` (`CASE WHEN condition`) handles any condition. Simple `CASE` (`CASE column WHEN value`) handles equality only.
- The first true `WHEN` wins, so order matters with overlapping ranges.
- Without `ELSE`, unmatched rows get `NULL`.
- `CASE` in `ORDER BY` builds business-friendly sort orders.
- `SUM(CASE WHEN … THEN 1 ELSE 0 END)` counts subsets in a single query.

## Next Lesson

So far, each query has returned one output row per input row. In **Lesson 10: Aggregate Functions**, you'll collapse many rows into one answer with `COUNT`, `SUM`, `AVG`, `MIN`, and `MAX`: total revenue, average order size, and more.
