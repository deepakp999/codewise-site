---
title: "Join Pitfalls — Duplicate Rows and Inflated Totals"
description: "Learn why joins multiply rows, how that silently doubles totals and counts, and how to catch it. Covers row grain, joining two one-to-many tables, duplicate keys in lookup tables, and the pre-aggregation pattern that fixes them."
order: 15
module: "joins"
module_title: "Joins"
tags: ["sql", "joins", "fan-out", "data quality", "intermediate"]
prev_slug: "self-and-cross-joins"
next_slug: "union-intersect-except"
last_reviewed: "2026-12-28"
---

# Join Pitfalls — Duplicate Rows and Inflated Totals

## What You'll Learn
- What a table's **grain** is and why it predicts how many rows a join returns
- How joining a one-to-many relationship repeats the "one" side
- Why joining two one-to-many tables to the same parent multiplies totals
- How a duplicate key in a lookup table inflates a report
- The pre-aggregation pattern that fixes all three, and quick checks that catch the problem

## Wrong Totals Look Just as Believable

A join that returns too many rows doesn't raise an error. The query runs, the numbers look plausible, and they go into a slide. This lesson is about the most common way a SQL report ends up wrong: a join quietly repeats rows, and every `SUM` and `COUNT` on top of it grows with them.

The good news is that it's predictable. Once you know each table's grain, you can tell before running a join whether it will repeat rows.

## Grain: What One Row Means

A table's **grain** is the answer to "one row of this table is one what?" For the store:

| Table | One row is | Key |
|---|---|---|
| `customers` | one customer | `customer_id` |
| `orders` | one order | `order_id` |
| `order_items` | one product line in one order | `order_id` + `product_id` |
| `products` | one product | `product_id` |

When you join, the result takes the **finer** grain. Join `orders` to `order_items`, and each row is now one order line, not one order:

```sql
SELECT COUNT(*) AS joined_rows
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id;
```

| joined_rows |
|---|
| 23 |

There are 15 orders but 23 rows. An order with three lines appears three times. That's correct and expected: the join is answering a line-level question. The trouble starts when you aggregate something that belongs to the coarser grain.

## Pitfall 1: Counting the Parent After Joining the Children

How many orders are in each status? Written on top of the join, the counts are wrong:

```sql
SELECT o.status, COUNT(*) AS orders
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
GROUP BY o.status
ORDER BY orders DESC, o.status;
```

| status | orders |
|---|---|
| delivered | 17 |
| cancelled | 2 |
| pending | 2 |
| shipped | 2 |

Lesson 11 showed 9 delivered orders, not 17. Every delivered order was counted once per line. The fixes, from best to worst:

1. **Don't join a table you don't need.** This question needs only `orders`. Many inflated reports come from a query copied from another report that joined more tables than this one needs.
2. **Count the parent's key with `DISTINCT`:** `COUNT(DISTINCT o.order_id)`. Correct here, but it only fixes counts. `SUM` has no safe equivalent.

## Pitfall 2: Two One-to-Many Tables on the Same Parent

This one causes the most damage. To follow along, add a small `reviews` table, where each row is one review by one customer:

```sql
CREATE TABLE reviews (
    review_id   INTEGER PRIMARY KEY,
    customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
    product_id  INTEGER NOT NULL REFERENCES products(product_id),
    rating      INTEGER NOT NULL
);

INSERT INTO reviews VALUES
(1, 1, 1, 5), (2, 1, 6, 4), (3, 2, 3, 5), (4, 4, 8, 3),
(5, 7, 9, 4), (6, 7, 1, 5), (7, 6, 6, 2);
```

A customer now has many orders **and** many reviews. A natural-looking summary:

```sql
SELECT c.name,
       COUNT(o.order_id)  AS orders,
       COUNT(r.review_id) AS reviews
FROM customers c
LEFT JOIN orders o  ON o.customer_id = c.customer_id
LEFT JOIN reviews r ON r.customer_id = c.customer_id
GROUP BY c.customer_id, c.name
ORDER BY c.customer_id;
```

