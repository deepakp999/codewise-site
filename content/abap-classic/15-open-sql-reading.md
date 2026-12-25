---
title: "ABAP SQL (Open SQL) — Reading from the Database"
description: "Master ABAP's SELECT statement: single and multiple rows, WHERE conditions, joins, aggregates and window functions, FOR ALL ENTRIES and its modern alternative, in classic and modern ABAP SQL syntax."
order: 15
module: "data-dictionary"
module_title: "Data Dictionary & Database"
tags: ["abap", "abap sql", "open sql", "select", "database", "intermediate"]
prev_slug: "database-tables"
next_slug: "modifying-data"
---

# ABAP SQL (Open SQL) — Reading from the Database

## What You'll Learn
- Why "Open SQL" is now called ABAP SQL, and what that tells you
- Classic and modern SELECT syntax side by side
- SELECT SINGLE, SELECT INTO TABLE and WHERE conditions
- Joins, aggregates and window functions
- FOR ALL ENTRIES, its traps, and the modern alternative

## Open SQL Is Now ABAP SQL

ABAP has its own SQL dialect, built into the language. The ABAP runtime translates it into the database's native SQL, adds the client condition for you (Lesson 14) and can serve reads from the table buffer.

For decades it was called **Open SQL**, because the same statement ran on every database SAP supported. With ABAP release 7.53, SAP renamed it **ABAP SQL**. The reason, in SAP's words: some parts of it "now only support certain database platforms, specifically SAP HANA database, and hence … it is no longer fully platform-independent". In the same release SAP HANA became the only supported standard database of AS ABAP ([SAP release news, via SAP's ABAP cheat sheets](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/33_ABAP_Release_News.md)). You'll hear both names. Older documentation, code comments and interview questions say Open SQL; current SAP documentation says ABAP SQL.

ABAP SQL also grew a lot. Window functions, for example, which classic Open SQL lacked, arrived in release 7.54 (see below).

## Classic vs. Modern Syntax

You'll read both styles in real systems. The modern style (7.40 SP05 and later) is what you should write:

```abap
REPORT z_sql_syntax_styles.

DATA: lt_emps_old TYPE STANDARD TABLE OF zemployees,
      lv_dept     TYPE zemployees-department VALUE 'Engineering'.

START-OF-SELECTION.
  " Classic style: blank-separated list, no @, INTO before WHERE
  SELECT employee_id name salary currency
    FROM zemployees
    INTO CORRESPONDING FIELDS OF TABLE lt_emps_old
    WHERE department = lv_dept.

  " Modern style: comma-separated list, @ before ABAP variables, INTO last
  SELECT employee_id, name, salary, currency
    FROM zemployees
    WHERE department = @lv_dept
    INTO TABLE @DATA(lt_emps_new).
```

What changed, per SAP's release notes:
- **Comma-separated lists** are "the recommended way" from 7.40 SP05, which "makes blank-separated lists obsolete".
- **The `@` escape character** marks ABAP variables (host variables). Host variables without it are obsolete.
- **INTO as the last clause** is possible from 7.40 SP08, and it "can and should" go there.
- **Inline declarations** like `INTO TABLE @DATA(lt_emps_new)` (7.40 SP08) create the target with the right structure for you.

Using any of these switches the compiler to a **strict mode** for that statement, which turns syntax warnings into errors. So don't mix the styles inside one statement: once you write `@` or `@DATA(...)`, write every list with commas and put `@` before every ABAP variable in it.

## SELECT SINGLE

```abap
REPORT z_abap_sql_read.

START-OF-SELECTION.
  SELECT SINGLE name, department, salary, currency
    FROM zemployees
    WHERE employee_id = '0000000001'
    INTO @DATA(ls_employee).

  IF sy-subrc = 0.
    WRITE: / |{ ls_employee-name } works in { ls_employee-department }|.
  ELSE.
    WRITE: / 'Employee not found'.
  ENDIF.
```

### Output, with the data from Lesson 14 (illustrative; not executed)
```
Alice Johnson works in Engineering
```

`SELECT SINGLE` returns one row. Give it the full primary key (the client is added automatically). Without the full key, any matching row may come back. Always check `sy-subrc`: 0 = found, 4 = not found.

**Performance rule:** list only the columns you need. SAP's performance notes advise "specify concrete columns in the SELECT statement instead of using the asterisk" ([SAP ABAP cheat sheet: Performance Notes](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/32_Performance_Notes.md)).

## SELECT INTO TABLE

