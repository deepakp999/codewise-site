---
title: "Internal Tables — ABAP's Most Important Concept"
description: "Master ABAP internal tables: STANDARD, SORTED, and HASHED table types. Learn APPEND, READ TABLE, LOOP AT, and how they compare to Python lists."
order: 9
module: "abap-fundamentals"
module_title: "ABAP Language Fundamentals"
tags: ["abap", "internal tables", "standard table", "sorted table", "beginner"]
prev_slug: "control-flow"
next_slug: "working-with-internal-tables"
---

# Internal Tables — ABAP's Most Important Concept

## What You'll Learn
- What internal tables are and why they're central to ABAP
- Three table types: STANDARD, SORTED, HASHED
- How to declare, fill, and read internal tables
- The line type and work area, and why old code has "header lines"
- How internal tables compare to Python lists and Java collections

The code builds one SE38 program step by step: the declarations in "Creating Your First Internal Table" come first, and each later block continues it. Everything here also runs in a console class on the BTP trial (Lesson 5); only the old header-line syntax doesn't.

## Why Internal Tables Matter

If you learn one thing from this course, make it internal tables. Every ABAP program uses them. Every SAP database query returns data into them. Every ALV report displays them. Every interface passes data through them.

An internal table is ABAP's in-memory data structure for holding multiple rows of data — like a Python list of dictionaries, or a Java ArrayList of objects. But internal tables have unique features that don't exist in other languages.

## Creating Your First Internal Table

```abap
REPORT z_internal_tables.

* Step 1: Define the line type (what one row looks like)
TYPES: BEGIN OF ty_employee,
         name       TYPE string,
         department TYPE string,
         salary     TYPE i,
       END OF ty_employee.

* Step 2: Declare the table and a work area
DATA: lt_employees TYPE TABLE OF ty_employee,  " The table (list)
      ls_employee  TYPE ty_employee.            " Work area (one row)

* Step 3: Fill the table row by row
ls_employee-name = `Alice`.
ls_employee-department = `Engineering`.
ls_employee-salary = 120000.
APPEND ls_employee TO lt_employees.

ls_employee-name = `Bob`.
ls_employee-department = `Marketing`.
ls_employee-salary = 95000.
APPEND ls_employee TO lt_employees.

ls_employee-name = `Charlie`.
ls_employee-department = `Engineering`.
ls_employee-salary = 130000.
APPEND ls_employee TO lt_employees.

* Step 4: Read the table
LOOP AT lt_employees INTO ls_employee.
  WRITE: / |{ ls_employee-name } - { ls_employee-department } - { ls_employee-salary }|.
ENDLOOP.
```

### Output (illustrative; not executed)
```
Alice - Engineering - 120000
Bob - Marketing - 95000
Charlie - Engineering - 130000
```

**Coming from Python:** This is roughly equivalent to:
```python
employees = []
employees.append({"name": "Alice", "department": "Engineering", "salary": 120000})
employees.append({"name": "Bob", "department": "Marketing", "salary": 95000})
for emp in employees:
    print(f"{emp['name']} - {emp['department']} - {emp['salary']}")
```

But ABAP requires you to define the structure first (`TYPES`), declare the table and work area (`DATA`), and populate via the work area.

## Modern Syntax — VALUE Constructor

Since ABAP release 7.40, you can fill a table in one expression. This replaces the table from Step 3 with all five employees of the course's running example:

```abap
lt_employees = VALUE #(
  ( name = `Alice`   department = `Engineering` salary = 120000 )
  ( name = `Bob`     department = `Marketing`   salary = 95000 )
  ( name = `Charlie` department = `Engineering` salary = 130000 )
  ( name = `Diana`   department = `Sales`       salary = 88000 )
  ( name = `Eve`     department = `Marketing`   salary = 92000 ) ).

LOOP AT lt_employees INTO DATA(ls_emp).
  WRITE: / |{ ls_emp-name } earns { ls_emp-salary }|.
ENDLOOP.
```

### Output (illustrative; not executed)
```
Alice earns 120000
Bob earns 95000
Charlie earns 130000
Diana earns 88000
Eve earns 92000
```

Much cleaner. `VALUE #( )` takes its type from the target (`#`), and each inner `( ... )` is one row. The examples below use this five-row table.

## Three Table Types

ABAP has three internal table types, each optimized for different access patterns:

### STANDARD TABLE (default)

```abap
DATA: lt_standard TYPE STANDARD TABLE OF ty_employee WITH EMPTY KEY.
```

