---
title: "Filtering Rows with WHERE — Comparisons, AND, OR, IN, BETWEEN, LIKE"
description: "Use the WHERE clause to return only the rows you need. Covers comparison operators, AND/OR precedence, IN, BETWEEN, LIKE patterns, and filtering on dates."
order: 5
module: "getting-started"
module_title: "Getting Started"
tags: ["sql", "beginner", "where", "filtering", "like", "between"]
prev_slug: "first-select"
next_slug: "order-by-and-limit"
---

# Filtering Rows with WHERE — Comparisons, AND, OR, IN, BETWEEN, LIKE

## What You'll Learn
- How `WHERE` keeps only the rows that match a condition
- The six comparison operators
- How to combine conditions with `AND`, `OR`, and `NOT`, and why parentheses matter
- Shortcuts for common filters: `IN`, `BETWEEN`, and `LIKE`
- How to filter on dates safely

## WHERE Keeps Matching Rows

`WHERE` goes after `FROM` and holds a condition. The database checks the condition against every row and keeps only the rows where it's true.

```sql
SELECT order_id, customer_id, order_date
FROM orders
WHERE status = 'cancelled';
```

| order_id | customer_id | order_date |
|---|---|---|
| 105 | 5 | 2025-04-09 |
| 114 | 4 | 2025-09-10 |

Two of fifteen orders were cancelled. Notice that `status` doesn't have to be in the `SELECT` list to be used in `WHERE`. You can filter on any column of the table.

## Comparison Operators

| Operator | Meaning | Example |
|---|---|---|
| `=` | equal to | `country = 'India'` |
| `<>` or `!=` | not equal to | `status <> 'delivered'` |
| `>` | greater than | `price > 100` |
| `<` | less than | `price < 30` |
| `>=` | greater than or equal | `price >= 199` |
| `<=` | less than or equal | `quantity <= 1` |

`<>` is the standard "not equal". `!=` works in almost every engine too. Pick one and use it consistently.

```sql
SELECT name, price
FROM products
WHERE price >= 199
ORDER BY price;
```

| name | price |
|---|---|
| Noise-Cancelling Headphones | 199.00 |
| 27-inch Monitor | 249.00 |
| Standing Desk | 399.00 |

Text values go in single quotes. Numbers don't. `price > '100'` may work in some engines because they convert types for you, but it's a bad habit that eventually causes a strange bug.

## AND, OR, NOT

Combine conditions with `AND` (both must be true) and `OR` (at least one must be true). `NOT` flips a condition.

```sql
SELECT order_id, status
FROM orders
WHERE status <> 'delivered'
  AND order_date >= '2025-07-01'
ORDER BY order_date;
```

| order_id | status |
|---|---|
| 110 | pending |
| 112 | shipped |
| 114 | cancelled |
| 115 | pending |

### The precedence trap

Here's a question: *show Accessories or Audio products that cost more than 50.* A natural first attempt:

```sql
SELECT name, category, price
FROM products
WHERE category = 'Accessories' OR category = 'Audio' AND price > 50;
```

| name | category | price |
|---|---|---|
| Mechanical Keyboard | Accessories | 89.00 |
| Wireless Mouse | Accessories | 25.00 |
| USB-C Hub | Accessories | 39.50 |
| Noise-Cancelling Headphones | Audio | 199.00 |
| Bluetooth Speaker | Audio | 79.00 |

The 25.00 mouse is in there. Why? `AND` binds more tightly than `OR`, just as multiplication binds more tightly than addition. The database read the condition as:

```text
category = 'Accessories'  OR  (category = 'Audio' AND price > 50)
```

So every Accessories product passes, whatever the price. Parentheses fix it:

```sql
SELECT name, category, price
FROM products
WHERE (category = 'Accessories' OR category = 'Audio')
  AND price > 50;
```

| name | category | price |
|---|---|---|
| Mechanical Keyboard | Accessories | 89.00 |
| Noise-Cancelling Headphones | Audio | 199.00 |
| Bluetooth Speaker | Audio | 79.00 |

**Whenever you mix `AND` and `OR`, add parentheses**, even if you think you know the precedence rules. It costs nothing and the next reader will thank you.

## IN — Match Any Value in a List

`IN` is a shorter way to write several `OR`s on the same column:

```sql
SELECT order_id, status
FROM orders
WHERE status IN ('pending', 'shipped')
ORDER BY order_id;
```

| order_id | status |
|---|---|
| 108 | shipped |
| 110 | pending |
| 112 | shipped |
| 115 | pending |

`NOT IN` does the opposite:

```sql
SELECT name, country
FROM customers
WHERE country NOT IN ('India', 'Germany');
```

| name | country |
|---|---|
| Sara Lopez | USA |
| Kenji Sato | Japan |
| Emma Clarke | UK |
| Omar Haddad | UAE |

## BETWEEN — Ranges, Both Ends Included

```sql
SELECT name, price
FROM products
WHERE price BETWEEN 30 AND 60
ORDER BY price;
```

| name | price |
|---|---|
| Desk Lamp | 32.00 |
| USB-C Hub | 39.50 |
| Laptop Stand | 45.00 |
| HD Webcam | 59.99 |

