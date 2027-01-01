---
title: "Sorting and Limiting Results — ORDER BY, LIMIT, and OFFSET"
description: "Sort query results with ORDER BY, break ties properly, control where NULLs go, and return top-N lists and pages with LIMIT and OFFSET."
order: 6
module: "shaping-results"
module_title: "Shaping Results"
tags: ["sql", "beginner", "order by", "limit", "offset", "pagination"]
prev_slug: "filtering-with-where"
next_slug: "null-values"
---

# Sorting and Limiting Results — ORDER BY, LIMIT, and OFFSET

## What You'll Learn
- How `ORDER BY` sorts results ascending or descending
- How to sort by several columns and why tie-breakers matter
- Where `NULL` values land when you sort, and how to control it
- How `LIMIT` and `OFFSET` return top-N lists and pages
- The equivalent syntax in SQL Server and Oracle

## ORDER BY — The Only Way to Get a Guaranteed Order

You saw in Lesson 2 that a table has no built-in order. If the order of rows matters, and it usually does when people read the result, you must ask for it:

```sql
SELECT name, price
FROM products
ORDER BY price;
```

| name | price |
|---|---|
| Wireless Mouse | 25.00 |
| Desk Lamp | 32.00 |
| USB-C Hub | 39.50 |
| Laptop Stand | 45.00 |
| HD Webcam | 59.99 |
| Bluetooth Speaker | 79.00 |
| Mechanical Keyboard | 89.00 |
| Noise-Cancelling Headphones | 199.00 |
| 27-inch Monitor | 249.00 |
| Standing Desk | 399.00 |

The default direction is ascending (`ASC`): smallest numbers, earliest dates, and A-to-Z text first. Add `DESC` for the reverse:

```sql
SELECT name, signup_date
FROM customers
ORDER BY signup_date DESC;
```

`ORDER BY` comes after `WHERE` in the query. The database filters first, then sorts what's left. Sorting fewer rows is faster, which is one reason filtering early is good practice.

## Sorting by Several Columns

List each customer's orders, newest first within each customer:

```sql
SELECT order_id, customer_id, order_date
FROM orders
ORDER BY customer_id, order_date DESC;
```

First 6 rows:

| order_id | customer_id | order_date |
|---|---|---|
| 112 | 1 | 2025-08-01 |
| 103 | 1 | 2025-03-18 |
| 101 | 1 | 2025-03-02 |
| 108 | 2 | 2025-06-02 |
| 102 | 2 | 2025-03-05 |
| 106 | 3 | 2025-04-15 |

The database sorts by `customer_id` first. Only when two rows have the same `customer_id` does it look at `order_date`. Each column has its own direction: `customer_id` is ascending (the default) and `order_date` is descending.

You can also sort by an alias or a calculation:

```sql
SELECT order_id, quantity * unit_price AS line_total
FROM order_items
ORDER BY line_total DESC;
```

