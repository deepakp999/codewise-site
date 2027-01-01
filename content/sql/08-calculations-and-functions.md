---
title: "Calculated Columns and Built-in Functions"
description: "Create new columns with arithmetic, rounding, text functions, date functions, and CAST. Includes the integer-division trap and the main differences between SQLite, PostgreSQL, MySQL, and SQL Server."
order: 8
module: "shaping-results"
module_title: "Shaping Results"
tags: ["sql", "beginner", "functions", "strings", "dates", "cast"]
prev_slug: "null-values"
next_slug: "case-expressions"
---

# Calculated Columns and Built-in Functions

## What You'll Learn
- How to calculate new columns with arithmetic
- The integer-division trap and how to avoid it
- Rounding with `ROUND`
- Everyday text functions: joining, case, length, trimming, and cutting strings
- Date functions in SQLite, with their PostgreSQL and MySQL equivalents
- Converting between types with `CAST`

## Arithmetic in SELECT

A `SELECT` list can hold calculations, not just column names. The value of each order line is quantity times unit price:

```sql
SELECT order_id,
       product_id,
       quantity,
       unit_price,
       quantity * unit_price AS line_total
FROM order_items
WHERE order_id IN (103, 104)
ORDER BY order_id, product_id;
```

| order_id | product_id | quantity | unit_price | line_total |
|---|---|---|---|---|
| 103 | 4 | 2 | 39.50 | 79.00 |
| 103 | 6 | 1 | 199.00 | 199.00 |
| 104 | 5 | 1 | 45.00 | 45.00 |
| 104 | 8 | 2 | 32.00 | 64.00 |

The calculation runs once per row. The table isn't changed. `line_total` exists only in this result, which is why it needs an alias. Without `AS line_total`, the column would be named something like `quantity * unit_price`.

SQL has the usual operators: `+`, `-`, `*`, `/`, and `%` for the remainder (MySQL and SQL Server also accept `%`; Oracle uses `MOD()`).

## The Integer-Division Trap

What's 7 divided by 2?

```sql
SELECT 7 / 2   AS int_div,
       7 / 2.0 AS dec_div,
       7 % 2   AS remainder;
```

| int_div | dec_div | remainder |
|---|---|---|
| 3 | 3.5 | 1 |