| name | orders | reviews |
|---|---|---|
| Asha Menon | 6 | 6 |
| Rahul Verma | 2 | 2 |
| Priya Nair | 1 | 0 |
| Tom Becker | 2 | 2 |
| Sara Lopez | 2 | 0 |
| Kenji Sato | 1 | 1 |
| Emma Clarke | 4 | 4 |
| Arjun Das | 1 | 0 |
| Lena Fischer | 1 | 0 |
| Omar Haddad | 0 | 0 |

Asha has 3 orders and 2 reviews, but the query says 6 and 6. Emma has 2 and 2, shown as 4 and 4. Here's what happened. The first join gives Asha 3 rows, one per order. The second join attaches **each** of her 2 reviews to **each** of those rows: 3 × 2 = 6 rows. Orders and reviews have nothing to do with each other, but because both hang off the same customer, the join pairs every order with every review. Data modellers call this a **chasm trap**. Pitfall 1, where a parent-level fact is repeated by its children, is its cousin, the **fan trap**.

Counts can be patched with `DISTINCT`. Sums can't. Here's the same mistake with money:

```sql
SELECT c.name,
       SUM(oi.quantity * oi.unit_price) AS spent,
       AVG(r.rating)                    AS avg_rating
FROM customers c
JOIN orders o       ON o.customer_id = c.customer_id AND o.status <> 'cancelled'
JOIN order_items oi ON oi.order_id   = o.order_id
JOIN reviews r      ON r.customer_id = c.customer_id
GROUP BY c.customer_id, c.name
ORDER BY c.customer_id;
```

| name | spent | avg_rating |
|---|---|---|
| Asha Menon | 1100.00 | 4.5 |
| Rahul Verma | 288.50 | 5 |
| Tom Becker | 109.00 | 3 |
| Kenji Sato | 448.00 | 2 |
| Emma Clarke | 734.00 | 4.5 |