This works because `ORDER BY` runs *after* `SELECT`, so the alias already exists. (`WHERE` runs before `SELECT`, which is why most engines reject the alias there. SQLite happens to accept it, but don't rely on that.)

## Ties — The Hidden Source of "Random" Results

Look at the top of that last query:

| order_id | line_total |
|---|---|
| 102 | 249.00 |
| 105 | 249.00 |
| 109 | 249.00 |

Three order lines tie at 249.00. Which one comes first? **The database is free to choose**, and the choice can change between runs, after an upgrade, or once the table grows. If someone asks for "the top 2", your answer could differ from a colleague's while both queries are "correct".

The fix is a **tie-breaker**: add a column that's unique, usually the primary key, at the end of `ORDER BY`.

```sql
SELECT order_id, product_id, quantity * unit_price AS line_total
FROM order_items
ORDER BY line_total DESC, order_id, product_id;
```

Now the order is fully determined. Make this a habit for any query whose order matters, especially with `LIMIT`.

## Where Do NULLs Go?

```sql
SELECT name, city
FROM customers
ORDER BY city, name;
```

| name | city |
|---|---|
| Lena Fischer | NULL |
| Sara Lopez | Austin |
| Priya Nair | Bengaluru |
| Tom Becker | Berlin |
| Arjun Das | Chennai |
| Asha Menon | Chennai |
| Omar Haddad | Dubai |
| Emma Clarke | London |
| Rahul Verma | Mumbai |
| Kenji Sato | Tokyo |

In SQLite, MySQL, and SQL Server, `NULL` sorts **first** in ascending order ([SQL Server ORDER BY](https://learn.microsoft.com/sql/t-sql/queries/select-order-by-clause-transact-sql)). In PostgreSQL and Oracle, it sorts **last** ([PostgreSQL SELECT](https://www.postgresql.org/docs/current/sql-select.html)). Same query, different engines, different first row.

To make it explicit, SQLite (3.30 and later: [release notes](https://www.sqlite.org/releaselog/3_30_0.html)), PostgreSQL, and Oracle support `NULLS FIRST` and `NULLS LAST`:

```sql
SELECT name, city
FROM customers
ORDER BY city NULLS LAST, name;
```

MySQL and SQL Server don't support that syntax. A portable trick that works everywhere sorts on a "is it missing?" flag first:

```sql
SELECT name, city
FROM customers
ORDER BY CASE WHEN city IS NULL THEN 1 ELSE 0 END, city, name;
```

You'll learn `CASE` properly in Lesson 9.

## LIMIT — Top-N Lists

The three most expensive products:

```sql
SELECT name, price
FROM products
ORDER BY price DESC
LIMIT 3;
```

| name | price |
|---|---|
| Standing Desk | 399.00 |
| 27-inch Monitor | 249.00 |
| Noise-Cancelling Headphones | 199.00 |

`LIMIT` without `ORDER BY` returns *some* 3 rows, not the "first" 3. That's fine for a quick peek at a table, and meaningless for anything else.

## OFFSET — Pages of Results

`OFFSET` skips rows before `LIMIT` starts counting. Products ranked 4 to 6 by price:

```sql
SELECT name, price
FROM products
ORDER BY price DESC
LIMIT 3 OFFSET 3;
```

| name | price |
|---|---|
| Mechanical Keyboard | 89.00 |
| Bluetooth Speaker | 79.00 |
| HD Webcam | 59.99 |

That's how many apps build "page 2" of a list: page *n* with *k* rows per page uses `LIMIT k OFFSET (n - 1) * k`.

Two warnings about `OFFSET`:

- **It gets slower as pages go deeper.** `OFFSET 100000` still makes the database read and throw away 100,000 rows. For deep pagination, apps use "keyset" pagination instead: `WHERE price < last_price_seen ORDER BY price DESC LIMIT 20`.
- **Pages can overlap or skip rows** if the data changes between requests or if the sort has ties. A unique tie-breaker helps with the second problem.

## Dialect Differences

`LIMIT` and `OFFSET` work in SQLite, PostgreSQL, and MySQL. Other engines use different words for the same idea:

```sql
-- SQL Server
SELECT TOP 3 name, price
FROM products
ORDER BY price DESC;

-- SQL standard: Oracle 12c+, PostgreSQL, SQL Server 2012+ (with ORDER BY)
SELECT name, price
FROM products
ORDER BY price DESC
OFFSET 0 ROWS FETCH NEXT 3 ROWS ONLY;
```

These lines won't run in SQLite. They're here so you recognize them at work. SQL Server added `OFFSET` and `FETCH` in SQL Server 2012 ([ORDER BY clause](https://learn.microsoft.com/sql/t-sql/queries/select-order-by-clause-transact-sql)).

## Common Mistakes

- **Expecting an order without `ORDER BY`.** It may look sorted today and not tomorrow.
- **`LIMIT` without `ORDER BY`.** "Top 10" of an unsorted result is just 10 rows.
- **No tie-breaker.** Ties make top-N lists and pages unstable. End `ORDER BY` with a unique column.
- **Assuming NULLs sort the same everywhere.** They don't. Be explicit if it matters.
- **Deep `OFFSET` pagination on big tables.** It reads every skipped row. Use keyset pagination for large datasets.

## Practice

Use the store database from Lesson 3.

**1.** Show the three cheapest products, with ties broken by name.

<details><summary>Show answer</summary>

```sql
SELECT name, price
FROM products
ORDER BY price, name
LIMIT 3;
```

| name | price |
|---|---|
| Wireless Mouse | 25.00 |
| Desk Lamp | 32.00 |
| USB-C Hub | 39.50 |

Sorting by `name` as well makes the result the same on every run, even if two products share a price.

</details>

**2.** Customers are shown three per page, newest sign-up first. Show page 2.

<details><summary>Show answer</summary>

```sql
SELECT name, signup_date
FROM customers
ORDER BY signup_date DESC, customer_id
LIMIT 3 OFFSET 3;
```

| name | signup_date |
|---|---|
| Emma Clarke | 2025-05-02 |
| Kenji Sato | 2025-04-11 |
| Sara Lopez | 2025-03-22 |

Page 2 skips the first three rows with `OFFSET 3`. The extra `customer_id` in `ORDER BY` keeps the pages stable if two customers signed up on the same day.

</details>

## Key Takeaways

- `ORDER BY` is the only way to guarantee row order. Default is ascending. Use `DESC` for descending.
- Multiple sort columns are applied left to right, each with its own direction.
- `ORDER BY` can use `SELECT` aliases because it runs after `SELECT`.
- Add a unique tie-breaker to make results repeatable.
- `NULL` placement differs by engine. Use `NULLS LAST` or a `CASE` flag to control it.
- `LIMIT` returns top-N rows. `OFFSET` skips rows for paging, but gets slow on deep pages.

## Next Lesson

`NULL` has now surprised you three times: in `WHERE`, in `DISTINCT`, and in `ORDER BY`. In **Lesson 7: NULL — The Value That Isn't There**, you'll learn the rules behind it, plus `IS NULL`, `COALESCE`, and the classic `NOT IN` trap.
