---
title: "UNION, INTERSECT, and EXCEPT — Combining Query Results"
description: "Stack query results with UNION and UNION ALL, find rows two results share with INTERSECT, and subtract one result from another with EXCEPT. Learn the column rules, why UNION removes duplicates, and when set operations beat joins."
order: 16
module: "joins"
module_title: "Joins"
tags: ["sql", "union", "intersect", "except", "set operations", "beginner"]
prev_slug: "join-pitfalls"
next_slug: null
last_reviewed: "2026-12-28"
---

# UNION, INTERSECT, and EXCEPT — Combining Query Results

## What You'll Learn
- How set operations differ from joins
- How `UNION` and `UNION ALL` stack results, and why the difference matters
- The rules every set operation follows on columns, names, and sorting
- How `INTERSECT` finds rows two results share and `EXCEPT` finds rows only one has
- When a set operation is clearer than a join, and when it isn't

## Joins Add Columns, Set Operations Add Rows

Every query in this module so far has combined tables **side by side**: a join takes a row from one table and widens it with columns from another. Set operations work **top to bottom**. They take two complete query results with the same columns and combine their rows:

- `UNION` puts the rows of both results together.
- `INTERSECT` keeps rows that appear in both.
- `EXCEPT` keeps rows from the first result that don't appear in the second.

You've already met one: the row-count check in Lesson 3 stacked four `SELECT COUNT(*)` queries with `UNION ALL`.

## UNION ALL: Stack Everything

A customer timeline, showing Asha's sign-up and her orders in one list:

```sql
SELECT 'signup' AS event, customer_id AS id, signup_date AS event_date
FROM customers
WHERE customer_id = 1
UNION ALL
SELECT 'order', order_id, order_date
FROM orders
WHERE customer_id = 1
ORDER BY event_date;
```

| event | id | event_date |
|---|---|---|
| signup | 1 | 2025-01-14 |
| order | 101 | 2025-03-02 |
| order | 103 | 2025-03-18 |
| order | 112 | 2025-08-01 |

Each half is an ordinary query. `UNION ALL` places the second result's rows under the first. Three rules apply to every set operation:

1. **Same number of columns.** Both halves here return three. A mismatch is an error.
2. **Matching types, column by column.** Position matters, not names. The first column of the second query lines up with the first column of the first query, whatever it's called. Strict engines like PostgreSQL reject mismatched types, and SQLite will happily stack a date on top of a name, so line the columns up deliberately.
3. **Names come from the first query.** That's why the aliases `event`, `id`, and `event_date` are written once, in the first half.

`ORDER BY` sorts the **combined** result, so it goes once, at the very end. Without brackets, an `ORDER BY` inside a half is an error. Some engines, such as PostgreSQL and MySQL, accept one inside brackets around a half, but it rarely does what you hope, so sort the combined result.

## UNION Removes Duplicates

`UNION` without `ALL` stacks the rows and then removes duplicates, like `DISTINCT` across the whole result:

```sql
SELECT city FROM customers WHERE country = 'India'
UNION
SELECT city FROM customers WHERE country = 'India';
```

| city |
|---|
| Bengaluru |
| Chennai |
| Mumbai |

Each half returns four rows: Chennai twice, Mumbai and Bengaluru. `UNION` returns each distinct city once. `UNION ALL` would return all eight rows.

Which should you use?

- **`UNION ALL` by default.** It's faster, because the database doesn't have to sort or hash the result to find duplicates, and it never throws away rows you meant to keep.
- **`UNION` when duplicates are genuinely wrong**, for example combining two mailing lists where the same address may appear in both.

The classic bug is using `UNION` on rows that are legitimately identical. If two different customers each order one Desk Lamp at 32.00 on the same day, a `UNION` of their order lines (without IDs) collapses them into one, and your revenue drops by 32.00 with no error.

## Worked Example: A Data-Quality Report

A data team wants one list of every customer record with a problem, labelled by the problem. Each check is a different query, and `UNION ALL` combines them:

```sql
SELECT name, 'no email' AS issue
FROM customers
WHERE email IS NULL
UNION ALL
SELECT name, 'no city'
FROM customers
WHERE city IS NULL
UNION ALL
SELECT c.name, 'never ordered'
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL
ORDER BY name, issue;
```

| name | issue |
|---|---|
| Kenji Sato | no email |
| Lena Fischer | no city |
| Omar Haddad | never ordered |
| Priya Nair | no email |