In SQLite, PostgreSQL, and SQL Server, dividing one whole number by another throws away the fraction. MySQL returns 3.5000 ([MySQL arithmetic operators](https://dev.mysql.com/doc/refman/8.4/en/arithmetic-functions.html)). This matters the moment you calculate a rate, such as delivered orders divided by all orders: an integer division gives 0 for any rate under 100%.

Make one side a decimal and the problem goes away:

```sql
SELECT CAST(7 AS REAL) / 2 AS cast_div,
       7 * 1.0 / 2         AS multiply_trick;
```

(`REAL` is a floating-point type. For exact results in PostgreSQL or MySQL, cast to `NUMERIC` or `DECIMAL` instead.)

## Rounding

Prices including 18% tax, and a 10% sale price, for the Audio category:

```sql
SELECT name,
       price,
       ROUND(price * 1.18, 2) AS price_incl_tax,
       ROUND(price * 0.90, 2) AS sale_price
FROM products
WHERE category = 'Audio';
```

| name | price | price_incl_tax | sale_price |
|---|---|---|---|
| Noise-Cancelling Headphones | 199.00 | 234.82 | 179.10 |
| Bluetooth Speaker | 79.00 | 93.22 | 71.10 |

`ROUND(x, 2)` rounds to two decimal places. Round at the **end** of a calculation, not in the middle. Rounding each line before adding them up can make your total differ from finance's total by a few cents.

## Text Functions

### Joining text

```sql
SELECT name || ' (' || country || ')' AS label
FROM customers
WHERE customer_id <= 3
ORDER BY customer_id;
```

| label |
|---|
| Asha Menon (India) |
| Rahul Verma (India) |
| Priya Nair (India) |

`||` is the standard way to join strings and works in SQLite, PostgreSQL, and Oracle. MySQL uses `CONCAT(name, ' (', country, ')')`, and SQL Server accepts `CONCAT()` or `+`. Watch out in MySQL: there, `||` means logical OR by default, so the label query above quietly returns 0 instead of text. `CONCAT()` exists in most engines, but Oracle's has traditionally taken only two arguments, so no single form works everywhere.

### Case, length, and trimming

```sql
SELECT name,
       UPPER(name)     AS upper_name,
       LOWER(category) AS lower_cat,
       LENGTH(name)    AS chars
FROM products
WHERE product_id IN (2, 7)
ORDER BY product_id;
```

| name | upper_name | lower_cat | chars |
|---|---|---|---|
| Wireless Mouse | WIRELESS MOUSE | accessories | 14 |
| HD Webcam | HD WEBCAM | video | 9 |

`TRIM` removes spaces from both ends, which is essential when data comes from spreadsheets or web forms:

```sql
SELECT TRIM('   Desk Lamp  ') AS trimmed;
```

SQL Server calls the length function `LEN`.

### Cutting strings apart

`SUBSTR(text, start, length)` extracts part of a string, counting from 1. `INSTR(text, search)` finds where a substring starts. Together they split values. The first name of each customer:

```sql
SELECT name,
       SUBSTR(name, 1, INSTR(name, ' ') - 1) AS first_name
FROM customers
WHERE customer_id <= 3
ORDER BY customer_id;
```

| name | first_name |
|---|---|
| Asha Menon | Asha |
| Rahul Verma | Rahul |
| Priya Nair | Priya |

And the domain of an email address, plus a `REPLACE` example:

```sql
SELECT email,
       SUBSTR(email, INSTR(email, '@') + 1) AS domain,
       REPLACE(email, '@example.com', '')   AS username
FROM customers
WHERE customer_id = 1;
```

| email | domain | username |
|---|---|---|
| asha.menon@example.com | example.com | asha.menon |

PostgreSQL has `SUBSTR` but no `INSTR`. Use `POSITION('@' IN email)` or `STRPOS(email, '@')` there. MySQL supports `SUBSTR` and `INSTR` as written here.

## Date Functions

Dates are where dialects differ the most. Here's SQLite, with equivalents below.

```sql
SELECT order_id,
       order_date,
       strftime('%Y', order_date)  AS yr,
       strftime('%m', order_date)  AS mon,
       date(order_date, '+7 days') AS due_date
FROM orders
WHERE order_id IN (101, 115)
ORDER BY order_id;
```

| order_id | order_date | yr | mon | due_date |
|---|---|---|---|---|
| 101 | 2025-03-02 | 2025 | 03 | 2025-03-09 |
| 115 | 2025-09-28 | 2025 | 09 | 2025-10-05 |

Days between two dates in SQLite:

```sql
SELECT name,
       signup_date,
       julianday('2025-12-31') - julianday(signup_date) AS days_as_customer
FROM customers
WHERE customer_id IN (1, 10)
ORDER BY customer_id;
```

| name | signup_date | days_as_customer |
|---|---|---|
| Asha Menon | 2025-01-14 | 351.0 |
| Omar Haddad | 2025-08-19 | 134.0 |

The same ideas in other engines:

| Task | SQLite | PostgreSQL | MySQL |
|---|---|---|---|
| Today's date | `date('now')` | `CURRENT_DATE` | `CURDATE()` |
| Year of a date | `strftime('%Y', d)` | `EXTRACT(YEAR FROM d)` | `YEAR(d)` |
| Add 7 days | `date(d, '+7 days')` | `d + INTERVAL '7 days'` | `DATE_ADD(d, INTERVAL 7 DAY)` |
| Days between | `julianday(a) - julianday(b)` | `a - b` | `DATEDIFF(a, b)` |
| First day of month | `date(d, 'start of month')` | `DATE_TRUNC('month', d)` | `DATE_FORMAT(d, '%Y-%m-01')` |

Don't try to memorize this table. Learn the ideas (extract a part, add an interval, subtract dates, truncate to a period) and look up the syntax for the engine in front of you.

## Converting Types With CAST

`CAST(value AS type)` converts between types:

```sql
SELECT CAST('42' AS INTEGER) + 1 AS n,
       CAST(price AS INTEGER)    AS whole_price
FROM products
WHERE product_id = 7;
```

| n | whole_price |
|---|---|
| 43 | 59 |

Notice that `CAST(59.99 AS INTEGER)` gave 59, not 60. Casting to an integer **cuts off** the decimals in SQLite, and in SQL Server too ([CAST and CONVERT](https://learn.microsoft.com/sql/t-sql/functions/cast-and-convert-transact-sql)). Some other engines round instead and give 60. If you mean rounding, use `ROUND` explicitly.

## Common Mistakes

- **Integer division.** `delivered / total` returns 0 in several engines. Multiply by `1.0` or `CAST` first.
- **Rounding too early.** Round the final result, not each step.
- **Forgetting the alias.** Calculated columns get ugly auto-generated names. Always add `AS`.
- **Copying date functions between engines.** `strftime` is SQLite, `EXTRACT` is PostgreSQL, `YEAR()` is MySQL. Check the docs for your engine.
- **Using `CAST` to round.** `CAST` to an integer may truncate. Use `ROUND`.
- **Text functions on `NULL`.** `UPPER(NULL)` is `NULL`, and in SQLite and PostgreSQL `'a' || NULL` is `NULL` too. Use `COALESCE` first when a column can be missing.

## Practice

Use the store database from Lesson 3.

**1.** For the Accessories category, show each product's name in capital letters and its price including 18% tax, rounded to 2 decimals.

<details><summary>Show answer</summary>

```sql
SELECT UPPER(name)            AS product,
       ROUND(price * 1.18, 2) AS price_with_tax
FROM products
WHERE category = 'Accessories';
```

| product | price_with_tax |
|---|---|
| MECHANICAL KEYBOARD | 105.02 |
| WIRELESS MOUSE | 29.50 |
| USB-C HUB | 46.61 |

`price * 1.18` adds 18%, and `ROUND(..., 2)` keeps it to cents.

</details>

**2.** How many days after signing up did each customer in Japan or the UK place their first order? Their first orders are 109 (Kenji) and 107 (Emma).

<details><summary>Show answer</summary>

```sql
SELECT c.name,
       CAST(julianday(o.order_date) - julianday(c.signup_date) AS INTEGER) AS days_to_first_order
FROM customers c, orders o
WHERE o.customer_id = c.customer_id
  AND o.order_id IN (107, 109)
ORDER BY days_to_first_order;
```

| name | days_to_first_order |
|---|---|
| Emma Clarke | 18 |
| Kenji Sato | 61 |

`julianday` turns each date into a day number, so subtracting gives the days in between. It returns a decimal number, so `CAST` turns 18.0 into 18. The comma between the two tables is an old way of writing a join, which Lesson 12 covers properly.

</details>

## Key Takeaways

- You can compute new columns from existing ones. The result exists only in the query output.
- Watch for integer division. Make one side a decimal when you want a fraction.
- `ROUND(x, n)` rounds to `n` places. Round at the end.
- `||` (or `CONCAT`), `UPPER`, `LOWER`, `LENGTH`, `TRIM`, `SUBSTR`, `INSTR`, and `REPLACE` cover most text work.
- Date functions vary the most between engines. Learn the operations, then look up the syntax.
- `CAST` converts types, but casting decimals to integers may cut off rather than round.

## Next Lesson

Sometimes a calculation depends on a condition: "Premium" if the price is over 200, "Budget" if it's under 50. In **Lesson 9: CASE**, you'll add if/else logic to your queries.