- Rows stored in insertion order
- Access by index: fast (`sy-tabix`)
- Access by key: slow (linear scan)
- **Think of it as:** Python's `list` — append at end, loop through, access by position
- **Use when:** you fill once and loop through, or access by row number

### SORTED TABLE

```abap
DATA: lt_sorted TYPE SORTED TABLE OF ty_employee WITH UNIQUE KEY name.
```

- Rows automatically sorted by the specified key
- Access by key: fast (binary search)
- Fill it with `INSERT ... INTO TABLE`, which puts each row in its sorted place. `APPEND` only works if the new row happens to belong at the end; otherwise it's a runtime error. That's why [SAP recommends INSERT for sorted tables](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/01_Internal_Tables.md)
- **Think of it as:** a list that's always sorted — like Python's `bisect.insort`
- **Use when:** you need fast lookups by a known key

### HASHED TABLE

```abap
DATA: lt_hashed TYPE HASHED TABLE OF ty_employee WITH UNIQUE KEY name.
```

- Rows stored in a hash map by key
- Access by key: fastest (O(1) — constant time)
- No index access: no `INDEX n` reads, and `APPEND` isn't allowed
- **Think of it as:** Python's `dict` or Java's `HashMap`
- **Use when:** you need very fast lookups by key on large datasets

### Performance Comparison

```
Operation              STANDARD    SORTED     HASHED
──────────────────     ─────────   ─────────  ─────────
APPEND/INSERT          O(1)        O(log n)   O(1)
READ by key            O(n)        O(log n)   O(1)
READ by index          O(1)        O(1)       N/A
LOOP (full scan)       O(n)        O(n)       O(n)
DELETE by key          O(n)        O(log n)   O(1)
```