This pattern scales: each new rule is one more `UNION ALL` block, and the third block shows that each half can be as complex as you like, including joins. `UNION ALL` is right here. `UNION` would keep a customer's two different problems, because the labels differ, but it would also merge two different customers who happen to share a name and the same problem into one row.

A related trick adds a total row under a grouped result:

```sql
SELECT status, COUNT(*) AS orders
FROM orders
GROUP BY status
UNION ALL
SELECT 'TOTAL', COUNT(*)
FROM orders;
```

| status | orders |
|---|---|
| cancelled | 2 |
| delivered | 9 |
| pending | 2 |
| shipped | 2 |
| TOTAL | 15 |

Without an `ORDER BY`, most engines return the halves in the order written, as here, but that isn't guaranteed (Lesson 6). If the total must be last, add a sort column to each half and sort on it. SQLite and PostgreSQL only let a set operation's `ORDER BY` name output columns, not new expressions:

```sql
SELECT status, COUNT(*) AS orders, 0 AS sort_key
FROM orders
GROUP BY status
UNION ALL
SELECT 'TOTAL', COUNT(*), 1
FROM orders
ORDER BY sort_key, status;
```

| status | orders | sort_key |
|---|---|---|
| cancelled | 2 | 0 |
| delivered | 9 | 0 |
| pending | 2 | 0 |
| shipped | 2 | 0 |
| TOTAL | 15 | 1 |

In a report, you'd leave `sort_key` out of the final display.

## INTERSECT: Rows in Both Results

Which customers ordered both **before** June 2025 and **from** June onwards, meaning they came back?

```sql
SELECT customer_id FROM orders WHERE order_date <  '2025-06-01'
INTERSECT
SELECT customer_id FROM orders WHERE order_date >= '2025-06-01';
```

| customer_id |
|---|
| 1 |
| 2 |
| 4 |
| 5 |
| 7 |

`INTERSECT` keeps the rows present in both results, without duplicates. Five of the nine customers who have ordered returned for a second order later in the year. To show names, use the intersection as a list for `IN`:

```sql
SELECT name
FROM customers
WHERE customer_id IN (
    SELECT customer_id FROM orders WHERE order_date <  '2025-06-01'
    INTERSECT
    SELECT customer_id FROM orders WHERE order_date >= '2025-06-01'
)
ORDER BY name;
```

| name |
|---|
| Asha Menon |
| Emma Clarke |
| Rahul Verma |
| Sara Lopez |
| Tom Becker |

A query inside brackets like this is a subquery, the main topic of Module 4.

## EXCEPT: Rows Only in the First Result

Which customers have never ordered?

```sql
SELECT customer_id FROM customers
EXCEPT
SELECT customer_id FROM orders;
```

| customer_id |
|---|
| 10 |

`EXCEPT` returns rows of the first result that don't appear in the second, without duplicates. Order matters: swap the halves and you'd get "customers in `orders` who aren't in `customers`", which is empty in our store, and is exactly how you'd hunt for orphaned orders in a messier database.

The same question was answered in Lesson 13 with a left join and `WHERE o.order_id IS NULL`. Both are correct. The differences:

- **`EXCEPT` compares whole rows**, so both halves must select the same columns. To show Omar's name and sign-up date, you'd need to join back to `customers`. The left join gives you any columns directly.
- **`EXCEPT` treats `NULL`s as equal** when comparing rows. Joins never match on `NULL` (Lesson 14). For key columns, which are never `NULL`, this makes no difference.
- **Readability.** For "IDs in list A that aren't in list B", `EXCEPT` reads almost like the question.

Use whichever is clearer for the question. Module 4 adds a third option, `NOT EXISTS`, and explains why it's safer than `NOT IN`.

## Engine Support

`UNION` and `UNION ALL` work everywhere. The others vary:

- **SQLite** ([SELECT](https://www.sqlite.org/lang_select.html)), **PostgreSQL** ([Combining Queries](https://www.postgresql.org/docs/current/queries-union.html)) and **SQL Server** ([EXCEPT and INTERSECT](https://learn.microsoft.com/sql/t-sql/language-elements/set-operators-except-and-intersect-transact-sql)) support `INTERSECT` and `EXCEPT`.
- **MySQL** added `INTERSECT` and `EXCEPT` in version 8.0.31 ([MySQL 8.0 Reference Manual, Set Operations](https://dev.mysql.com/doc/refman/8.0/en/set-operations.html)). Older MySQL versions need a join or subquery instead.
- **Oracle** has long called `EXCEPT` by the name `MINUS`. Its 21c manual lists both, and says `EXCEPT` is a synonym for `MINUS` with the same meaning ([Oracle Database 21c SQL Language Reference, The Set Operators](https://docs.oracle.com/en/database/oracle/oracle-database/21/sqlrf/The-UNION-ALL-INTERSECT-MINUS-Operators.html)).

Some engines also offer `INTERSECT ALL` and `EXCEPT ALL`, which keep duplicates, such as PostgreSQL ([Combining Queries](https://www.postgresql.org/docs/current/queries-union.html)). SQLite has only `UNION`, `UNION ALL`, `INTERSECT` and `EXCEPT` ([SELECT](https://www.sqlite.org/lang_select.html)). You'll rarely need them.

## Common Mistakes

- **Using `UNION` when you meant `UNION ALL`.** Identical rows that represent different events silently merge.
- **Mismatched column order.** The halves line up by position, so `SELECT name, city` stacked on `SELECT city, name` mixes names into the city column with no error in SQLite.
- **Aliases in the second half.** Column names come from the first query only. Put aliases there.
- **`ORDER BY` inside a half.** Sort once, after the last query.
- **Using `EXCEPT` and expecting extra columns.** It compares whole rows, so every column you select takes part in the comparison.

## Practice

**1.** List the product IDs that have never been sold, using a set operation. Then show the product's name and price.

<details><summary>Show answer</summary>

```sql
SELECT product_id, name, price
FROM products
WHERE product_id IN (
    SELECT product_id FROM products
    EXCEPT
    SELECT product_id FROM order_items
);
```

| product_id | name | price |
|---|---|---|
| 10 | Standing Desk | 399.00 |

Doing the `EXCEPT` on IDs alone, then looking up the details, keeps the comparison on the key. If you put `name` and `price` into the `EXCEPT`, the second half would need them too.

</details>

**2.** Which customers have both a cancelled order and a delivered order? Return their names.

<details><summary>Show answer</summary>

```sql
SELECT name
FROM customers
WHERE customer_id IN (
    SELECT customer_id FROM orders WHERE status = 'cancelled'
    INTERSECT
    SELECT customer_id FROM orders WHERE status = 'delivered'
)
ORDER BY name;
```

| name |
|---|
| Sara Lopez |
| Tom Becker |

Both customers who cancelled an order also have a delivered one. `INTERSECT` ignores dates, though: Sara ordered again after her cancellation, but Tom's delivered order came first and his cancelled one is his latest. To ask "who came back after cancelling", you'd compare dates, as the self join in Lesson 14 did.

</details>

**3.** Build one list of every country the store knows about, whether it has customers or is one of the planned markets, Singapore and Germany. Each country should appear once.

<details><summary>Show answer</summary>

```sql
SELECT country FROM customers
UNION
SELECT 'Singapore'
UNION
SELECT 'Germany'
ORDER BY country;
```

| country |
|---|
| Germany |
| India |
| Japan |
| Singapore |
| UAE |
| UK |
| USA |

`UNION` removes the duplicate Germany. A `SELECT` with no `FROM` returns one row in SQLite, PostgreSQL, MySQL, and SQL Server. Oracle allows it from version 23ai ([Oracle tutorial, SQL features in 23ai](https://docs.oracle.com/en/learn/db23ai-sql-features/index.html)). Older Oracle versions need `FROM dual`.

</details>

## Key Takeaways

- Joins combine tables side by side. Set operations combine whole results top to bottom.
- Every half needs the same number of columns, with matching types by position. Names come from the first half, and `ORDER BY` goes once, at the end.
- `UNION ALL` keeps every row. `UNION` removes duplicates, so use it only when duplicates are wrong.
- `INTERSECT` keeps rows in both results. `EXCEPT` keeps rows only in the first.
- MySQL supports `INTERSECT` and `EXCEPT` from 8.0.31. Oracle also calls `EXCEPT` by the name `MINUS`.

## Next Lesson

Module 3 is complete. You can join tables in every direction, avoid inflated totals, and combine whole results. **Module 4: Subqueries, CTEs, and Window Functions** comes next, starting with **subqueries**: queries inside queries, and why `NOT EXISTS` is safer than `NOT IN`.