```abap
  SELECT employee_id, name, salary
    FROM zemployees
    WHERE department = 'Engineering'
    ORDER BY name
    INTO TABLE @DATA(lt_engineers).

  WRITE: / |Found { lines( lt_engineers ) } engineers|.
  LOOP AT lt_engineers INTO DATA(ls_eng).
    WRITE: / |{ ls_eng-employee_id }: { ls_eng-name }|.
  ENDLOOP.
```

`INTO TABLE` loads all matching rows at once. This is the standard pattern: read into an internal table, then process in memory.

## WHERE Conditions

```abap
  " Comparison
  SELECT name FROM zemployees WHERE salary > 100000 INTO TABLE @DATA(lt_high).

  " Range
  SELECT name FROM zemployees
    WHERE hire_date BETWEEN '20200101' AND '20201231'
    INTO TABLE @DATA(lt_hired_2020).

  " List of values
  SELECT name FROM zemployees
    WHERE department IN ( 'Sales', 'Marketing' )
    INTO TABLE @DATA(lt_commercial).

  " Pattern
  SELECT name FROM zemployees
    WHERE name LIKE '%Smith%'
    INTO TABLE @DATA(lt_smiths).

  " Combined, with a variable
  DATA lv_min_salary TYPE zemployees-salary VALUE '90000.00'.
  SELECT name, salary FROM zemployees
    WHERE department = 'Marketing'
      AND salary >= @lv_min_salary
    INTO TABLE @DATA(lt_marketing).
```

Literals need no `@`. ABAP variables do.

## Joins

ZEMPLOYEES has no partner table yet, so the join examples use the sales tables (Lesson 13):

```abap
  " Inner join: orders with their customer's name
  SELECT v~vbeln, v~erdat, v~netwr, k~name1
    FROM vbak AS v
    INNER JOIN kna1 AS k ON v~kunnr = k~kunnr
    WHERE v~erdat >= '20260101'
    INTO TABLE @DATA(lt_order_details).

  " Left outer join: all German customers, with order data where it exists
  SELECT k~kunnr, k~name1, v~vbeln, v~netwr
    FROM kna1 AS k
    LEFT OUTER JOIN vbak AS v ON k~kunnr = v~kunnr
    WHERE k~land1 = 'DE'
    INTO TABLE @DATA(lt_cust_orders).
```

For a customer without orders, the outer join returns null in the VBAK columns, and the ABAP target receives initial values (empty `vbeln`, zero `netwr`).

## Aggregates

```abap
  " Count rows
  SELECT COUNT(*) FROM zemployees
    WHERE department = 'Engineering'
    INTO @DATA(lv_count).

  " Sum and count per department (group by currency too: never add up mixed currencies)
  SELECT department, currency,
         COUNT(*)      AS headcount,
         SUM( salary ) AS total_salary
    FROM zemployees
    GROUP BY department, currency
    HAVING COUNT(*) > 1
    ORDER BY department
    INTO TABLE @DATA(lt_dept_totals).
```

## Window Functions (Release 7.54 and Later)

A window function adds a calculated value to each row without collapsing the rows like GROUP BY does. Here every employee row also carries its department's total:

```abap
  SELECT department, name, salary,
         SUM( salary ) OVER( PARTITION BY department ) AS dept_total
    FROM zemployees
    ORDER BY department, name
    INTO TABLE @DATA(lt_with_totals).
```

`OVER( PARTITION BY ... )` defines the "window". SAP's ABAP SQL cheat sheet shows the full syntax, including ORDER BY and frames inside OVER ([SAP ABAP cheat sheet: ABAP SQL](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/03_ABAP_SQL.md)). On releases before 7.54 you'd do this with GROUP BY plus a loop in ABAP.

## FOR ALL ENTRIES and Its Modern Alternative

You'll meet `FOR ALL ENTRIES` (FAE) in almost every older program. It reads rows that match the contents of an internal table:

```abap
  " Step 1: orders since 1 January
  SELECT vbeln, kunnr FROM vbak
    WHERE erdat >= '20260101'
    INTO TABLE @DATA(lt_orders).

  " Step 2: the customers of those orders
  IF lt_orders IS NOT INITIAL.          " never run FAE with an empty table
    SELECT kunnr, name1, land1 FROM kna1
      FOR ALL ENTRIES IN @lt_orders
      WHERE kunnr = @lt_orders-kunnr
      INTO TABLE @DATA(lt_customers).
  ENDIF.
```

