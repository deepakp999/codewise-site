---
title: "NULL — The Value That Isn't There"
description: "Understand how SQL treats missing values: three-valued logic, IS NULL, COALESCE, NULLIF, NULL in calculations and counts, and the NOT IN trap."
order: 7
module: "shaping-results"
module_title: "Shaping Results"
tags: ["sql", "beginner", "null", "coalesce", "three-valued logic"]
prev_slug: "order-by-and-limit"
next_slug: "calculations-and-functions"
---

# NULL — The Value That Isn't There

## What You'll Learn
- What `NULL` means, and what it doesn't mean
- Why `= NULL` never matches, and how `IS NULL` works
- SQL's three-valued logic: true, false, and unknown
- How `NULL` spreads through calculations and how `COUNT` treats it
- How to replace missing values with `COALESCE`, and avoid errors with `NULLIF`
- The `NOT IN` trap that returns zero rows

## NULL Means "Unknown"

`NULL` is SQL's marker for a missing or unknown value. In our store, Priya and Kenji have no email on file, and Lena has no city.

`NULL` is **not**:

- zero
- an empty string `''`
- the word `'NULL'`
- false

Those are all real, known values. `NULL` means "we don't know". That idea explains every rule in this lesson. If you don't know Lena's city, is it equal to `'Chennai'`? You don't know. Is it *not* equal to `'Chennai'`? You don't know that either.

## Why `= NULL` Never Works

```sql
SELECT name
FROM customers
WHERE email = NULL;
```

This returns **no rows**, even though two customers have no email. Comparing anything to `NULL` with `=`, `<>`, `<`, or `>` gives *unknown*, not true. `WHERE` keeps only rows where the condition is **true**, so unknown rows are dropped.

Even `NULL = NULL` is unknown. Two unknown values aren't known to be equal.

The correct tests are `IS NULL` and `IS NOT NULL`:

```sql
SELECT name, email
FROM customers
WHERE email IS NULL;
```

| name | email |
|---|---|
| Priya Nair | NULL |
| Kenji Sato | NULL |

## Three-Valued Logic

Most programming languages have two truth values. SQL has three: **TRUE**, **FALSE**, and **UNKNOWN**. Here is how they combine:

| Expression | Result |
|---|---|
| `TRUE AND UNKNOWN` | UNKNOWN |
| `FALSE AND UNKNOWN` | FALSE |
| `TRUE OR UNKNOWN` | TRUE |
| `FALSE OR UNKNOWN` | UNKNOWN |
| `NOT UNKNOWN` | UNKNOWN |

You don't need to memorize the table. Ask the plain-English question: "If the unknown part turned out to be either true or false, would the answer change?" `FALSE AND anything` is always false, so the unknown part doesn't matter.

This is why Lesson 5's query lost Lena:

```sql
SELECT name, city
FROM customers
WHERE city <> 'Chennai';
```

For Lena, `NULL <> 'Chennai'` is unknown, so her row is dropped, and you get 7 rows instead of 8. If you want her included, say so:

```sql
SELECT name, city
FROM customers
WHERE city <> 'Chennai' OR city IS NULL
ORDER BY name;
```

| name | city |
|---|---|
| Emma Clarke | London |
| Kenji Sato | Tokyo |
| Lena Fischer | NULL |
| Omar Haddad | Dubai |
| Priya Nair | Bengaluru |
| Rahul Verma | Mumbai |
| Sara Lopez | Austin |
| Tom Becker | Berlin |

Whether Lena *should* be included is a business question, not a SQL one. The point is to decide on purpose.

## NULL in Calculations

Arithmetic with `NULL` produces `NULL`, and so does joining text with `||` in SQLite and PostgreSQL:

```sql
SELECT NULL + 5        AS add_result,
       'Hello ' || NULL AS concat_result;
```

| add_result | concat_result |
|---|---|
| NULL | NULL |

If an unknown quantity is added to 5, the total is unknown too. This catches people out when they add columns together, such as `price + shipping_fee`, and one of them is sometimes missing: the whole total vanishes.

Text is less consistent across engines. Oracle's `||` treats `NULL` as empty text, and the `CONCAT()` function skips `NULL`s in PostgreSQL, SQL Server and SQLite 3.44 or later ([SQLite 3.44.0 release notes](https://sqlite.org/releaselog/3_44_0.html)), but returns `NULL` in MySQL. Test it on your engine, and use `COALESCE` (below) when a column can be missing. Lesson 8 covers string functions.

## NULL in COUNT

`COUNT(*)` counts rows. `COUNT(column)` counts rows where that column is **not** `NULL`:

```sql
SELECT COUNT(*)     AS all_rows,
       COUNT(email) AS with_email,
       COUNT(city)  AS with_city
FROM customers;
```

| all_rows | with_email | with_city |
|---|---|---|
| 10 | 8 | 9 |