The O-notation is the usual textbook view, simplified. The practical rule from [SAP's internal tables cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/01_Internal_Tables.md): a key read on a standard table is a linear search, so **standard tables with more than about 100 rows aren't a good fit if you mostly read them by key**. Use SORTED or HASHED there (or a secondary key, which later lessons touch on).

## Reading a Single Row

### READ TABLE — by key

```abap
* Find Bob in the table
READ TABLE lt_employees INTO ls_employee WITH KEY name = 'Bob'.

IF sy-subrc = 0.
  WRITE: / |Found: { ls_employee-name } earns { ls_employee-salary }|.
ELSE.
  WRITE: / 'Not found'.
ENDIF.
```

### Output (illustrative; not executed)
```
Found: Bob earns 95000
```

`sy-subrc = 0` means found; a non-zero value (usually `4`) means not found. Always check `sy-subrc` after READ TABLE.

### READ TABLE — by index

```abap
* Get the second row
READ TABLE lt_employees INTO ls_employee INDEX 2.

IF sy-subrc = 0.
  WRITE: / |Row 2: { ls_employee-name }|.
ENDIF.
```

### Output (illustrative; not executed)
```
Row 2: Bob
```

### Modern syntax — table expressions

```abap
* Direct access with brackets (ABAP 7.40+)
TRY.
    DATA(ls_found) = lt_employees[ name = 'Charlie' ].
    WRITE: / |Found: { ls_found-name }|.
  CATCH cx_sy_itab_line_not_found.
    WRITE: / 'Not found'.
ENDTRY.
```

Table expressions (`lt_table[ key = value ]`) are cleaner than READ TABLE, but they throw an exception if the row isn't found — you need TRY/CATCH.

## Checking if a Row Exists

```abap
* Check without reading the data
IF line_exists( lt_employees[ name = 'Alice' ] ).
  WRITE: / 'Alice exists in the table'.
ENDIF.
```

## Getting the Row Count

```abap
DATA(lv_count) = lines( lt_employees ).
WRITE: / |Table has { lv_count } rows|.
```

### Output (illustrative; not executed)
```
Table has 5 rows
```

## The Work Area Pattern

The traditional ABAP pattern uses a work area as a buffer between the program and the table:

```abap
* Fill via work area: a sixth employee
CLEAR ls_employee.                        " Reset the work area
ls_employee-name = `Frank`.
ls_employee-department = `Sales`.
ls_employee-salary = 85000.
APPEND ls_employee TO lt_employees.        " Copy the work area into the table

* Change via work area: 10 % raise for everyone
LOOP AT lt_employees INTO ls_employee.     " Copy each row into the work area
  ls_employee-salary = ls_employee-salary * 11 / 10.  " Change the copy
  MODIFY lt_employees FROM ls_employee.    " Write the copy back to the current row
ENDLOOP.
```

`CLEAR` resets all fields to their initial values, which matters before you reuse a work area: without it, fields from the previous row leak into the next one. Two more details: `* 11 / 10` is used because ABAP numeric literals can't have decimals (`* 1.1` would end the statement at the period), and inside `LOOP AT`, `MODIFY lt_employees FROM ls_employee` without an index changes the current row. Lesson 11 shows field symbols, which change rows without the copy.

## Header Lines in Old Code

In older programs you'll see declarations like these:

```abap
* Obsolete style: you will read this, don't write it
DATA lt_old TYPE ty_employee OCCURS 0 WITH HEADER LINE.
```

A **header line** is a work area with the same name as the table, so `lt_old` sometimes means the table and sometimes the row, and `lt_old[]` is needed to say "the table". SAP's release notes describe it as a mixture of two data objects under one name, which is why tables without header lines were introduced ([SAP release notes](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/33_ABAP_Release_News.md)). One place you can't avoid it: the selection tables of `SELECT-OPTIONS` (Lesson 18) still have a header line. In new code, always declare a separate work area as in this lesson.

## Common Mistakes

- **Forgetting CLEAR before reusing a work area.** If you APPEND a row, then change only the name field and APPEND again, the department and salary from the first row carry over. Always CLEAR the work area before building a new row.
- **Using READ TABLE without checking sy-subrc.** If the row isn't found, the work area retains its previous values — you'll process stale data without realizing it. Always check `sy-subrc = 0`.
- **Using STANDARD TABLE for frequent key lookups on large data.** READ TABLE by key on a STANDARD TABLE scans linearly: fine for a few dozen rows, slow for 100,000. Use SORTED or HASHED for large lookup tables.
- **APPENDing to a SORTED table.** Use `INSERT ... INTO TABLE`.
- **Confusing table types after the fact.** You choose the table type at declaration. You can't change a STANDARD TABLE to a HASHED TABLE later. Choose based on your access pattern.

## Practice

Continue the program after the five-row `VALUE #( )` fill.

**1. Read Diana's row with READ TABLE and print her department. Then try to read `Zoe` and print `Zoe not found` when she isn't there.**

<details><summary>Show answer</summary>

```abap
READ TABLE lt_employees INTO ls_employee WITH KEY name = `Diana`.
IF sy-subrc = 0.
  WRITE / |Diana works in { ls_employee-department }|.
ENDIF.

READ TABLE lt_employees INTO ls_employee WITH KEY name = `Zoe`.
IF sy-subrc <> 0.
  WRITE / 'Zoe not found'.
ENDIF.
```

After the failed read, `ls_employee` still holds Diana's row, which is why you test `sy-subrc` instead of looking at the work area.

</details>

**2. Declare a HASHED table of the same line type with a unique key on `name`, fill it from `lt_employees`, and print Eve's salary with a table expression.**

<details><summary>Show answer</summary>

```abap
DATA lt_by_name TYPE HASHED TABLE OF ty_employee WITH UNIQUE KEY name.

lt_by_name = lt_employees.

TRY.
    WRITE / |Eve earns { lt_by_name[ name = `Eve` ]-salary }|.
  CATCH cx_sy_itab_line_not_found.
    WRITE / 'Eve not found'.
ENDTRY.
```

Assigning a standard table to a hashed one copies the rows and builds the hash key. It works here because the names are unique; a duplicate name would cause a runtime error.

</details>

**3. Count the Marketing employees without writing an `IF` inside the loop.**

<details><summary>Show answer</summary>

```abap
DATA lv_marketing TYPE i.

LOOP AT lt_employees INTO ls_employee WHERE department = `Marketing`.
  lv_marketing = lv_marketing + 1.
ENDLOOP.

WRITE / |Marketing employees: { lv_marketing }|.
```

Bob and Eve, so the result is 2. `WHERE` on `LOOP AT` does the filtering.

</details>

## Key Takeaways

- Internal tables are ABAP's core data structure — like Python lists but with structured rows and typed keys.
- Three types: STANDARD (general purpose), SORTED (fast binary search; fill with INSERT), HASHED (fastest key lookup; no index).
- Fill with APPEND or VALUE constructor. Read with READ TABLE, table expressions, or LOOP AT.
- Always check `sy-subrc` after READ TABLE — 0 = found, 4 = not found.
- Always CLEAR the work area before building a new row.
- Use `lines()` for count, `line_exists()` for existence checks.

## Next Lesson

You can create and read internal tables. In **Lesson 10: Working with Internal Tables — The Deep Dive**, we'll learn MODIFY, DELETE, SORT, COLLECT, and the advanced operations that make internal tables powerful.
