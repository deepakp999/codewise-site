---
title: "Self Joins and Cross Joins — Comparing Rows and Building Every Combination"
description: "Join a table to itself to compare rows with each other, such as customers in the same city, products bought together, and gaps between orders. Then use CROSS JOIN to build every combination of two lists, including a report grid that shows zeros."
order: 14
module: "joins"
module_title: "Joins"
tags: ["sql", "joins", "self join", "cross join", "intermediate"]
prev_slug: "left-joins"
next_slug: "join-pitfalls"
last_reviewed: "2026-12-28"
---

# Self Joins and Cross Joins — Comparing Rows and Building Every Combination

## What You'll Learn
- How a self join compares rows of a table with other rows of the same table
- Why aliases are mandatory in a self join
- The `a.id < b.id` trick that removes mirror-image and self-paired rows
- What `CROSS JOIN` does and how fast its row count grows
- How to combine a cross join with a left join to build a report grid that shows zeros

## A Table Joined to Itself

Every join so far has linked two different tables. Some questions compare rows **of the same table** with each other:

- Which customers live in the same city?
- Which products appear together in the same order?
- How long did a customer wait between one order and their next?

A **self join** answers these. There's no special keyword. You list the same table twice in `FROM`, give each copy a different alias, and join them like any two tables. The database treats the two copies as if they were separate tables that happen to hold the same rows.

## Customers in the Same City

```sql
SELECT a.name AS customer,
       b.name AS neighbour,
       a.city
FROM customers a
JOIN customers b
  ON a.city = b.city
 AND a.customer_id < b.customer_id;
```

| customer | neighbour | city |
|---|---|---|
| Asha Menon | Arjun Das | Chennai |

`a` and `b` are two views of the same `customers` table. The condition `a.city = b.city` pairs customers who share a city. Without aliases, the database couldn't tell which copy `name` comes from, so in a self join aliases are required, not just good style.

The second condition, `a.customer_id < b.customer_id`, does two jobs. To see why, imagine leaving it out:

- Every customer matches **themselves**, because Asha's city equals Asha's city. That adds a pointless (Asha, Asha) row for everyone with a city.
- Every real pair appears **twice**: (Asha, Arjun) and (Arjun, Asha).

Requiring the left ID to be smaller than the right keeps exactly one row per pair and no self-pairs. Use `<`, not `<>`: `<>` removes self-pairs but still leaves each pair twice.

Lena Fischer is the only customer with a missing city, and she doesn't appear. `NULL = NULL` is unknown (Lesson 7), so she can't match anyone, not even herself. Grouping treats `NULL`s as one group, but joins never match on `NULL`.

## Customers in the Same Country

Widen the match to country and the same pattern returns every pair of compatriots:

```sql
SELECT a.name AS customer,
       b.name AS compatriot,
       a.country
FROM customers a
JOIN customers b
  ON a.country = b.country
 AND a.customer_id < b.customer_id
ORDER BY a.country, a.name, b.name;
```

| customer | compatriot | country |
|---|---|---|
| Tom Becker | Lena Fischer | Germany |
| Asha Menon | Arjun Das | India |
| Asha Menon | Priya Nair | India |
| Asha Menon | Rahul Verma | India |
| Priya Nair | Arjun Das | India |
| Rahul Verma | Arjun Das | India |
| Rahul Verma | Priya Nair | India |

India has four customers, which makes 4 × 3 ÷ 2 = 6 pairs. A group of *n* rows that all match each other produces *n*(*n* − 1)/2 pairs with this pattern. That grows quickly, so self joins on a column with large groups (such as country across a million customers) can produce enormous results.

## Worked Example: Products Bought Together

"Customers who bought this also bought..." starts with a self join on `order_items`. Two lines from the **same order** with **different products** form a pair:

```sql
SELECT p1.name AS product,
       p2.name AS bought_with,
       COUNT(*) AS orders_together
FROM order_items a
JOIN order_items b
  ON a.order_id   = b.order_id
 AND a.product_id < b.product_id
JOIN products p1 ON p1.product_id = a.product_id
JOIN products p2 ON p2.product_id = b.product_id
GROUP BY a.product_id, b.product_id, p1.name, p2.name
ORDER BY orders_together DESC, p1.name, p2.name;
```

| product | bought_with | orders_together |
|---|---|---|
| 27-inch Monitor | Noise-Cancelling Headphones | 1 |
| Laptop Stand | Desk Lamp | 1 |
| Mechanical Keyboard | Bluetooth Speaker | 1 |
| Mechanical Keyboard | Wireless Mouse | 1 |
| USB-C Hub | HD Webcam | 1 |
| USB-C Hub | Noise-Cancelling Headphones | 1 |
| Wireless Mouse | Desk Lamp | 1 |
| Wireless Mouse | HD Webcam | 1 |

