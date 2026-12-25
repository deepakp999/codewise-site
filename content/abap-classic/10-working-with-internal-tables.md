---
title: "Working with Internal Tables — The Deep Dive"
description: "Advanced internal table operations: MODIFY, DELETE, SORT, COLLECT, CORRESPONDING, FILTER, and FOR expressions in ABAP."
order: 10
module: "abap-fundamentals"
module_title: "ABAP Language Fundamentals"
tags: ["abap", "internal tables", "modify", "delete", "sort", "intermediate"]
prev_slug: "internal-tables"
next_slug: "field-symbols-and-references"
---

# Working with Internal Tables — The Deep Dive

## What You'll Learn
- Modifying rows in place, one at a time or by condition
- Deleting rows by index, by condition, and duplicates
- Sorting internal tables
- COLLECT for aggregation
- CORRESPONDING for mapping between structures
- FOR expressions and FILTER

## Setup

All snippets in this lesson belong to one SE38 program. The setup declares the course's five employees and keeps an untouched copy in `lt_original`. **Each section starts by resetting** `lt_employees` from that copy, so every output below can be worked out from these five rows alone.

```abap
REPORT z_itab_deep_dive.

TYPES: BEGIN OF ty_employee,
         name       TYPE string,
         department TYPE string,
         salary     TYPE i,
       END OF ty_employee.
TYPES ty_employee_tab TYPE STANDARD TABLE OF ty_employee WITH EMPTY KEY.

DATA: lt_employees TYPE ty_employee_tab,
      ls_employee  TYPE ty_employee.

lt_employees = VALUE #(
  ( name = `Alice`   department = `Engineering` salary = 120000 )
  ( name = `Bob`     department = `Marketing`   salary = 95000 )
  ( name = `Charlie` department = `Engineering` salary = 130000 )
  ( name = `Diana`   department = `Sales`       salary = 88000 )
  ( name = `Eve`     department = `Marketing`   salary = 92000 ) ).

DATA(lt_original) = lt_employees.
```

`ty_employee_tab` is a named table type. We need it for the FOR expressions later, and it lets `DATA(lt_original)` get the same type by inline declaration. On the BTP trial, the whole program goes into one console class `main` method (Lesson 5).

## Modifying Rows

### MODIFY by index

```abap
lt_employees = lt_original.

* Read row 2 (Bob), change the salary, write it back
READ TABLE lt_employees INTO ls_employee INDEX 2.
ls_employee-salary = 100000.
MODIFY lt_employees FROM ls_employee INDEX 2.

READ TABLE lt_employees INTO ls_employee INDEX 2.
WRITE / |{ ls_employee-name }'s new salary: { ls_employee-salary }|.
```

### Output (illustrative; not executed)
```
Bob's new salary: 100000
```

### Changing rows in a loop

```abap
lt_employees = lt_original.

* Give all engineers a 10 % raise
LOOP AT lt_employees INTO ls_employee WHERE department = `Engineering`.
  ls_employee-salary = ls_employee-salary * 11 / 10.
  MODIFY lt_employees FROM ls_employee.   " Without INDEX: the current loop row
ENDLOOP.

LOOP AT lt_employees INTO ls_employee WHERE department = `Engineering`.
  WRITE / |{ ls_employee-name }: { ls_employee-salary }|.
ENDLOOP.
```

### Output (illustrative; not executed)
```
Alice: 132000
Charlie: 143000
```

### MODIFY ... WHERE with TRANSPORTING

