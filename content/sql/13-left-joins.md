---
title: "Left Joins — Keeping Rows Without a Match"
description: "Use LEFT JOIN to keep every row from one table even when nothing matches in the other. Find the customer who never ordered, count zeros correctly, and avoid the ON versus WHERE trap. Covers RIGHT and FULL OUTER JOIN too."
order: 13
module: "joins"
module_title: "Joins"
tags: ["sql", "joins", "left join", "outer join", "beginner"]
prev_slug: "inner-joins"
next_slug: "self-and-cross-joins"
last_reviewed: "2026-12-28"
---

# Left Joins — Keeping Rows Without a Match

## What You'll Learn
- How `LEFT JOIN` differs from `INNER JOIN`
- How to find rows with no match, such as customers who never ordered
- Why `COUNT(column)` gives the right zeros after a left join and `COUNT(*)` doesn't
- The `ON` versus `WHERE` trap that silently turns a left join back into an inner join
- What `RIGHT JOIN` and `FULL OUTER JOIN` do, and which engines support them

## The Problem With Inner Joins

In the last lesson, every result lost Omar Haddad. He signed up in August 2025 but has never ordered, so an inner join between `customers` and `orders` has nothing to pair him with and drops him. For a question like "how many orders has each customer placed?", that's wrong. Omar's answer is zero, and a report that leaves him out hides the fact that some sign-ups never buy.

An **outer join** keeps rows that found no match. The most common kind is the left join.

## LEFT JOIN Keeps Every Row on the Left

```sql
SELECT c.name, o.order_id
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
ORDER BY c.customer_id, o.order_id;
```

| name | order_id |
|---|---|
| Asha Menon | 101 |
| Asha Menon | 103 |
| Asha Menon | 112 |
| Rahul Verma | 102 |
| Rahul Verma | 108 |
| Priya Nair | 106 |
| Tom Becker | 104 |
| Tom Becker | 114 |
| Sara Lopez | 105 |
| Sara Lopez | 111 |
| Kenji Sato | 109 |
| Emma Clarke | 107 |
| Emma Clarke | 115 |
| Arjun Das | 110 |
| Lena Fischer | 113 |
| Omar Haddad | NULL |

The rule is simple:

- Every row from the **left** table (the one in `FROM`, here `customers`) appears at least once.
- Where a match exists, the columns from the right table are filled in, exactly as with an inner join.
- Where no match exists, the row still appears, with `NULL` in every column from the right table.

Omar is the last row, with `NULL` as his `order_id`. Customers with several orders still appear several times, once per order, just as they would in an inner join. A left join only **adds** rows for the unmatched; it never removes any.

"Left" simply means "the table written first". `customers LEFT JOIN orders` keeps all customers. `orders LEFT JOIN customers` keeps all orders, which here is the same as an inner join, because every order has a customer. Choose the table whose rows you can't afford to lose and put it first.

You'll also see this written `LEFT OUTER JOIN`. The word `OUTER` is optional and changes nothing.

## Finding Rows With No Match

Since unmatched rows get `NULL` on the right side, you can keep only those rows with a filter on a right-side column that is never `NULL` in real data, such as its primary key:

```sql
SELECT c.customer_id, c.name, c.signup_date
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL;
```

| customer_id | name | signup_date |
|---|---|---|
| 10 | Omar Haddad | 2025-08-19 |

This pattern, a left join followed by `WHERE right_key IS NULL`, is called an **anti-join**. It answers every "which X have no Y?" question: products never sold, students who never submitted, servers that sent no heartbeat today. The same idea finds the product nobody has bought:

```sql
SELECT p.product_id, p.name, p.price
FROM products p
LEFT JOIN order_items oi ON oi.product_id = p.product_id
WHERE oi.order_id IS NULL;
```

| product_id | name | price |
|---|---|---|
| 10 | Standing Desk | 399.00 |

The most expensive product in the catalog has never sold. That's the kind of fact a report built on inner joins would never show you.

