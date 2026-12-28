---
title: "Inner Joins — Combining Tables Row by Row"
description: "Combine rows from two or more tables with INNER JOIN. Learn how ON matches rows, why table aliases matter, how to chain three and four tables, and how to report revenue by product name instead of ID."
order: 12
module: "joins"
module_title: "Joins"
tags: ["sql", "joins", "inner join", "beginner"]
prev_slug: "group-by-and-having"
next_slug: "left-joins"
last_reviewed: "2026-12-28"
---

# Inner Joins — Combining Tables Row by Row

## What You'll Learn
- What a join does, in terms of rows going in and rows coming out
- How `INNER JOIN ... ON` matches rows between two tables
- Why table aliases make joins readable, and when they're required
- How to chain three or four tables in one query
- How joins combine with `WHERE`, `GROUP BY`, and `ORDER BY`

## Why Joins Exist

In Lesson 2 you saw that the store splits its data across four tables, so each fact is stored once. An order row holds a `customer_id`, not the customer's name. An order line holds a `product_id`, not the product's name. That design keeps the data consistent, but it means almost every real question needs more than one table:

- *Which city did order 104 ship to?* The order is in `orders`, the city is in `customers`.
- *Which product earned the most?* Revenue is in `order_items`, product names are in `products`.
- *How much did each country spend?* That needs three tables.

A **join** puts the pieces back together. It reads rows from two tables and produces new, wider rows by pairing up the rows that belong together.

## Your First Join

Show each order with the name and city of the customer who placed it:

```sql
SELECT o.order_id, o.order_date, c.name, c.city
FROM orders o
INNER JOIN customers c ON c.customer_id = o.customer_id
ORDER BY o.order_id
LIMIT 5;
```

| order_id | order_date | name | city |
|---|---|---|---|
| 101 | 2025-03-02 | Asha Menon | Chennai |
| 102 | 2025-03-05 | Rahul Verma | Mumbai |
| 103 | 2025-03-18 | Asha Menon | Chennai |
| 104 | 2025-04-01 | Tom Becker | Berlin |
| 105 | 2025-04-09 | Sara Lopez | Austin |

Read it in three parts:

1. `FROM orders o` starts with the `orders` table and gives it the short name `o`.
2. `INNER JOIN customers c` brings in `customers`, nicknamed `c`.
3. `ON c.customer_id = o.customer_id` is the **join condition**: pair an order with a customer when their `customer_id` values are equal.

For every row in `orders`, the database finds the rows in `customers` where the condition is true and glues the two together. Order 101 has `customer_id = 1`, customer 1 is Asha Menon in Chennai, so the output row holds columns from both.

The word `INNER` is optional. `JOIN` on its own means `INNER JOIN` in every major database. This course writes plain `JOIN` from here on.

## What an Inner Join Keeps

An inner join keeps only rows that **found a match**. Every order in our store has a valid customer, so this join returns all 15 orders:

```sql
SELECT COUNT(*) AS joined_rows
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id;
```

| joined_rows |
|---|
| 15 |

Now count from the other side. How many customers appear?

```sql
SELECT COUNT(DISTINCT c.customer_id) AS customers_in_result
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id;
```

| customers_in_result |
|---|
| 9 |

Nine of our ten customers. Omar Haddad has never ordered, so no order row matches him, and an inner join drops him silently. That's often exactly what you want: "customers with orders". When it isn't, you need a left join, which is the whole of the next lesson.

## Aliases: Short Names That Remove Ambiguity

Both tables have a column called `customer_id`. If you wrote `WHERE customer_id = 1` in a join, the database wouldn't know which table you meant, and most engines stop with an "ambiguous column" error. Prefixing every column with its table removes the doubt.

You could write the full table name each time (`customers.customer_id`), but aliases keep joins short. Common conventions:

- Use the first letter or two of the table: `o` for `orders`, `oi` for `order_items`.
- Prefix **every** column in a join query, even unambiguous ones. A reader shouldn't have to know the schema to see where `city` comes from.
- Use `AS` for column aliases and leave it off for table aliases. Both forms work, and Oracle doesn't accept `AS` before a table alias.

## Joining Three and Four Tables