`BETWEEN 30 AND 60` means `price >= 30 AND price <= 60`. Both ends are **included**, which matters a lot for dates.

## Filtering on Dates

Dates in our database are stored in ISO format (`YYYY-MM-DD`), which sorts and compares correctly. All orders placed in June 2025:

```sql
SELECT order_id, order_date, status
FROM orders
WHERE order_date BETWEEN '2025-06-01' AND '2025-06-30';
```

| order_id | order_date | status |
|---|---|---|
| 108 | 2025-06-02 | shipped |
| 109 | 2025-06-11 | delivered |

That works here because `order_date` holds dates with no time. In real systems, many columns are **timestamps** like `2025-06-30 18:45:00`. A value from the evening of June 30 is *greater* than `'2025-06-30'`, so `BETWEEN` silently drops it. The safe pattern works for both dates and timestamps:

```sql
SELECT order_id, order_date, status
FROM orders
WHERE order_date >= '2025-06-01'
  AND order_date <  '2025-07-01';
```

Start of the period inclusive, start of the *next* period exclusive. Make this your default for date ranges.

## LIKE — Pattern Matching on Text

`LIKE` matches text against a pattern with two wildcards:

- `%` matches any number of characters, including none
- `_` matches exactly one character

```sql
SELECT name
FROM customers
WHERE name LIKE 'A%';
```

| name |
|---|
| Asha Menon |
| Arjun Das |

Names whose **second** letter is "a":

```sql
SELECT name
FROM customers
WHERE name LIKE '_a%';
```

| name |
|---|
| Rahul Verma |
| Sara Lopez |

### Watch out for case

```sql
SELECT name
FROM products
WHERE name LIKE '%desk%';
```

In SQLite and MySQL (with default settings), this finds both *Desk Lamp* and *Standing Desk*, because `LIKE` ignores case there. In PostgreSQL, `LIKE` is case-sensitive and this query returns **nothing**. PostgreSQL offers `ILIKE` for case-insensitive matching. A portable approach that works everywhere:

```sql
SELECT name
FROM products
WHERE LOWER(name) LIKE '%desk%';
```

A pattern that starts with `%` also means the database can't use an index to jump straight to matches, so it must scan every row. That's fine on 10 products, slow on 10 million. More on indexes in Module 5.

## A Preview of the NULL Problem

Which customers *don't* live in Chennai?

```sql
SELECT name, city
FROM customers
WHERE city <> 'Chennai';
```

We have 10 customers and 2 live in Chennai, so you'd expect 8 rows. You get **7**. Lena Fischer, whose city is `NULL`, is missing from both "Chennai" and "not Chennai". This isn't a bug. It's how SQL treats unknown values, and Lesson 7 explains exactly why.

## Common Mistakes

- **Mixing `AND` and `OR` without parentheses.** The query runs, returns rows, and is quietly wrong. Always add parentheses.
- **Using `BETWEEN` on timestamps.** The last day gets cut off after midnight. Use `>= start AND < next_start`.
- **Forgetting that `LIKE` case rules differ by engine.** A query that works in SQLite can return nothing in PostgreSQL. Use `LOWER()` if you need portable behaviour.
- **Writing `= NULL`.** It never matches anything. You need `IS NULL`, covered in Lesson 7.
- **Writing dates in local formats.** `'06/01/2025'` is ambiguous and won't compare correctly. Use `'2025-06-01'`.

## Practice

Use the store database from Lesson 3.

**1.** Find the products in the Audio or Video categories that cost less than 100.

<details><summary>Show answer</summary>

```sql
SELECT name, category, price
FROM products
WHERE category IN ('Audio', 'Video')
  AND price < 100;
```

| name | category | price |
|---|---|---|
| HD Webcam | Video | 59.99 |
| Bluetooth Speaker | Audio | 79.00 |

`IN` keeps the two categories, and `AND` applies the price rule to both. Written with `OR`, you'd need brackets: `(category = 'Audio' OR category = 'Video') AND price < 100`.

</details>

**2.** List the orders placed in March 2025 that aren't delivered yet or were cancelled, with their date and status.

<details><summary>Show answer</summary>

```sql
SELECT order_id, order_date, status
FROM orders
WHERE order_date >= '2025-03-01'
  AND order_date <  '2025-04-01'
  AND status <> 'delivered';
```

(no rows)

Every March order in the store was delivered, so the answer is no rows. An empty result is a real answer, not an error. The date range uses the start-inclusive, end-exclusive pattern from this lesson.

</details>

## Key Takeaways

- `WHERE` keeps rows where the condition is true. You can filter on any column, selected or not.
- `AND` binds tighter than `OR`. Use parentheses whenever you mix them.
- `IN` replaces several `OR`s. `BETWEEN` includes both ends.
- For dates and timestamps, prefer `>= start AND < next_start`.
- `LIKE` uses `%` and `_`. Whether it ignores case depends on the engine.
- Rows with `NULL` drop out of both `=` and `<>` comparisons.

## Next Lesson

Module 1 is complete: you can read tables and filter rows. **Module 2** shapes the results. **Lesson 6: Sorting and Limiting Results** covers `ORDER BY`, `LIMIT`, and `OFFSET`, including how to get a "top 3" list that doesn't change every time you run it.