Test the key column, not just any column. If you test a right-side column that can legitimately be `NULL` (like a customer's `email`), you'd mix "no match" with "matched, but the value is missing".

## Counting Zeros Correctly

Orders per customer, including Omar:

```sql
SELECT c.name,
       COUNT(o.order_id) AS orders,
       COUNT(*)          AS joined_rows
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
GROUP BY c.customer_id, c.name
ORDER BY orders DESC, c.name;
```

| name | orders | joined_rows |
|---|---|---|
| Asha Menon | 3 | 3 |
| Emma Clarke | 2 | 2 |
| Rahul Verma | 2 | 2 |
| Sara Lopez | 2 | 2 |
| Tom Becker | 2 | 2 |
| Arjun Das | 1 | 1 |
| Kenji Sato | 1 | 1 |
| Lena Fischer | 1 | 1 |
| Priya Nair | 1 | 1 |
| Omar Haddad | 0 | 1 |

Look at Omar's row: `orders` is 0, but `joined_rows` is 1. The left join produced one row for him (with `NULL`s on the right), and `COUNT(*)` counts rows. `COUNT(o.order_id)` counts non-`NULL` values (Lesson 7), so it correctly gives 0.

**After a left join, count a column from the right table, never `*`.** It's one of the most common bugs in reporting SQL, and it inflates every "zero" to one.

`SUM` has a similar issue: summing over only `NULL`s gives `NULL`, not 0 (Lesson 10). Wrap it in `COALESCE` when a zero is the honest answer:

```sql
SELECT p.name,
       COALESCE(SUM(oi.quantity), 0) AS units_sold
FROM products p
LEFT JOIN order_items oi ON oi.product_id = p.product_id
GROUP BY p.product_id, p.name
ORDER BY units_sold, p.name;
```

| name | units_sold |
|---|---|
| Standing Desk | 0 |
| HD Webcam | 2 |
| Laptop Stand | 2 |
| 27-inch Monitor | 3 |
| Bluetooth Speaker | 3 |
| Desk Lamp | 3 |
| Mechanical Keyboard | 3 |
| Noise-Cancelling Headphones | 3 |
| USB-C Hub | 4 |
| Wireless Mouse | 4 |

## The ON Versus WHERE Trap

Now a slightly harder question: *how many **delivered** orders does each customer have, including customers with none?* The natural first attempt puts the status filter in `WHERE`:

```sql
SELECT c.name, COUNT(o.order_id) AS delivered_orders
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.status = 'delivered'
GROUP BY c.customer_id, c.name
ORDER BY delivered_orders DESC, c.name;
```

| name | delivered_orders |
|---|---|
| Asha Menon | 2 |
| Emma Clarke | 1 |
| Kenji Sato | 1 |
| Lena Fischer | 1 |
| Priya Nair | 1 |
| Rahul Verma | 1 |
| Sara Lopez | 1 |
| Tom Becker | 1 |

Only 8 customers. Omar and Arjun Das (whose one order is still pending) have disappeared, even though we wrote `LEFT JOIN`. Here's why. The join runs first and keeps Omar with `NULL` in `o.status`. Then `WHERE` runs, and `NULL = 'delivered'` is unknown, so his row is thrown away. Arjun's only row has `status = 'pending'`, so it goes too. The `WHERE` filter on a right-side column has quietly turned the left join into an inner join.

Move the condition into `ON`:

```sql
SELECT c.name, COUNT(o.order_id) AS delivered_orders
FROM customers c
LEFT JOIN orders o
       ON o.customer_id = c.customer_id
      AND o.status = 'delivered'
GROUP BY c.customer_id, c.name
ORDER BY delivered_orders DESC, c.name;
```

| name | delivered_orders |
|---|---|
| Asha Menon | 2 |
| Emma Clarke | 1 |
| Kenji Sato | 1 |
| Lena Fischer | 1 |
| Priya Nair | 1 |
| Rahul Verma | 1 |
| Sara Lopez | 1 |
| Tom Becker | 1 |
| Arjun Das | 0 |
| Omar Haddad | 0 |

All 10 customers, with honest zeros. The difference:

- A condition in `ON` decides **which right-side rows count as a match**. Rows on the left survive regardless.
- A condition in `WHERE` decides **which finished rows survive**, after the join.

Rule of thumb: in a left join, conditions on the **right** table go in `ON`. Conditions on the **left** table (for example, "only customers from India") go in `WHERE`. With inner joins it makes no difference where you put them, which is exactly why this trap surprises people.

## Worked Example: Spend per Customer, Everyone Included

Marketing wants a list of every customer and how much they've spent on orders that weren't cancelled, so they can spot people who signed up and stopped. That needs two left joins in a row, with the cancelled filter in `ON`:

```sql
SELECT c.name,
       COUNT(DISTINCT o.order_id)                    AS orders,
       COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS spent
FROM customers c
LEFT JOIN orders o
       ON o.customer_id = c.customer_id
      AND o.status <> 'cancelled'
LEFT JOIN order_items oi ON oi.order_id = o.order_id
GROUP BY c.customer_id, c.name
ORDER BY spent DESC, c.name;
```

| name | orders | spent |
|---|---|---|
| Asha Menon | 3 | 550.00 |
| Kenji Sato | 1 | 448.00 |
| Emma Clarke | 2 | 367.00 |
| Rahul Verma | 2 | 288.50 |
| Priya Nair | 1 | 109.99 |
| Tom Becker | 1 | 109.00 |
| Lena Fischer | 1 | 99.49 |
| Sara Lopez | 1 | 57.00 |
| Arjun Das | 1 | 45.00 |
| Omar Haddad | 0 | 0.00 |

Three choices make this correct:

1. **Both joins are left joins.** If the second were an inner join, Omar's row (with `NULL` in `o.order_id`) would find no order lines and be dropped, undoing the first left join. Once you start a left join chain, keep later joins left unless you mean to drop rows.
2. **The status filter is in `ON`.** In `WHERE`, it would remove Omar again.
3. **Orders are counted with `DISTINCT`.** Each order appears once per order line after the second join, so `COUNT(o.order_id)` would count lines, not orders. Lesson 15 is all about this kind of duplication.

## RIGHT JOIN and FULL OUTER JOIN

A `RIGHT JOIN` is a left join written the other way round: it keeps every row of the table written second. `orders RIGHT JOIN customers` gives the same rows as `customers LEFT JOIN orders`. Most teams never use it, because a query reads more easily when the table you're keeping comes first. MySQL's own manual recommends `LEFT JOIN` over `RIGHT JOIN` for portability ([MySQL 8.4 Reference Manual, JOIN Clause](https://dev.mysql.com/doc/refman/8.4/en/join.html)).

A `FULL OUTER JOIN` keeps unmatched rows from **both** sides. It's useful when reconciling two lists, such as orders in the shop system against payments in the bank feed, where either side can have rows the other lacks. Support varies:

- PostgreSQL ([SELECT](https://www.postgresql.org/docs/current/sql-select.html)), SQL Server ([FROM clause plus JOIN](https://learn.microsoft.com/sql/t-sql/queries/from-transact-sql)) and Oracle ([Joins](https://docs.oracle.com/en/database/oracle/oracle-database/21/sqlrf/Joins.html)) support it.
- SQLite added `RIGHT` and `FULL OUTER JOIN` in version 3.39.0 ([SQLite release notes, June 2022](https://www.sqlite.org/releaselog/3_39_0.html)). Check yours with `SELECT sqlite_version();`.
- MySQL doesn't have it: its join syntax lists `LEFT` and `RIGHT` outer joins only ([MySQL 8.4 Reference Manual, JOIN Clause](https://dev.mysql.com/doc/refman/8.4/en/join.html)). The usual workaround is a left join, then `UNION ALL` with a right join filtered to the rows the left join missed (`WHERE left_table.key IS NULL`). You'll understand it after Lesson 16.

## Common Mistakes

- **Filtering the right table in `WHERE`.** It removes the unmatched rows and turns the left join into an inner join. Put right-side conditions in `ON`.
- **`COUNT(*)` after a left join.** It counts the placeholder row, so every zero becomes one. Count a right-side key.
- **Testing the wrong column for `IS NULL`.** In an anti-join, test the right table's primary key, not a column that can be `NULL` on its own.
- **Following a left join with an inner join.** The inner join drops the rows the left join just kept. Keep the chain left.
- **Forgetting `COALESCE` on sums.** A customer with no orders shows `NULL` spend instead of 0.

## Practice

**1.** List the customers who have **no** delivered orders, including those with no orders at all.

<details><summary>Show answer</summary>

```sql
SELECT c.name
FROM customers c
LEFT JOIN orders o
       ON o.customer_id = c.customer_id
      AND o.status = 'delivered'
WHERE o.order_id IS NULL
ORDER BY c.name;
```

| name |
|---|
| Arjun Das |
| Omar Haddad |

The status filter goes in `ON` so that customers whose orders exist but aren't delivered still survive the join with `NULL`s, and the `WHERE ... IS NULL` keeps exactly those.

</details>

**2.** For each product category, show how many products it has and how many of them have sold at least once.

<details><summary>Show answer</summary>

```sql
SELECT p.category,
       COUNT(DISTINCT p.product_id)  AS products,
       COUNT(DISTINCT oi.product_id) AS products_sold
FROM products p
LEFT JOIN order_items oi ON oi.product_id = p.product_id
GROUP BY p.category
ORDER BY p.category;
```

| category | products | products_sold |
|---|---|---|
| Accessories | 3 | 3 |
| Audio | 2 | 2 |
| Displays | 1 | 1 |
| Furniture | 3 | 2 |
| Video | 1 | 1 |

`COUNT(DISTINCT oi.product_id)` ignores the `NULL` from the unsold Standing Desk, so Furniture shows 2 of 3.

</details>

**3.** A colleague's query returns 4 rows but should return 10, one per customer. Fix it.

```sql
SELECT c.name, COUNT(*) AS shipped_or_pending
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.status IN ('shipped', 'pending')
GROUP BY c.customer_id, c.name;
```

<details><summary>Show answer</summary>

Two bugs: the status filter is in `WHERE`, which drops customers without such orders, and `COUNT(*)` would count their placeholder row as 1.

```sql
SELECT c.name, COUNT(o.order_id) AS shipped_or_pending
FROM customers c
LEFT JOIN orders o
       ON o.customer_id = c.customer_id
      AND o.status IN ('shipped', 'pending')
GROUP BY c.customer_id, c.name
ORDER BY shipped_or_pending DESC, c.name;
```

| name | shipped_or_pending |
|---|---|
| Arjun Das | 1 |
| Asha Menon | 1 |
| Emma Clarke | 1 |
| Rahul Verma | 1 |
| Kenji Sato | 0 |
| Lena Fischer | 0 |
| Omar Haddad | 0 |
| Priya Nair | 0 |
| Sara Lopez | 0 |
| Tom Becker | 0 |

</details>

## Key Takeaways

- `LEFT JOIN` keeps every row of the first table and fills `NULL`s where the second table has no match.
- `LEFT JOIN ... WHERE right_key IS NULL` finds rows with no match (an anti-join).
- After a left join, count a right-side column and wrap sums in `COALESCE`.
- Conditions on the right table belong in `ON`. In `WHERE`, they cancel the left join.
- `RIGHT JOIN` is a mirrored left join. `FULL OUTER JOIN` keeps both sides, but MySQL doesn't support it.

## Next Lesson

So far each join has linked two different tables. In **Lesson 14: Self Joins and Cross Joins**, you'll join a table to itself to find customers in the same city and products bought together, and build every combination of two lists on purpose with `CROSS JOIN`.