That difference is useful: one query tells you how complete each column is. `SUM`, `AVG`, `MIN`, and `MAX` also skip `NULL`s, which you'll see in Lesson 10.

## COALESCE — Replace NULL With Something Useful

`COALESCE` takes a list of values and returns the first one that isn't `NULL`:

```sql
SELECT name,
       COALESCE(email, 'no email on file') AS contact
FROM customers
WHERE customer_id IN (1, 3, 6)
ORDER BY customer_id;
```

| name | contact |
|---|---|
| Asha Menon | asha.menon@example.com |
| Priya Nair | no email on file |
| Kenji Sato | no email on file |

It can take more than two arguments, which makes it handy for fallbacks. Show the city, or the country if the city is missing:

```sql
SELECT name,
       COALESCE(city, country) AS location
FROM customers
WHERE country = 'Germany';
```

| name | location |
|---|---|
| Tom Becker | Berlin |
| Lena Fischer | Germany |

`COALESCE` is standard SQL and works everywhere. You may also meet engine-specific versions: `IFNULL` (SQLite, MySQL), `ISNULL` (SQL Server), and `NVL` (Oracle).

## NULLIF — Turn a Value Into NULL

`NULLIF(a, b)` returns `NULL` if `a` equals `b`, and `a` otherwise. Its classic use is avoiding division by zero:

```sql
SELECT 10 / NULLIF(0, 0) AS safe_division;
```

| safe_division |
|---|
| NULL |

In a real report you'd write something like `revenue / NULLIF(order_count, 0)`. When `order_count` is 0, you get `NULL` instead of an error (PostgreSQL and SQL Server raise one) or a silent `NULL` (SQLite, and MySQL by default: [MySQL arithmetic operators](https://dev.mysql.com/doc/refman/8.4/en/arithmetic-functions.html)). Either way, `NULLIF` makes your intent clear.

## The NOT IN Trap

This one catches experienced analysts too:

```sql
SELECT name, city
FROM customers
WHERE city NOT IN ('Chennai', NULL);
```

It returns **zero rows**. Here's why. `city NOT IN ('Chennai', NULL)` means `city <> 'Chennai' AND city <> NULL`. The second part is always unknown, so the whole condition can never be true.

You'd never type `NULL` into a list on purpose. But in Module 4, you'll write `NOT IN (SELECT some_column FROM other_table)`, and if that subquery returns even one `NULL`, your result silently becomes empty. The safe alternative, `NOT EXISTS`, is covered there.

## Common Mistakes

- **Writing `= NULL` or `<> NULL`.** Always use `IS NULL` / `IS NOT NULL`.
- **Treating `NULL` as zero or empty.** A missing discount isn't a zero discount. Decide which you mean and use `COALESCE` only when the replacement is truly correct.
- **Losing rows with `<>`.** Rows with `NULL` drop out of "not equal" filters. Add `OR column IS NULL` if they belong in the result.
- **Adding columns that can be `NULL`.** One missing value makes the whole sum `NULL`. Wrap each in `COALESCE(column, 0)` when zero is the right default.
- **`NOT IN` with a list or subquery that can contain `NULL`.** It returns nothing. Use `NOT EXISTS` or filter out the `NULL`s.

## Practice

Use the store database from Lesson 3.

**1.** Which customers are missing an email address or a city?

<details><summary>Show answer</summary>

```sql
SELECT name, email, city
FROM customers
WHERE email IS NULL
   OR city IS NULL;
```

| name | email | city |
|---|---|---|
| Priya Nair | NULL | Bengaluru |
| Kenji Sato | NULL | Tokyo |
| Lena Fischer | lena.f@example.com | NULL |

`IS NULL` is the only test that finds missing values. `email = NULL` would return nothing.

</details>

**2.** List the customers in Germany with their city, showing `Unknown` where the city is missing.

<details><summary>Show answer</summary>

```sql
SELECT name,
       COALESCE(city, 'Unknown') AS city
FROM customers
WHERE country = 'Germany';
```

| name | city |
|---|---|
| Tom Becker | Berlin |
| Lena Fischer | Unknown |

`COALESCE` returns its first value that isn't `NULL`, so Lena's missing city shows as `Unknown`.

</details>

## Key Takeaways

- `NULL` means unknown. It isn't zero, empty, or false.
- Comparisons with `NULL` give unknown, and `WHERE` drops unknown rows. Use `IS NULL` and `IS NOT NULL`.
- Arithmetic and text operations with `NULL` return `NULL`.
- `COUNT(*)` counts rows. `COUNT(column)` counts non-`NULL` values.
- `COALESCE` returns the first non-`NULL` value. `NULLIF` turns a chosen value into `NULL`.
- `NOT IN` with any `NULL` in the list returns zero rows.

## Next Lesson

Now you can handle missing values. In **Lesson 8: Calculated Columns and Built-in Functions**, you'll create new columns from existing ones: arithmetic, rounding, text functions, date functions, and type conversion.