To set the *same* value in every matching row, one statement is enough. With `WHERE`, the `TRANSPORTING` addition is mandatory and names the fields to copy from the work area ([SAP's internal tables cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/01_Internal_Tables.md)):

```abap
lt_employees = lt_original.

* Everyone in Marketing moves to the new department name
ls_employee-department = `Brand Marketing`.
MODIFY lt_employees FROM ls_employee TRANSPORTING department
  WHERE department = `Marketing`.

LOOP AT lt_employees INTO ls_employee.
  WRITE / |{ ls_employee-name }: { ls_employee-department }|.
ENDLOOP.
```

### Output (illustrative; not executed)
```
Alice: Engineering
Bob: Brand Marketing
Charlie: Engineering
Diana: Sales
Eve: Brand Marketing
```

Only `department` is copied; names and salaries in those rows stay as they were.

## Deleting Rows

### DELETE by index

```abap
lt_employees = lt_original.
DELETE lt_employees INDEX 3.   " Removes Charlie, the third row
WRITE / |Rows left: { lines( lt_employees ) }|.   " 4
```

### DELETE by condition

```abap
lt_employees = lt_original.
DELETE lt_employees WHERE salary < 95000.   " Removes Diana and Eve
WRITE / |Rows left: { lines( lt_employees ) }|.   " 3
```

### DELETE ADJACENT DUPLICATES

```abap
lt_employees = lt_original.

* Keep one row per department. Duplicates must sit next to each other, so sort first.
SORT lt_employees BY department.
DELETE ADJACENT DUPLICATES FROM lt_employees COMPARING department.

LOOP AT lt_employees INTO ls_employee.
  WRITE / ls_employee-department.
ENDLOOP.
```

### Output (illustrative; not executed)
```
Engineering
Marketing
Sales
```

Which name survives in each department depends on the order after the sort. For rows with equal sort keys, `SORT` doesn't promise to keep their original order unless you add `STABLE`, so don't rely on the first name.

## Sorting

```abap
lt_employees = lt_original.

* Ascending is the default
SORT lt_employees BY salary.

* Descending
SORT lt_employees BY salary DESCENDING.

* Several fields: department A–Z, then salary high to low
SORT lt_employees BY department ASCENDING salary DESCENDING.

LOOP AT lt_employees INTO ls_employee.
  WRITE / |{ ls_employee-department } - { ls_employee-name } - { ls_employee-salary }|.
ENDLOOP.
```

### Output (illustrative; not executed)
```
Engineering - Charlie - 130000
Engineering - Alice - 120000
Marketing - Bob - 95000
Marketing - Eve - 92000
Sales - Diana - 88000
```

Only the last `SORT` matters for the output; the first two just show the syntax. Because the section resets the table, these are the original salaries, not the raised ones from earlier.

## COLLECT — Aggregation by Key

`COLLECT` has no direct Python or Java equivalent. It looks for a row with the same key in the target table: if there is one, it **adds** the numeric fields; if not, it inserts the row. SAP recommends using it mainly with tables that have a unique key, especially hashed tables ([SAP cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/01_Internal_Tables.md)). Here we use a sorted table with a unique key, so the result comes out in department order:

```abap
TYPES: BEGIN OF ty_dept_total,
         department TYPE string,
         salary     TYPE i,
         headcount  TYPE i,
       END OF ty_dept_total.

DATA: lt_totals TYPE SORTED TABLE OF ty_dept_total WITH UNIQUE KEY department,
      ls_total  TYPE ty_dept_total.

lt_employees = lt_original.

LOOP AT lt_employees INTO ls_employee.
  ls_total-department = ls_employee-department.
  ls_total-salary     = ls_employee-salary.
  ls_total-headcount  = 1.
  COLLECT ls_total INTO lt_totals.
ENDLOOP.

LOOP AT lt_totals INTO ls_total.
  WRITE / |{ ls_total-department }: { ls_total-headcount } employee(s), total salary { ls_total-salary }|.
ENDLOOP.
```

### Output (illustrative; not executed)
```
Engineering: 2 employee(s), total salary 250000
Marketing: 2 employee(s), total salary 187000
Sales: 1 employee(s), total salary 88000
```

Check the sums: Engineering 120000 + 130000 = 250000, Marketing 95000 + 92000 = 187000, Sales 88000. All fields that aren't part of the key must be numeric for `COLLECT`; that's why `salary` and `headcount` are `i`.

## CORRESPONDING — Map Between Structures

When two structures share field names, `CORRESPONDING` copies the fields with matching names:

```abap
TYPES: BEGIN OF ty_person,
         name TYPE string,
         age  TYPE i,
         city TYPE string,
       END OF ty_person.

TYPES: BEGIN OF ty_employee_ext,
         name       TYPE string,
         department TYPE string,
         city       TYPE string,
         salary     TYPE i,
       END OF ty_employee_ext.

DATA: ls_person  TYPE ty_person,
      ls_emp_ext TYPE ty_employee_ext.

ls_person = VALUE #( name = `Alice` age = 30 city = `Mumbai` ).

* name and city match; age and department/salary have no partner
ls_emp_ext = CORRESPONDING #( ls_person ).

WRITE / |Name: { ls_emp_ext-name }, City: { ls_emp_ext-city }, Dept: { ls_emp_ext-department }|.
```

### Output (illustrative; not executed)
```
Name: Alice, City: Mumbai, Dept: 
```

`department` has no match in `ty_person`, so it keeps its initial value (empty). `age` has no match in `ty_employee_ext`, so it's ignored. `CORRESPONDING` matches **names only**, never positions, and it works for whole tables too.

## FOR Expressions

FOR expressions (release 7.40 SP08 and later, per [SAP's release notes](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/33_ABAP_Release_News.md)) build a table from another table, like Python's list comprehensions:

```abap
lt_employees = lt_original.

* Filter: like [e for e in employees if e.dept == 'Engineering']
DATA(lt_engineers) = VALUE ty_employee_tab(
  FOR ls_e IN lt_employees WHERE ( department = `Engineering` )
  ( ls_e ) ).

* Transform: one name per row, like [e.name for e in employees]
TYPES: BEGIN OF ty_name_only,
         name TYPE string,
       END OF ty_name_only.
TYPES ty_name_tab TYPE STANDARD TABLE OF ty_name_only WITH EMPTY KEY.

DATA(lt_names) = VALUE ty_name_tab(
  FOR ls_n IN lt_employees
  ( name = ls_n-name ) ).

WRITE / |Engineers: { lines( lt_engineers ) }, names: { lines( lt_names ) }|.
```

### Output (illustrative; not executed)
```
Engineers: 2, names: 5
```

`VALUE` needs a named table type here (`ty_employee_tab`, `ty_name_tab`), because `#` can't be used when the target is declared inline. `ls_e` and `ls_n` exist only inside their expressions.

## FILTER

`FILTER` (also 7.40 SP08) extracts rows using a table key. The source table needs a sorted or hashed key on the fields in the `WHERE` condition ([SAP's constructor expressions cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/05_Constructor_Expressions.md)):

```abap
DATA lt_sorted TYPE SORTED TABLE OF ty_employee WITH NON-UNIQUE KEY department.

lt_sorted = lt_original.   " Copying into a sorted table sorts the rows by department

DATA(lt_engineering) = FILTER #( lt_sorted WHERE department = `Engineering` ).

LOOP AT lt_engineering INTO ls_employee.
  WRITE / ls_employee-name.
ENDLOOP.
```

### Output (illustrative; not executed)
```
Alice
Charlie
```

Both engineers share the key value `Engineering`, and this lesson doesn't rely on the order of rows with equal keys in a non-unique sorted table, so on your system Charlie may be listed before Alice. Because `FILTER` uses the key, it doesn't scan every row the way `LOOP ... WHERE` on a standard table does. On a standard table without such a key, `FILTER` is a syntax error; use a FOR expression with `WHERE` instead.

## Common Mistakes

- **Forgetting that SORT changes the table in place.** Python's `sorted()` returns a new list; ABAP's `SORT` reorders the original. Copy the table first if you still need the old order, as this lesson does with `lt_original`.
- **Deleting in a loop when one statement would do.** Deleting the current row inside `LOOP AT` is allowed (the loop simply doesn't process that row again), but `DELETE ... WHERE` outside the loop is shorter and clearer.
- **COLLECT on a table without a proper key.** On a standard table, `COLLECT` matches rows on the default key, which may not be the fields you think. Declare the target with an explicit unique key, as above.
- **Expecting FILTER on any table.** It needs a sorted or hashed key on the filter fields.
- **Forgetting TRANSPORTING with MODIFY ... WHERE.** It's mandatory there, and it's what stops the other fields from being overwritten.

## Practice

Start each answer with `lt_employees = lt_original.`

**1. Remove everyone in Marketing, then sort the rest by salary, highest first, and print them.**

<details><summary>Show answer</summary>

```abap
lt_employees = lt_original.

DELETE lt_employees WHERE department = `Marketing`.
SORT lt_employees BY salary DESCENDING.

LOOP AT lt_employees INTO ls_employee.
  WRITE / |{ ls_employee-name }: { ls_employee-salary }|.
ENDLOOP.
```

Output (illustrative; not executed): Charlie 130000, Alice 120000, Diana 88000.

</details>

**2. Using a FOR expression, build a table of everyone earning at least 95000, then print how many rows it has.**

<details><summary>Show answer</summary>

```abap
lt_employees = lt_original.

DATA(lt_well_paid) = VALUE ty_employee_tab(
  FOR ls_w IN lt_employees WHERE ( salary >= 95000 )
  ( ls_w ) ).

WRITE / |Earning 95000 or more: { lines( lt_well_paid ) }|.
```

Alice, Bob and Charlie, so 3.

</details>

**3. Use COLLECT to compute the total salary per department after giving everyone in Sales a 5 % raise.**

<details><summary>Show answer</summary>

```abap
lt_employees = lt_original.
CLEAR lt_totals.

LOOP AT lt_employees INTO ls_employee.
  IF ls_employee-department = `Sales`.
    ls_employee-salary = ls_employee-salary * 105 / 100.
  ENDIF.
  ls_total-department = ls_employee-department.
  ls_total-salary     = ls_employee-salary.
  ls_total-headcount  = 1.
  COLLECT ls_total INTO lt_totals.
ENDLOOP.

LOOP AT lt_totals INTO ls_total.
  WRITE / |{ ls_total-department }: { ls_total-salary }|.
ENDLOOP.
```

Output (illustrative; not executed): Engineering 250000, Marketing 187000, Sales 92400 (88000 × 105 / 100). `CLEAR lt_totals` empties the table from the COLLECT section first; otherwise the new sums would be added to the old ones. The raise only changes the work area, not `lt_employees`, which is fine because we only need the totals.

</details>

## Key Takeaways

- `MODIFY ... INDEX n` changes one row; inside `LOOP AT`, `MODIFY itab FROM wa` changes the current row; `MODIFY ... TRANSPORTING ... WHERE` sets fields in all matching rows.
- `DELETE` removes by index or `WHERE`; `DELETE ADJACENT DUPLICATES` needs the table sorted by the compared fields.
- `SORT` reorders in place, by several fields and directions.
- `COLLECT` sums numeric fields per key, best with a uniquely keyed target table.
- `CORRESPONDING` copies fields by name. FOR expressions build tables like list comprehensions; `FILTER` needs a sorted or hashed key.

## Next Lesson

Internal tables hold data. But how do you work on that data without copying it into a work area each time? In **Lesson 11: Work Areas, Field Symbols, and Data References**, we'll learn the three ways to access rows in ABAP, and when each one is the right choice.
