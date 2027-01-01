---
title: "Setting Up a Free SQL Playground (SQLite)"
description: "Install SQLite or use Python's built-in sqlite3 module, then create the sample store database used in every lesson of this course."
order: 3
module: "getting-started"
module_title: "Getting Started"
tags: ["sql", "beginner", "sqlite", "setup", "installation"]
prev_slug: "tables-rows-and-keys"
next_slug: "first-select"
---

# Setting Up a Free SQL Playground (SQLite)

## What You'll Learn
- Three free ways to run SQL on your own computer, with no server and no sign-up
- How to create the sample store database used in every lesson
- How to check that the setup worked
- How to run the same script on PostgreSQL or MySQL if you already have one

## Why SQLite?

SQLite stores a whole database in one file. There's no server to start, no user to create, and no password to forget. That makes it the fastest way to go from zero to running queries. Everything you learn on SQLite carries over to PostgreSQL, MySQL, SQL Server, and cloud warehouses, and the lessons point out the few places where they differ.

Pick **one** of the three options below. They all give the same results.

## Option 1: The sqlite3 Command-Line Tool

On **macOS** and many **Linux** distributions, `sqlite3` is already installed. Open a terminal and check:

```bash
sqlite3 --version
```

If you see a version number (3.25 or newer is ideal, because Module 4 uses window functions, which SQLite added in 3.25.0: [SQLite window functions](https://sqlite.org/windowfunctions.html)), you're ready. On Linux, if the command is missing, install it with your package manager, for example:

```bash
sudo apt install sqlite3
```

On **Windows**, download the command-line tools bundle for Windows (a file named like `sqlite-tools-win-x64-….zip`) from the [SQLite download page](https://www.sqlite.org/download.html), unzip it into a folder, and run `sqlite3.exe` from that folder.

To create and open a database file called `store.db`:

```bash
sqlite3 store.db
```

You'll get a `sqlite>` prompt. Two commands make the output much easier to read:

```text
.headers on
.mode column
```

Type `.quit` to leave.

## Option 2: DB Browser for SQLite (Point and Click)

If you prefer a window to a terminal, **DB Browser for SQLite** is a free, open-source desktop app for Windows, macOS, and Linux. Install it, click **New Database**, save it as `store.db`, then use the **Execute SQL** tab to paste and run scripts. Results appear in a grid below the editor.

## Option 3: Python's Built-In sqlite3 Module

If you have Python, you already have SQLite. No install needed:

```python
import sqlite3

conn = sqlite3.connect("store.db")   # creates the file if it doesn't exist

with open("store.sql") as f:          # the script from the next section
    conn.executescript(f.read())

for row in conn.execute("SELECT name, price FROM products ORDER BY price DESC LIMIT 3"):
    print(row)

conn.close()
```

This option is handy if you also work in Jupyter notebooks or PySpark, because you can mix SQL and Python in the same file.

## Create the Store Database

Copy the script below into a file called `store.sql` (or paste it straight into your SQL editor) and run it. It creates four tables and fills them with a small, realistic dataset: 10 customers, 10 products, 15 orders, and 23 order lines.

In the sqlite3 tool, you can run a script file with `.read store.sql`.

```sql
-- Codewise SQL Fundamentals — sample "store" database
-- Works in SQLite, PostgreSQL, and MySQL 8 (see Lesson 3).

DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS customers;

CREATE TABLE customers (
    customer_id  INTEGER PRIMARY KEY,
    name         VARCHAR(100) NOT NULL,
    city         VARCHAR(50),
    country      VARCHAR(50)  NOT NULL,
    signup_date  DATE         NOT NULL,
    email        VARCHAR(100)
);

CREATE TABLE products (
    product_id  INTEGER PRIMARY KEY,
    name        VARCHAR(100)  NOT NULL,
    category    VARCHAR(50)   NOT NULL,
    price       DECIMAL(10,2) NOT NULL
);

CREATE TABLE orders (
    order_id     INTEGER PRIMARY KEY,
    customer_id  INTEGER     NOT NULL REFERENCES customers(customer_id),
    order_date   DATE        NOT NULL,
    status       VARCHAR(20) NOT NULL
);

CREATE TABLE order_items (
    order_id    INTEGER       NOT NULL REFERENCES orders(order_id),
    product_id  INTEGER       NOT NULL REFERENCES products(product_id),
    quantity    INTEGER       NOT NULL,
    unit_price  DECIMAL(10,2) NOT NULL,
    PRIMARY KEY (order_id, product_id)
);

INSERT INTO customers VALUES
(1,  'Asha Menon',   'Chennai',   'India',   '2025-01-14', 'asha.menon@example.com'),
(2,  'Rahul Verma',  'Mumbai',    'India',   '2025-02-03', 'rahul.v@example.com'),
(3,  'Priya Nair',   'Bengaluru', 'India',   '2025-02-20', NULL),
(4,  'Tom Becker',   'Berlin',    'Germany', '2025-03-08', 'tom.becker@example.com'),
(5,  'Sara Lopez',   'Austin',    'USA',     '2025-03-22', 'sara.lopez@example.com'),
(6,  'Kenji Sato',   'Tokyo',     'Japan',   '2025-04-11', NULL),
(7,  'Emma Clarke',  'London',    'UK',      '2025-05-02', 'emma.c@example.com'),
(8,  'Arjun Das',    'Chennai',   'India',   '2025-06-17', 'arjun.das@example.com'),
(9,  'Lena Fischer', NULL,        'Germany', '2025-07-01', 'lena.f@example.com'),
(10, 'Omar Haddad',  'Dubai',     'UAE',     '2025-08-19', 'omar.h@example.com');

INSERT INTO products VALUES
(1,  'Mechanical Keyboard',         'Accessories', 89.00),
(2,  'Wireless Mouse',              'Accessories', 25.00),
(3,  '27-inch Monitor',             'Displays',    249.00),
(4,  'USB-C Hub',                   'Accessories', 39.50),
(5,  'Laptop Stand',                'Furniture',   45.00),
(6,  'Noise-Cancelling Headphones', 'Audio',       199.00),
(7,  'HD Webcam',                   'Video',       59.99),
(8,  'Desk Lamp',                   'Furniture',   32.00),
(9,  'Bluetooth Speaker',           'Audio',       79.00),
(10, 'Standing Desk',               'Furniture',   399.00);

INSERT INTO orders VALUES
(101, 1, '2025-03-02', 'delivered'),
(102, 2, '2025-03-05', 'delivered'),
(103, 1, '2025-03-18', 'delivered'),
(104, 4, '2025-04-01', 'delivered'),
(105, 5, '2025-04-09', 'cancelled'),
(106, 3, '2025-04-15', 'delivered'),
(107, 7, '2025-05-20', 'delivered'),
(108, 2, '2025-06-02', 'shipped'),
(109, 6, '2025-06-11', 'delivered'),
(110, 8, '2025-07-04', 'pending'),
(111, 5, '2025-07-15', 'delivered'),
(112, 1, '2025-08-01', 'shipped'),
(113, 9, '2025-08-23', 'delivered'),
(114, 4, '2025-09-10', 'cancelled'),
(115, 7, '2025-09-28', 'pending');

INSERT INTO order_items VALUES
(101, 1, 1, 89.00),  (101, 2, 1, 25.00),
(102, 3, 1, 249.00),
(103, 6, 1, 199.00), (103, 4, 2, 39.50),
(104, 5, 1, 45.00),  (104, 8, 2, 32.00),
(105, 3, 1, 249.00),
(106, 2, 2, 25.00),  (106, 7, 1, 59.99),
(107, 9, 1, 79.00),  (107, 1, 1, 89.00),
(108, 4, 1, 39.50),
(109, 6, 1, 199.00), (109, 3, 1, 249.00),
(110, 5, 1, 45.00),
(111, 8, 1, 32.00),  (111, 2, 1, 25.00),
(112, 9, 2, 79.00),
(113, 7, 1, 59.99),  (113, 4, 1, 39.50),
(114, 1, 1, 89.00),
(115, 6, 1, 199.00);
```

The script starts by dropping the tables if they exist, so you can rerun it any time to reset the data. That's useful in Module 5, when you start changing rows.

## Check That It Worked

Run this query:

```sql
SELECT 'customers' AS table_name, COUNT(*) AS row_count FROM customers
UNION ALL
SELECT 'products', COUNT(*) FROM products
UNION ALL
SELECT 'orders', COUNT(*) FROM orders
UNION ALL
SELECT 'order_items', COUNT(*) FROM order_items;
```

You should see:

| table_name | row_count |
|---|---|
| customers | 10 |
| products | 10 |
| orders | 15 |
| order_items | 23 |

If the numbers match, you're set up. (`UNION ALL` stacks the results of several queries. You'll meet it properly in Lesson 16.)

## Using PostgreSQL or MySQL Instead

The script uses only standard types (`INTEGER`, `VARCHAR`, `DECIMAL`, `DATE`), so it also runs unchanged on PostgreSQL and MySQL 8. MySQL ignores the `REFERENCES` clauses written inside the column definitions, so it won't check the foreign keys (Lesson 2 explains). Create an empty database first, then run the script in psql, pgAdmin, MySQL Workbench, or DBeaver.

One difference you'll notice straight away: SQLite is relaxed about types, so a price stored as `249.00` may display as `249`. PostgreSQL and MySQL show `249.00`. The values are the same. This course shows results the way PostgreSQL and MySQL print them.

## Know Your Tables

Keep this summary handy. Every lesson refers to it.

| Table | One row is… | Key columns |
|---|---|---|
| `customers` | a person who signed up | `customer_id`, `name`, `city`, `country`, `signup_date`, `email` |
| `products` | an item in the catalog | `product_id`, `name`, `category`, `price` |
| `orders` | one checkout by one customer | `order_id`, `customer_id`, `order_date`, `status` |
| `order_items` | one product line inside an order | `order_id`, `product_id`, `quantity`, `unit_price` |

A few details are there on purpose so later lessons have something to teach: two customers have no email, one customer has no city, one customer has never ordered, one product has never been sold, and some orders are cancelled or still pending.

## Common Mistakes

- **Running only part of the script.** Pasting a few of its statements leaves some tables missing or half filled, and the counts won't match. The script drops and recreates everything, so rerun the *whole* script whenever you want a clean start.
- **Opening a different `store.db` than the one you created.** `sqlite3 store.db` creates a new empty file if you're in another folder. Run it from the folder that holds your database.
- **Forgetting the semicolon.** In the sqlite3 tool, a statement doesn't run until you end it with `;`. If the prompt changes to `...>`, type `;` and press Enter.
- **Panicking about `249` vs `249.00`.** It's a display difference in SQLite, not a data problem.

## Key Takeaways

- SQLite needs no server: the whole database is one file.
- You can use the sqlite3 command-line tool, DB Browser for SQLite, or Python's built-in `sqlite3` module.
- One script creates the four-table store database used in every lesson, and rerunning it resets the data.
- The same script runs on PostgreSQL and MySQL 8.
- Check your setup with the row counts: 10, 10, 15, and 23.

## Next Lesson

Your database is ready. In **Lesson 4: Your First SELECT**, you'll read data from it: choosing columns, renaming them, removing duplicates, and understanding what `SELECT *` really costs.