Joins chain. Each `JOIN` adds one more table to the rows you've built so far. Here is everything Asha has bought, with product names:

```sql
SELECT o.order_id,
       p.name                      AS product,
       oi.quantity,
       oi.quantity * oi.unit_price AS line_total
FROM customers c
JOIN orders o       ON o.customer_id = c.customer_id
JOIN order_items oi ON oi.order_id   = o.order_id
JOIN products p     ON p.product_id  = oi.product_id
WHERE c.name = 'Asha Menon'
ORDER BY o.order_id, p.name;
```

| order_id | product | quantity | line_total |
|---|---|---|---|
| 101 | Mechanical Keyboard | 1 | 89.00 |
| 101 | Wireless Mouse | 1 | 25.00 |
| 103 | Noise-Cancelling Headphones | 1 | 199.00 |
| 103 | USB-C Hub | 2 | 79.00 |
| 112 | Bluetooth Speaker | 2 | 158.00 |

Follow the path: customer → their orders → the lines in those orders → the product on each line. Each `ON` uses the key that links two neighbouring tables, exactly the arrows in the diagram from Lesson 2. If you're ever unsure how to write a join, draw that path first.

The order of the `JOIN` clauses doesn't change an inner join's result. You could start from `products` and walk the other way. The database's optimizer picks its own order anyway. Write them in the order that reads most naturally for the question.

## Worked Example: Revenue by Product Name

Lesson 11 ended with a top-products report that could only show product IDs. With a join, it shows names:

```sql
SELECT p.name,
       SUM(oi.quantity)                AS units,
       SUM(oi.quantity * oi.unit_price) AS revenue
FROM order_items oi
JOIN products p ON p.product_id = oi.product_id
GROUP BY p.product_id, p.name
ORDER BY revenue DESC, p.name
LIMIT 5;
```

| name | units | revenue |
|---|---|---|
| 27-inch Monitor | 3 | 747.00 |
| Noise-Cancelling Headphones | 3 | 597.00 |
| Mechanical Keyboard | 3 | 267.00 |
| Bluetooth Speaker | 3 | 237.00 |
| USB-C Hub | 4 | 158.00 |

Two details are worth copying:

- **Group by the key and the label.** Grouping by `p.name` alone would merge two different products that happened to share a name. Grouping by `p.product_id, p.name` keeps them apart and still lets you show the name.
- **Join first, then group.** The database builds the joined rows, then `GROUP BY` collapses them. The clause order from Lesson 11 still holds, with `JOIN` as part of `FROM`: `FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT`.

Lesson 10 noted that its revenue total included cancelled orders, because `order_items` doesn't know an order's status. Now you can fix that and split it by category at the same time: revenue by category, **excluding cancelled orders**. The status lives in `orders`, the category in `products`, and the money in `order_items`, so all three join together:

```sql
SELECT p.category,
       SUM(oi.quantity * oi.unit_price) AS revenue
FROM order_items oi
JOIN orders o   ON o.order_id   = oi.order_id
JOIN products p ON p.product_id = oi.product_id
WHERE o.status <> 'cancelled'
GROUP BY p.category
ORDER BY revenue DESC;
```

| category | revenue |
|---|---|
| Audio | 834.00 |
| Displays | 498.00 |
| Accessories | 436.00 |
| Furniture | 186.00 |
| Video | 119.98 |

The five categories add up to 2,073.98. Compare that with the 2,411.98 from Lesson 10. The two cancelled orders (105 and 114) are gone, so the number now means "money from orders that weren't cancelled". Whether pending orders should count too is a business decision. The join just makes it possible to ask.

## USING: A Shortcut When Key Names Match

When both tables name the key column identically, `USING` is a shorter way to write the condition:

```sql
SELECT o.order_id, c.name
FROM orders o
JOIN customers c USING (customer_id)
WHERE o.order_id IN (101, 102);
```

| order_id | name |
|---|---|
| 101 | Asha Menon |
| 102 | Rahul Verma |

