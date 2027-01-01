---
title: "Your First SELECT — Reading Data from a Table"
description: "Write your first SQL queries: choose columns with SELECT, rename them with AS, remove duplicates with DISTINCT, and learn why SELECT * is a habit to break."
order: 4
module: "getting-started"
module_title: "Getting Started"
tags: ["sql", "beginner", "select", "distinct", "alias"]
prev_slug: "setting-up-sqlite"
next_slug: "filtering-with-where"
---

# Your First SELECT — Reading Data from a Table

## What You'll Learn
- The two parts every query needs: `SELECT` and `FROM`
- How to pick specific columns, or all of them
- How to rename columns in the output with `AS`
- How `DISTINCT` removes duplicate rows
- How to format and comment SQL so others can read it

## The Smallest Useful Query

Every query that reads data starts with two clauses:

```sql
SELECT name, city, country
FROM customers;
```

- `SELECT` lists the **columns** you want, separated by commas.
- `FROM` names the **table** they come from.
- The semicolon ends the statement.

Result:

| name | city | country |
|---|---|---|
| Asha Menon | Chennai | India |
| Rahul Verma | Mumbai | India |
| Priya Nair | Bengaluru | India |
| Tom Becker | Berlin | Germany |
| Sara Lopez | Austin | USA |
| Kenji Sato | Tokyo | Japan |
| Emma Clarke | London | UK |
| Arjun Das | Chennai | India |
| Lena Fischer | NULL | Germany |
| Omar Haddad | Dubai | UAE |

Ten customers, three columns. Notice Lena's city shows as `NULL`: the value is missing. Lesson 7 is all about `NULL`, because it behaves differently from anything else in SQL.

A query never changes the table. `SELECT` only reads. You can run it a thousand times and the data stays exactly the same.

## Keywords, Case, and Whitespace

SQL keywords aren't case-sensitive. These three queries are identical:

```sql
SELECT name FROM products;
select name from products;
Select Name From Products;
```

The convention, which this course follows, is UPPERCASE for keywords and lowercase for table and column names. It makes the structure of a query visible at a glance.

Whitespace doesn't matter either, so put each clause on its own line. When a query grows to 30 lines, you'll be glad you did.

**Text values are different.** `'India'` and `'india'` are different strings in most databases. Keywords are case-insensitive; data usually isn't.

## SELECT * — All Columns

The asterisk means "every column":

```sql
SELECT *
FROM products;
```

`SELECT *` is perfect for a quick look at a table you don't know yet. It's a bad habit everywhere else:

- **It's slower.** The database reads and sends every column, even the ones you don't need. On wide tables with large text columns, that adds up fast.
- **It's fragile.** If someone adds a column to the table next month, every report built on `SELECT *` suddenly has an extra column.
- **It hides intent.** A reader can't tell which columns the query actually depends on.

Rule of thumb: explore with `*`, ship with named columns.

## Renaming Columns With AS

`AS` gives a column a different name in the output. The table itself isn't changed.

```sql
SELECT name  AS product_name,
       price AS list_price
FROM products;
```

| product_name | list_price |
|---|---|
| Mechanical Keyboard | 89.00 |
| Wireless Mouse | 25.00 |
| 27-inch Monitor | 249.00 |
| USB-C Hub | 39.50 |
| Laptop Stand | 45.00 |
| Noise-Cancelling Headphones | 199.00 |
| HD Webcam | 59.99 |
| Desk Lamp | 32.00 |
| Bluetooth Speaker | 79.00 |
| Standing Desk | 399.00 |

These new names are called **aliases**. They matter more once you start calculating columns (Lesson 8), because a calculation like `price * 1.18` needs a readable name. If an alias contains spaces, wrap it in double quotes: `AS "List Price"`. Most teams avoid spaces and use `snake_case` instead.

## Removing Duplicates With DISTINCT

Which countries do our customers come from?

```sql
SELECT country
FROM customers;
```

That returns 10 rows, with India four times and Germany twice. To get each value once, add `DISTINCT`:

```sql
SELECT DISTINCT country
FROM customers;
```

| country |
|---|
| India |
| Germany |
| USA |
| Japan |
| UK |
| UAE |

You might see these in a different order. Remember from Lesson 2: without `ORDER BY`, the order isn't guaranteed.

`DISTINCT` applies to the **whole row**, not just the first column. With two columns, you get each unique *combination*:

```sql
SELECT DISTINCT country, city
FROM customers
WHERE country IN ('India', 'Germany');
```

| country | city |
|---|---|
| India | Chennai |
| India | Mumbai |
| India | Bengaluru |
| Germany | Berlin |
| Germany | NULL |

Chennai appears once even though two customers live there, because the pair (India, Chennai) is the same for both. (`WHERE` and `IN` are coming in the next lesson.)

## Comments

Two ways to leave notes in SQL:

```sql
-- A single-line comment starts with two dashes.
SELECT name, price   -- you can also comment at the end of a line
FROM products;

/* A block comment
   can span several lines. */
```

Comment the *why*, not the *what*. `-- exclude cancelled orders, finance counts them separately` is useful. `-- select name` is noise.

## How the Database Reads Your Query

You write `SELECT` first, but the database starts with `FROM`. The order it actually processes clauses is roughly:

1. `FROM` — which table?
2. `WHERE` — which rows?
3. `GROUP BY` — how to group them?
4. `HAVING` — which groups to keep?
5. `SELECT` — which columns to return?
6. `ORDER BY` — in what order?
7. `LIMIT` — how many?

You don't need to memorize this yet, but come back to it. It explains several puzzles later, such as why you usually can't use a `SELECT` alias inside `WHERE`.

## Common Mistakes

- **A trailing comma before `FROM`.** `SELECT name, price, FROM products` is a syntax error. The last column has no comma after it.
- **Using `SELECT *` in saved reports.** Fine for exploring, risky in anything that runs again later.
- **Thinking `DISTINCT` works on one column.** It removes rows that are duplicates across *all* selected columns.
- **Using `DISTINCT` to hide a problem.** If a query returns unexpected duplicates, the cause is usually a join (Module 3). Fix the cause instead of covering it.
- **Single vs double quotes.** Text values use single quotes: `'India'`. Double quotes are for names like aliases. `"India"` may be read as a column name and fail.

## Practice

Use the store database from Lesson 3.

**1.** Which categories does the store sell? List each category once.

<details><summary>Show answer</summary>

```sql
SELECT DISTINCT category
FROM products;
```

| category |
|---|
| Accessories |
| Displays |
| Furniture |
| Audio |
| Video |

`DISTINCT` removes the repeats. Without it you'd get ten rows, one per product.

</details>

**2.** Show every product's name and price, with the columns renamed `product` and `list_price`.

<details><summary>Show answer</summary>

```sql
SELECT name  AS product,
       price AS list_price
FROM products;
```

| product | list_price |
|---|---|
| Mechanical Keyboard | 89.00 |
| Wireless Mouse | 25.00 |
| 27-inch Monitor | 249.00 |
| USB-C Hub | 39.50 |
| Laptop Stand | 45.00 |
| Noise-Cancelling Headphones | 199.00 |
| HD Webcam | 59.99 |
| Desk Lamp | 32.00 |
| Bluetooth Speaker | 79.00 |
| Standing Desk | 399.00 |

The aliases change only the column headings. The data is the same.

</details>

## Key Takeaways

- Every reading query needs `SELECT` (which columns) and `FROM` (which table).
- `SELECT` never changes data. It only reads.
- Keywords are case-insensitive. Text values usually aren't.
- Use `AS` to give output columns clear names.
- `DISTINCT` removes duplicate rows across all selected columns.
- The database processes `FROM` first and `SELECT` near the end.

## Next Lesson

Real questions rarely want every row. In **Lesson 5: Filtering Rows with WHERE**, you'll ask for exactly the rows you need using comparisons, `AND`, `OR`, `IN`, `BETWEEN`, and `LIKE`.