SAP now calls this addition deprecated and lists its pitfalls ([SAP ABAP cheat sheet: ABAP SQL](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/03_ABAP_SQL.md)):
- **Empty driver table:** "the entire WHERE condition is ignored, and the statement returns every row from the database table". That's why the `IF ... IS NOT INITIAL` check is mandatory.
- **Implicit DISTINCT:** duplicate result rows are removed silently.
- **Restrictions:** no GROUP BY, no SQL expressions, ORDER BY only by primary key.

From release 7.52, an internal table can be a data source in a SELECT, so you can join it directly:

```abap
  SELECT DISTINCT k~kunnr, k~name1, k~land1
    FROM kna1 AS k
    INNER JOIN @lt_orders AS o ON k~kunnr = o~kunnr
    INTO TABLE @DATA(lt_customers_join).
```

No emptiness check needed: an empty `lt_orders` simply gives an empty result. SAP's release note adds that when the table's data has to be passed to the database, the statement "cannot be executed on all database systems"; SAP HANA supports it. Use this in new code when your release and database allow it, and keep FAE (with the check) for older systems.

## Common Mistakes

- **FOR ALL ENTRIES with an empty driver table.** It reads the whole table. Always wrap it in `IF lt_driver IS NOT INITIAL`, or use a join with `@itab`.
- **Mixing classic and modern syntax in one statement.** Strict mode rejects it. Pick the modern style.
- **`SELECT *` everywhere.** List the columns you need.
- **Not checking sy-subrc after SELECT SINGLE.** If nothing is found, the target keeps whatever it held before.
- **SELECT inside a LOOP.** One database round trip per row. Read once into an internal table (join or FAE) and look up in memory.
- **Summing amounts across currencies.** Group by the currency field.

## Key Takeaways

- Open SQL was renamed ABAP SQL in 7.53. Same idea, many more features, and HANA-only for some of them.
- Write the modern syntax: commas, `@` for ABAP variables, INTO last, inline declarations.
- `SELECT SINGLE` with the full key for one row, `INTO TABLE` for many, and always check `sy-subrc`.
- Prefer joins (including joins with internal tables from 7.52) over FOR ALL ENTRIES in new code. If you use FAE, check the driver table first.
- Window functions (7.54+) give per-group values without losing rows.

## Practice

**1. Rewrite this classic statement in modern ABAP SQL with an inline declaration.**

```abap
DATA lt_old TYPE STANDARD TABLE OF zemployees.
SELECT * FROM zemployees INTO TABLE lt_old WHERE department = 'Sales'.
```

<details><summary>Show answer</summary>

```abap
SELECT employee_id, name, department, salary, currency, hire_date
  FROM zemployees
  WHERE department = 'Sales'
  INTO TABLE @DATA(lt_sales).
```

Listing the columns instead of `*` is the recommended style. `SELECT *` would also be valid modern syntax.

</details>

**2. Print each department with its headcount and total salary, largest total first.**

<details><summary>Show answer</summary>

```abap
SELECT department, currency,
       COUNT(*)      AS headcount,
       SUM( salary ) AS total_salary
  FROM zemployees
  GROUP BY department, currency
  INTO TABLE @DATA(lt_totals).

SORT lt_totals BY total_salary DESCENDING.

LOOP AT lt_totals INTO DATA(ls_total).
  WRITE: / |{ ls_total-department }: { ls_total-headcount } people, { ls_total-total_salary } { ls_total-currency }|.
ENDLOOP.
```

</details>

**3. You have `lt_ids`, a table of employee IDs. Read the names of those employees without FOR ALL ENTRIES. Assume release 7.52 or later.**

<details><summary>Show answer</summary>

```abap
TYPES: BEGIN OF ty_id,
         employee_id TYPE zemployees-employee_id,
       END OF ty_id.
DATA lt_ids TYPE STANDARD TABLE OF ty_id WITH EMPTY KEY.

lt_ids = VALUE #( ( employee_id = '0000000001' ) ( employee_id = '0000000002' ) ).

SELECT e~employee_id, e~name
  FROM zemployees AS e
  INNER JOIN @lt_ids AS i ON e~employee_id = i~employee_id
  INTO TABLE @DATA(lt_names).
```

If `lt_ids` is empty, `lt_names` is empty too, with no special check.

</details>

## Next Lesson

You can read data. In **Lesson 16: Modifying Data — INSERT, UPDATE, DELETE, MODIFY**, we'll write data back to the database safely, and learn how SAP LUWs, the update task and lock objects keep it consistent.
