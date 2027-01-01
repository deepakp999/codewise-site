---
title: "What Is SQL and Why Every Data Role Needs It"
description: "Learn what SQL is, how a database answers a query, and why SQL is still the most useful skill for analysts, engineers, and data scientists."
order: 1
module: "getting-started"
module_title: "Getting Started"
tags: ["sql", "beginner", "introduction", "databases"]
prev_slug: null
next_slug: "tables-rows-and-keys"
---

# What Is SQL and Why Every Data Role Needs It

## What You'll Learn
- What SQL is and what kind of problems it solves
- The difference between SQL the language and the database that runs it
- Why one query can replace pages of spreadsheet work
- Which SQL "dialects" exist and why this course uses SQLite
- How this course is structured

## SQL in One Sentence

SQL (Structured Query Language) is the language you use to ask a database questions and to change the data it holds.

That's it. You don't tell the database *how* to find the answer — which file to open, which loop to run, which index to use. You describe *what* you want, and the database works out the fastest way to get it. This style is called **declarative**, and it's the reason SQL has survived for 50 years while hundreds of other languages came and went.

Here is a complete SQL query:

```sql
SELECT name, price
FROM products
WHERE price > 100
ORDER BY price DESC;
```

Even if you've never written SQL, you can probably read it: *give me the name and price of every product that costs more than 100, most expensive first.* That readability is a big part of why SQL is used by analysts, engineers, product managers, and finance teams alike.

## Why Not Just Use a Spreadsheet?

Spreadsheets are great until they aren't. Picture an online store with 2 million orders. In a spreadsheet you would:

1. Wait for the file to open (if it opens at all)
2. Filter the order date column to last month
3. Build a pivot table on product category
4. Copy the result somewhere else, then repeat it all next month

In SQL, the same report is one query:

```sql
SELECT p.category, SUM(oi.quantity * oi.unit_price) AS revenue
FROM order_items oi
JOIN products p ON p.product_id = oi.product_id
GROUP BY p.category
ORDER BY revenue DESC;
```

It runs in seconds on millions of rows, it's repeatable, and anyone on your team can read exactly how the number was calculated. Don't worry about understanding every word yet — by the end of Module 3 you'll write queries like this without thinking.

## SQL vs the Database

People often say "SQL" when they mean the database. They're different things:

| Term | What it is | Examples |
|---|---|---|
| **SQL** | The language | `SELECT`, `WHERE`, `JOIN` |
| **Database engine** | The software that stores data and runs SQL | PostgreSQL, MySQL, SQL Server, Oracle, SQLite |
| **Database** | A collection of tables inside an engine | `store`, `hr`, `finance` |

The core of SQL is an international standard, so `SELECT`, `WHERE`, `GROUP BY`, and `JOIN` work almost identically everywhere. Each engine adds its own extras — date functions, string functions, ways to limit results. These variations are called **dialects**.

## Which Dialect Does This Course Use?

Every example in this course runs on **SQLite**, a free database that is a single file on your computer. No server, no password, no installation wizard. It ships with Python, it runs inside every Android and iPhone, and it is probably the most widely deployed database engine in the world ([SQLite: Most Widely Deployed](https://www.sqlite.org/mostdeployed.html)).

When a feature works differently in PostgreSQL, MySQL, or SQL Server, the lesson tells you. That way you learn SQL that transfers to whatever database your job uses — and the cloud warehouses too. Snowflake, BigQuery, Databricks SQL, and Spark SQL all speak the same core language.

## Who Uses SQL?

- **Data analysts** use it to answer business questions: *How many customers ordered twice? Which category grew fastest?*
- **Data engineers** use it to build pipelines that clean and move data between systems.
- **Data scientists** use it to pull and prepare training data before any model is built.
- **Backend developers** use it to read and save data behind every app screen.
- **Managers** who can write a basic query stop waiting days for simple numbers.

If your work touches data at all, SQL pays back the time you spend learning it faster than almost any other skill.

## How This Course Works

The course uses one small, realistic database throughout: an online store with **customers**, **products**, **orders**, and **order items**. You'll set it up in Lesson 3 by copying one script. Because every lesson uses the same data, you can run every example and compare your output with ours.

The six modules build on each other:

1. **Getting Started** — tables, your first queries, filtering
2. **Shaping Results** — sorting, NULLs, calculations, CASE, aggregates, GROUP BY
3. **Joins** — combining tables correctly
4. **Subqueries, CTEs, and Window Functions** — the tools that separate beginners from professionals
5. **Changing Data and Designing Tables** — INSERT, UPDATE, constraints, indexes, transactions
6. **Interview Prep** — the questions interviewers actually ask

## Common Mistakes

- **Trying to memorize syntax before understanding the model.** SQL makes sense once you think in tables and sets of rows. Spend your first hour on that, not on keyword lists.
- **Learning one engine's quirks as "SQL".** If a tutorial only works in one database, you'll be confused the first time you switch. Learn the standard core first, then the dialect.
- **Skipping the practice database.** Reading queries teaches you to recognize SQL. Typing and running them teaches you to write it.
- **Thinking SQL is "old" and therefore going away.** Every modern data platform, from Spark to Snowflake, put SQL at the front because it's the language people already know.

## Key Takeaways

- SQL is a declarative language: you describe the result you want, and the database figures out how to get it.
- SQL is the language; PostgreSQL, MySQL, SQLite, and others are engines that run it.
- The core of SQL is standard. Dialects differ mostly in functions and small details.
- This course uses SQLite so you can start in minutes, and it points out differences with other engines.
- One sample store database is used in every lesson so you can run every example.

## Next Lesson

Before writing queries, you need a clear picture of what you're querying. In **Lesson 2: Tables, Rows, and Keys**, you'll learn how databases organize data, what primary and foreign keys are, and why they matter for every query you'll write.