Walk through it:

1. `order_items a JOIN order_items b ON a.order_id = b.order_id` pairs every line with every other line in the same order.
2. `a.product_id < b.product_id` keeps one row per pair and drops a line paired with itself.
3. Two more joins, one per copy, turn the product IDs into names. Each copy needs its own join to `products`, with its own alias.
4. `GROUP BY` the pair and `COUNT(*)` gives how many orders contained both.

In our small store, every pair appears once, so nothing stands out yet. On a real shop with thousands of orders, the top of this list is a ready-made cross-sell recommendation. Production systems usually add a minimum count (`HAVING COUNT(*) >= 20`) so a single coincidence doesn't count as a pattern.

## Comparing a Row With Later Rows

A self join can also compare a row with **later** rows. How long after each order did the same customer order again?

```sql
SELECT o1.customer_id,
       o1.order_id   AS first_order,
       o2.order_id   AS later_order,
       CAST(julianday(o2.order_date) - julianday(o1.order_date) AS INTEGER) AS days_later
FROM orders o1
JOIN orders o2
  ON o2.customer_id = o1.customer_id
 AND o2.order_date  > o1.order_date
ORDER BY o1.customer_id, o1.order_date, o2.order_date;
```

| customer_id | first_order | later_order | days_later |
|---|---|---|---|
| 1 | 101 | 103 | 16 |
| 1 | 101 | 112 | 152 |
| 1 | 103 | 112 | 136 |
| 2 | 102 | 108 | 89 |
| 4 | 104 | 114 | 162 |
| 5 | 105 | 111 | 97 |
| 7 | 107 | 115 | 131 |

Look at customer 1. Order 101 pairs with **both** later orders, 103 and 112, because both are later. If you wanted only the *next* order, a plain self join can't express "the nearest later row" easily. You'd need a minimum per group, and that gets awkward fast. Module 4 introduces window functions, including `LAG` and `LEAD`, which answer "previous" and "next" questions directly. For now, notice that a self join on an inequality (`>`) produces every later row, not just one.

## CROSS JOIN: Every Combination

A `CROSS JOIN` pairs every row of one table with every row of another. It has no `ON` condition.

```sql
SELECT COUNT(*) AS combinations
FROM customers
CROSS JOIN products;
```

| combinations |
|---|
| 100 |

Ten customers times ten products is 100 rows. The result size is always the product of the two table sizes, which is why an accidental cross join is dangerous: two tables of 100,000 rows produce ten billion. Forgetting the join condition in the old comma syntax from Lesson 12 does exactly this.

On purpose, a cross join is useful whenever you genuinely need **all combinations**:

- every size with every colour when generating product variants
- every day of a month with every store, so days with no sales still appear
- every country with every category in a report grid

## Worked Example: A Report Grid With Zeros

A regional manager wants revenue for **every** country and **every** category, including combinations that sold nothing, so gaps are visible. A normal `GROUP BY` only produces combinations that exist in the data (Lesson 11). The fix is to build the full grid first with a cross join, then left join the sales onto it:

```sql
SELECT co.country,
       ca.category,
       COALESCE(SUM(s.amount), 0) AS revenue
FROM (SELECT DISTINCT country  FROM customers) co
CROSS JOIN (SELECT DISTINCT category FROM products) ca
LEFT JOIN (
    SELECT c.country, p.category, oi.quantity * oi.unit_price AS amount
    FROM customers c
    JOIN orders o       ON o.customer_id = c.customer_id AND o.status <> 'cancelled'
    JOIN order_items oi ON oi.order_id   = o.order_id
    JOIN products p     ON p.product_id  = oi.product_id
) s ON s.country = co.country AND s.category = ca.category
WHERE co.country IN ('India', 'UAE')
GROUP BY co.country, ca.category
ORDER BY co.country, ca.category;
```

| country | category | revenue |
|---|---|---|
| India | Accessories | 282.50 |
| India | Audio | 357.00 |
| India | Displays | 249.00 |
| India | Furniture | 45.00 |
| India | Video | 59.99 |
| UAE | Accessories | 0.00 |
| UAE | Audio | 0.00 |
| UAE | Displays | 0.00 |
| UAE | Furniture | 0.00 |
| UAE | Video | 0.00 |

The query uses **subqueries in `FROM`**: each pair of brackets is a small query whose result is treated like a table. Module 4 covers them properly. Here they do three jobs:

1. `co` is the list of 6 countries and `ca` the list of 5 categories. Their cross join is the 30-cell grid.
2. `s` is every sold order line, labelled with its country and category.
3. The left join keeps every grid cell, and `COALESCE` turns empty cells into 0.

The `WHERE` keeps two countries so the output stays short. Remove it to see all 30 cells. The UAE rows show five zeros: Omar is the store's only customer there, and he hasn't ordered. Without the cross join, the UAE wouldn't appear at all, and nobody reading the report would notice a whole market was missing.

## Common Mistakes

- **Leaving out `a.id < b.id` in a self join.** You get every pair twice plus each row paired with itself.
- **Using `<>` instead of `<`.** It removes self-pairs but keeps both mirror-image rows.
- **Expecting `NULL`s to match in a join.** `NULL = NULL` is unknown, so rows with a missing key never pair up.
- **Accidental cross joins.** A missing or wrong `ON` condition multiplies row counts. If a result is suspiciously large, check every join condition.
- **Using a self join for "next row" questions.** An inequality join returns every later row. Window functions (Module 4) are the right tool.

## Practice

**1.** List every pair of products in the same category, showing both names and the category. Each pair should appear once.

<details><summary>Show answer</summary>

```sql
SELECT a.name AS product, b.name AS same_category_as, a.category
FROM products a
JOIN products b
  ON a.category   = b.category
 AND a.product_id < b.product_id
ORDER BY a.category, a.name, b.name;
```

| product | same_category_as | category |
|---|---|---|
| Mechanical Keyboard | USB-C Hub | Accessories |
| Mechanical Keyboard | Wireless Mouse | Accessories |
| Wireless Mouse | USB-C Hub | Accessories |
| Noise-Cancelling Headphones | Bluetooth Speaker | Audio |
| Desk Lamp | Standing Desk | Furniture |
| Laptop Stand | Desk Lamp | Furniture |
| Laptop Stand | Standing Desk | Furniture |

Accessories and Furniture have three products each, so 3 pairs each. Audio has one pair. Displays and Video have a single product, so no pairs.

</details>

**2.** Which orders contain a product that is more expensive than another product in the same order? Show the order, the pricier product, and the cheaper one.

<details><summary>Show answer</summary>

```sql
SELECT a.order_id,
       pa.name AS pricier,
       pb.name AS cheaper
FROM order_items a
JOIN order_items b ON b.order_id = a.order_id AND a.unit_price > b.unit_price
JOIN products pa   ON pa.product_id = a.product_id
JOIN products pb   ON pb.product_id = b.product_id
ORDER BY a.order_id, pa.name;
```

| order_id | pricier | cheaper |
|---|---|---|
| 101 | Mechanical Keyboard | Wireless Mouse |
| 103 | Noise-Cancelling Headphones | USB-C Hub |
| 104 | Laptop Stand | Desk Lamp |
| 106 | HD Webcam | Wireless Mouse |
| 107 | Mechanical Keyboard | Bluetooth Speaker |
| 109 | 27-inch Monitor | Noise-Cancelling Headphones |
| 111 | Desk Lamp | Wireless Mouse |
| 113 | HD Webcam | USB-C Hub |

The condition `a.unit_price > b.unit_price` does the pairing and also removes self-pairs, since a price is never greater than itself.

</details>

**3.** Build a list of every customer paired with every product category, as a starting point for a "hasn't tried this category yet" campaign. How many rows does it have?

<details><summary>Show answer</summary>

```sql
SELECT COUNT(*) AS customer_category_pairs
FROM customers c
CROSS JOIN (SELECT DISTINCT category FROM products) ca;
```

| customer_category_pairs |
|---|
| 50 |

Ten customers times five categories. A left join to each customer's purchases, filtered with `IS NULL` as in Lesson 13, would then leave only the categories each customer hasn't bought.

</details>

## Key Takeaways

- A self join lists one table twice with different aliases, so rows can be compared with other rows.
- `a.id < b.id` keeps one row per pair and removes self-pairs.
- Joins never match on `NULL`.
- `CROSS JOIN` returns every combination. Its size is the product of the two inputs.
- Cross join a list of dimensions, then left join the facts, to build a grid that shows zeros.

## Next Lesson

Joins can multiply rows when you don't expect it, and a total that's quietly doubled looks just as believable as a correct one. In **Lesson 15: Join Pitfalls**, you'll see how duplicate rows and inflated totals happen, how to spot them, and the pre-aggregation pattern that prevents them.