Asha has spent 550.00 (Lesson 13's worked example), but this says 1,100.00: every order line was repeated once per review. Emma's 367.00 became 734.00. The averages happen to be right, because each rating was repeated equally often, which makes the report even more convincing. Notice also that customers without reviews vanished, because the joins are inner joins. One query, two separate bugs.

## The Fix: Aggregate Each Side First, Then Join

Bring each child table down to the parent's grain **before** joining it. Each subquery below returns one row per customer, so joining them to `customers` can't repeat anything:

```sql
SELECT c.name,
       COALESCE(s.spent, 0)   AS spent,
       COALESCE(r.reviews, 0) AS reviews,
       r.avg_rating
FROM customers c
LEFT JOIN (
    SELECT o.customer_id,
           SUM(oi.quantity * oi.unit_price) AS spent
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    WHERE o.status <> 'cancelled'
    GROUP BY o.customer_id
) s ON s.customer_id = c.customer_id
LEFT JOIN (
    SELECT customer_id,
           COUNT(*)    AS reviews,
           AVG(rating) AS avg_rating
    FROM reviews
    GROUP BY customer_id
) r ON r.customer_id = c.customer_id
ORDER BY c.customer_id;
```

| name | spent | reviews | avg_rating |
|---|---|---|---|
| Asha Menon | 550.00 | 2 | 4.5 |
| Rahul Verma | 288.50 | 1 | 5 |
| Priya Nair | 109.99 | 0 | NULL |
| Tom Becker | 109.00 | 1 | 3 |
| Sara Lopez | 57.00 | 0 | NULL |
| Kenji Sato | 448.00 | 1 | 2 |
| Emma Clarke | 367.00 | 2 | 4.5 |
| Arjun Das | 45.00 | 0 | NULL |
| Lena Fischer | 99.49 | 0 | NULL |
| Omar Haddad | 0.00 | 0 | NULL |

Asha's spend is back to 550.00 with 2 reviews, Omar shows zeros instead of disappearing, and customers without reviews keep their spend. This is the **pre-aggregation** pattern, and it's the standard cure: summarise each one-to-many table to the grain you want, then join the summaries. Module 4 shows a tidier way to write the same thing with common table expressions (`WITH`), but the idea is identical.

## Pitfall 3: Duplicate Keys in a Lookup Table

Lookup tables map one value to another: country to region, product code to category. Add one, where somebody has listed India twice:

```sql
CREATE TABLE country_regions (
    country VARCHAR(50) NOT NULL,
    region  VARCHAR(50) NOT NULL
);

INSERT INTO country_regions VALUES
('India', 'South Asia'), ('India', 'APAC'), ('Japan', 'APAC'),
('Germany', 'Europe'), ('UK', 'Europe'), ('USA', 'Americas'),
('UAE', 'Middle East');
```

Revenue by region now adds up to more money than the store ever took:

```sql
SELECT SUM(oi.quantity * oi.unit_price) AS total_by_region
FROM customers c
JOIN country_regions cr ON cr.country     = c.country
JOIN orders o           ON o.customer_id  = c.customer_id AND o.status <> 'cancelled'
JOIN order_items oi     ON oi.order_id    = o.order_id;
```

| total_by_region |
|---|
| 3067.47 |

Without the lookup, the same orders total 2,073.98 (the category report in Lesson 12 adds up to it). Every Indian order line matched two region rows, so India's revenue was counted twice. A lookup table is only safe to join if its key is unique. Check before you trust it:

```sql
SELECT country, COUNT(*) AS rows_per_country
FROM country_regions
GROUP BY country
HAVING COUNT(*) > 1;
```

| country | rows_per_country |
|---|---|
| India | 2 |

Any row here is a bug in the lookup, or a sign that it means something different from what you assumed (perhaps a country can legitimately belong to two regions). Either way, decide which mapping you want, and fix the table or filter it to one row per key before joining. A `PRIMARY KEY` or `UNIQUE` constraint on `country` would have stopped the duplicate from being inserted at all. Lesson 23 covers constraints.

## Worked Example: Revenue per Customer by Country

Lesson 12 promised a fair comparison of countries. Total revenue favours India because it has four customers. Revenue **per customer** is the honest measure, and it needs a count of customers and a sum of money from different grains in one query:

```sql
SELECT c.country,
       COUNT(DISTINCT c.customer_id)                  AS customers,
       COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS revenue,
       ROUND(COALESCE(SUM(oi.quantity * oi.unit_price), 0)
             / COUNT(DISTINCT c.customer_id), 2)      AS revenue_per_customer
FROM customers c
LEFT JOIN orders o       ON o.customer_id = c.customer_id AND o.status <> 'cancelled'
LEFT JOIN order_items oi ON oi.order_id   = o.order_id
GROUP BY c.country
ORDER BY revenue_per_customer DESC, c.country;
```

| country | customers | revenue | revenue_per_customer |
|---|---|---|---|
| Japan | 1 | 448.00 | 448.00 |
| UK | 1 | 367.00 | 367.00 |
| India | 4 | 993.49 | 248.37 |
| Germany | 2 | 208.49 | 104.25 |
| USA | 1 | 57.00 | 57.00 |
| UAE | 1 | 0.00 | 0.00 |

Why is this one safe? Follow the grain. After the joins, each row is one order line, or one customer with no orders. The money column `oi.quantity * oi.unit_price` lives at exactly that grain, so `SUM` adds each line once. Customers are repeated, so they're counted with `COUNT(DISTINCT c.customer_id)`. And there's only **one** chain of one-to-many joins (customer → order → line), never two side by side, so nothing multiplies.

India drops from first place to third. Japan's single customer spent the most.

## Habits That Catch Inflated Joins

- **State the grain before you write the query.** "I want one row per country, summing order lines." If a join would make rows finer than the thing you're summing, stop.
- **Count rows before and after each join.** If `orders` has 15 rows and your join returns 23, you know why. If it returns 46, find out before you aggregate.
- **Reconcile with a known total.** The store took 2,073.98 from orders that weren't cancelled. Any breakdown that adds up to something else is wrong.
- **Check lookup keys for duplicates** with `GROUP BY key HAVING COUNT(*) > 1` before joining.
- **Be suspicious of `DISTINCT` fixes.** If you need `SELECT DISTINCT` or `COUNT(DISTINCT ...)` to make a result look right, ask which join is multiplying rows. `DISTINCT` hides the symptom for counts and does nothing for sums.

## Practice

These questions use the `reviews` and `country_regions` tables created above.

**1.** For each product, show how many units were sold and how many reviews it has. Make sure neither number is inflated.

<details><summary>Show answer</summary>

```sql
SELECT p.name,
       COALESCE(s.units, 0)   AS units_sold,
       COALESCE(r.reviews, 0) AS reviews
FROM products p
LEFT JOIN (SELECT product_id, SUM(quantity) AS units
           FROM order_items GROUP BY product_id) s ON s.product_id = p.product_id
LEFT JOIN (SELECT product_id, COUNT(*) AS reviews
           FROM reviews GROUP BY product_id) r ON r.product_id = p.product_id
ORDER BY units_sold DESC, p.name;
```

| name | units_sold | reviews |
|---|---|---|
| USB-C Hub | 4 | 0 |
| Wireless Mouse | 4 | 0 |
| 27-inch Monitor | 3 | 1 |
| Bluetooth Speaker | 3 | 1 |
| Desk Lamp | 3 | 1 |
| Mechanical Keyboard | 3 | 2 |
| Noise-Cancelling Headphones | 3 | 2 |
| HD Webcam | 2 | 0 |
| Laptop Stand | 2 | 0 |
| Standing Desk | 0 | 0 |

Sales and reviews are both one-to-many from `products`, so each is aggregated to one row per product before the join.

</details>

**2.** Fix the `country_regions` lookup so India belongs only to South Asia, then show revenue by region from orders that weren't cancelled. Check that it adds up to 2,073.98.

<details><summary>Show answer</summary>

```sql
DELETE FROM country_regions
WHERE country = 'India' AND region = 'APAC';

SELECT cr.region,
       SUM(oi.quantity * oi.unit_price) AS revenue
FROM customers c
JOIN country_regions cr ON cr.country    = c.country
JOIN orders o           ON o.customer_id = c.customer_id AND o.status <> 'cancelled'
JOIN order_items oi     ON oi.order_id   = o.order_id
GROUP BY cr.region
ORDER BY revenue DESC;
```

| region | revenue |
|---|---|
| South Asia | 993.49 |
| Europe | 575.49 |
| APAC | 448.00 |
| Americas | 57.00 |

993.49 + 575.49 + 448.00 + 57.00 = 2,073.98, so nothing is double counted. (`DELETE` is covered in Lesson 22. To get the deleted row back, rerun the `CREATE TABLE` and `INSERT` for `country_regions` above, after `DROP TABLE country_regions;`.)

</details>

**3.** Without running it, predict how many rows this returns, then check: `SELECT * FROM orders o JOIN reviews r ON r.customer_id = o.customer_id;`

<details><summary>Show answer</summary>

For each customer, rows = orders × reviews. Asha 3 × 2 = 6, Rahul 2 × 1 = 2, Tom 2 × 1 = 2, Kenji 1 × 1 = 1, Emma 2 × 2 = 4. Everyone else has zero reviews, so they drop out of the inner join. Total 15. That it equals the number of orders is a coincidence: the rows are order-and-review pairs, not orders.

```sql
SELECT COUNT(*) AS rows_returned
FROM orders o
JOIN reviews r ON r.customer_id = o.customer_id;
```

| rows_returned |
|---|
| 15 |

</details>

## Key Takeaways

- A join's result takes the finer grain of its inputs, so parent rows repeat once per child.
- Aggregating a parent-level fact after joining children inflates it. Join only the tables a question needs.
- Joining two one-to-many tables to the same parent multiplies them together. Aggregate each one first, then join.
- Lookup tables must have unique keys. Check with `GROUP BY ... HAVING COUNT(*) > 1`.
- Reconcile every breakdown against a known total, and treat a needed `DISTINCT` as a warning sign.

## Next Lesson

Joins combine tables side by side, adding columns. In **Lesson 16: UNION, INTERSECT, and EXCEPT**, you'll stack query results on top of each other, find rows that two lists share, and subtract one list from another.
