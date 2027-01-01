---
title: "Tables, Rows, and Keys — How Databases Store Data"
description: "Understand relational tables, columns and data types, primary keys, and foreign keys using a small online-store database."
order: 2
module: "getting-started"
module_title: "Getting Started"
tags: ["sql", "beginner", "tables", "primary key", "foreign key", "relational model"]
prev_slug: "what-is-sql"
next_slug: "setting-up-sqlite"
---

# Tables, Rows, and Keys — How Databases Store Data

## What You'll Learn
- What tables, rows, and columns are in a relational database
- Why every column has a data type
- What a primary key is and why every table needs one
- How foreign keys link tables together
- Why data is split across several tables instead of one big sheet

## Tables Look Like Spreadsheets — With Rules

A relational database stores data in **tables**. A table looks like a spreadsheet tab: it has named **columns** across the top and **rows** of data below. Here are the first four rows of the `products` table you'll use throughout this course:

| product_id | name | category | price |
|---|---|---|---|
| 1 | Mechanical Keyboard | Accessories | 89.00 |
| 2 | Wireless Mouse | Accessories | 25.00 |
| 3 | 27-inch Monitor | Displays | 249.00 |
| 4 | USB-C Hub | Accessories | 39.50 |

The difference from a spreadsheet is that a table has rules, and the database enforces them:

- Every row has exactly the same columns.
- Every column has a **data type**. `price` holds numbers, `name` holds text. PostgreSQL, and MySQL in its default strict mode, refuse to store "cheap" in `price`. SQLite is the odd one out: it stores the text anyway, unless the table is declared `STRICT` ([SQLite quirks](https://www.sqlite.org/quirks.html)).
- Some columns are required (`NOT NULL`), so a product can't be saved without a name.
- Rows have **no built-in order**. Row 1 isn't "first" in any meaningful sense. If you want a particular order, you ask for it (Lesson 6).

That last rule surprises people coming from Excel. A table is a **set** of rows, not a list. Keep that in mind and many SQL behaviours suddenly make sense.

## Common Data Types

Each engine has its own type names, but they fall into a few families:

| Family | Typical types | Example values |
|---|---|---|
| Whole numbers | `INTEGER`, `BIGINT` | `101`, `42` |
| Exact decimals | `DECIMAL(10,2)`, `NUMERIC` | `249.00` |
| Text | `VARCHAR(100)`, `TEXT` | `'Wireless Mouse'` |
| Dates and times | `DATE`, `TIMESTAMP` | `'2025-03-02'` |
| True/false | `BOOLEAN` | `TRUE`, `FALSE` |

Two habits will save you pain later. Use `DECIMAL`, not floating-point types, for money, because floats can't store values like 0.10 exactly. (SQLite has no true decimal type. It accepts the name `DECIMAL` but stores 59.99 as a floating-point number ([Datatypes in SQLite](https://www.sqlite.org/datatype3.html)). That's fine for learning, but use PostgreSQL's or MySQL's `DECIMAL` for real money.) And store dates as real date types (or ISO text like `'2025-03-02'` in SQLite) — never as `'02/03/25'`, which half the world reads as February and the other half as March.

## Primary Keys — Every Row Needs an Identity

Two customers can share a name. Two products can share a price. So how does the database tell rows apart? With a **primary key**: a column (or set of columns) whose value is unique for every row and never empty.

```sql
CREATE TABLE customers (
    customer_id  INTEGER PRIMARY KEY,
    name         VARCHAR(100) NOT NULL,
    city         VARCHAR(50),
    country      VARCHAR(50)  NOT NULL,
    signup_date  DATE         NOT NULL,
    email        VARCHAR(100)
);
```

`customer_id` is the primary key of `customers`. The database will refuse to insert a second row with `customer_id = 1`. Good primary keys are:

- **Unique** — no two rows share one
- **Stable** — they never change, even if the customer moves city or changes email
- **Meaningless** — a plain number is better than an email address, because emails change

## Foreign Keys — How Tables Connect

An order belongs to a customer. Instead of copying the customer's name, city, and email into every order, the `orders` table stores just the customer's ID:

```sql
CREATE TABLE orders (
    order_id     INTEGER PRIMARY KEY,
    customer_id  INTEGER     NOT NULL REFERENCES customers(customer_id),
    order_date   DATE        NOT NULL,
    status       VARCHAR(20) NOT NULL
);
```

`orders.customer_id` is a **foreign key**: it points to the primary key of another table. Here are Asha's orders (she's `customer_id = 1`):