`USING (customer_id)` means `ON o.customer_id = c.customer_id`, and the output has a single `customer_id` column instead of two. SQLite ([SELECT](https://www.sqlite.org/lang_select.html)), PostgreSQL ([SELECT](https://www.postgresql.org/docs/current/sql-select.html)) and MySQL ([JOIN Clause](https://dev.mysql.com/doc/refman/8.4/en/join.html)) support it. SQL Server's join syntax takes only `ON` ([FROM clause plus JOIN](https://learn.microsoft.com/sql/t-sql/queries/from-transact-sql)), so if your team may switch engines, `ON` is the portable choice.

## The Old Comma Syntax

You'll meet joins written like this in older code:

```sql
SELECT o.order_id, c.name
FROM orders o, customers c
WHERE c.customer_id = o.customer_id
  AND o.order_id IN (101, 102);
```

| order_id | name |
|---|---|
| 101 | Asha Menon |
| 102 | Rahul Verma |

It gives the same result, but the join condition is mixed in with ordinary filters. Forget it, and you get every order paired with every customer: 15 × 10 = 150 rows of nonsense. Lesson 14 shows that kind of "cross join" on purpose. Write `JOIN ... ON` so the matching rule sits next to the table it belongs to.

## Common Mistakes

- **Unqualified column names.** `SELECT customer_id` in a join is ambiguous in most engines. Prefix every column.
- **Joining on the wrong pair of columns.** `ON o.order_id = c.customer_id` runs without error and returns rubbish, because both are integers. Check that each `ON` follows a real key relationship.
- **Expecting unmatched rows.** An inner join drops rows with no partner, so "all customers" quietly becomes "customers who ordered". If missing rows matter, use a left join.
- **Grouping by the label only.** Group by the key plus the label, so two products with the same name stay separate.

## Practice

Use the store database from Lesson 3.

**1.** List every order with status `pending`, showing the order ID, the customer's name, and their email address.

<details><summary>Show answer</summary>

```sql
SELECT o.order_id, c.name, c.email
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
WHERE o.status = 'pending'
ORDER BY o.order_id;
```

| order_id | name | email |
|---|---|---|
| 110 | Arjun Das | arjun.das@example.com |
| 115 | Emma Clarke | emma.c@example.com |

</details>

**2.** How many units of each category were sold in orders that are `delivered`? Show the category and units, highest first.

<details><summary>Show answer</summary>

```sql
SELECT p.category, SUM(oi.quantity) AS units
FROM order_items oi
JOIN orders o   ON o.order_id   = oi.order_id
JOIN products p ON p.product_id = oi.product_id
WHERE o.status = 'delivered'
GROUP BY p.category
ORDER BY units DESC, p.category;
```

| category | units |
|---|---|
| Accessories | 9 |
| Furniture | 4 |
| Audio | 3 |
| Displays | 2 |
| Video | 2 |

</details>

**3.** Which country's customers spent the most on orders that weren't cancelled? Show each country and its revenue.

<details><summary>Show answer</summary>

```sql
SELECT c.country,
       SUM(oi.quantity * oi.unit_price) AS revenue
FROM customers c
JOIN orders o       ON o.customer_id = c.customer_id
JOIN order_items oi ON oi.order_id   = o.order_id
WHERE o.status <> 'cancelled'
GROUP BY c.country
ORDER BY revenue DESC, c.country;
```

| country | revenue |
|---|---|
| India | 993.49 |
| Japan | 448.00 |
| UK | 367.00 |
| Germany | 208.49 |
| USA | 57.00 |

India leads, partly because four of our ten customers live there. Revenue per customer would tell a different story, and you'll be able to calculate it cleanly after Lesson 15.

</details>

## Key Takeaways

- A join pairs rows from two tables using a condition in `ON`, usually a foreign key equal to a primary key.
- `INNER JOIN` (or plain `JOIN`) keeps only rows that found a match on both sides.
- Prefix every column with a table alias in join queries.
- Chain joins along the key path between tables. For inner joins, the order of the `JOIN` clauses doesn't change the result.
- Joins happen in `FROM`, before `WHERE` and `GROUP BY`, so you can filter and aggregate on columns from any joined table.

## Next Lesson

Omar Haddad vanished from every result in this lesson, because he has no orders. In **Lesson 13: Left Joins**, you'll keep rows that have no match, find the customer who never ordered and the product nobody bought, and learn the `ON` versus `WHERE` trap that catches almost everyone once.