| order_id | customer_id | order_date | status |
|---|---|---|---|
| 101 | 1 | 2025-03-02 | delivered |
| 103 | 1 | 2025-03-18 | delivered |
| 112 | 1 | 2025-08-01 | shipped |

The `REFERENCES` clause tells the database to check that every `customer_id` in `orders` actually exists in `customers`. That check is called **referential integrity**, and it stops orders from pointing at customers who don't exist. Two engines need a nudge. SQLite only enforces it after you run `PRAGMA foreign_keys = ON;` in each connection ([SQLite quirks](https://www.sqlite.org/quirks.html)). MySQL 8.4 and earlier ignore a `REFERENCES` written inside a column definition like this one, and enforces only a separate `FOREIGN KEY (customer_id) REFERENCES customers(customer_id)` line ([MySQL foreign key differences](https://dev.mysql.com/doc/refman/8.4/en/ansi-diff-foreign-keys.html)).

## The Store Database at a Glance

Our sample database has four tables:

```text
customers (customer_id PK, name, city, country, signup_date, email)
    │
    │ one customer → many orders
    ▼
orders (order_id PK, customer_id FK, order_date, status)
    │
    │ one order → many order items
    ▼
order_items (order_id FK + product_id FK = PK, quantity, unit_price)
    ▲
    │ one product → appears in many order items
    │
products (product_id PK, name, category, price)
```

Notice `order_items` has a **composite primary key**: the pair `(order_id, product_id)`. One order can contain many products, and one product can appear in many orders, but the same product appears only once per order (with a `quantity`). Here's order 101:

| order_id | product_id | quantity | unit_price |
|---|---|---|---|
| 101 | 1 | 1 | 89.00 |
| 101 | 2 | 1 | 25.00 |

Why store `unit_price` here when `products` already has `price`? Because prices change. The order must remember what the customer actually paid on the day, not today's price.

## Why Split Data Into Many Tables?

Imagine one giant table where every row repeats the customer's name, email, and city next to each item they bought. When Asha changes her email, you would have to update dozens of rows — and if you miss one, your data now disagrees with itself.

Splitting data so each fact is stored once is called **normalization**. It keeps data consistent and storage small. The price you pay is that answering questions often means combining tables again, which is exactly what `JOIN` does in Module 3.

## Common Mistakes

- **Assuming rows come back in insertion order.** Without `ORDER BY`, the database may return rows in any order, and the order can change between runs.
- **Using a natural value as the primary key.** Emails, phone numbers, and names change or repeat. Use a surrogate ID instead.
- **Storing money as `FLOAT`.** Rounding errors creep into totals. Use `DECIMAL`.
- **Storing dates as free text.** `'3/2/25'` can't be sorted or compared reliably. Use a date type or ISO format `YYYY-MM-DD`.
- **Copying the same fact into many tables.** If a value lives in two places, one day they'll disagree.

## Key Takeaways

- A table is a set of rows with fixed, typed columns. Rows have no built-in order.
- A primary key uniquely identifies each row. It should be unique, stable, and meaningless.
- A foreign key points to a primary key in another table and keeps related data consistent.
- `order_items` uses a composite key `(order_id, product_id)` to model many-to-many relationships.
- Normalization stores each fact once. Joins put the pieces back together when you query.

## Next Lesson

Enough theory. In **Lesson 3: Setting Up a Free SQL Playground**, you'll create the store database on your own machine in under five minutes and run your first command against it.
