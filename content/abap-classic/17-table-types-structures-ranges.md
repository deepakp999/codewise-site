---
title: "Table Types, Structures, and Ranges"
description: "Learn reusable ABAP type definitions: TYPE TABLE OF, nested structures, RANGE for flexible selections, and organizing complex data models."
order: 17
module: "data-dictionary"
module_title: "Data Dictionary & Database"
tags: ["abap", "table types", "structures", "ranges", "type definitions", "intermediate"]
prev_slug: "modifying-data"
next_slug: "selection-screens"
---

# Table Types, Structures, and Ranges

## What You'll Learn
- Defining reusable structures with TYPES
- Table types with explicit keys, for method parameters
- Nested and deep structures
- RANGE tables for flexible selections, and how they work in SELECT
- Composing structures with INCLUDE TYPE

## Defining Structures with TYPES

```abap
REPORT z_type_definitions.

" A structure type: a blueprint, no memory yet
TYPES: BEGIN OF ty_order,
         order_id    TYPE vbak-vbeln,
         customer_id TYPE vbak-kunnr,
         order_date  TYPE vbak-erdat,
         amount      TYPE vbak-netwr,
         status      TYPE c LENGTH 1,
       END OF ty_order.

" Variables created from it
DATA: ls_order  TYPE ty_order,                              " one row
      lt_orders TYPE STANDARD TABLE OF ty_order WITH EMPTY KEY. " table of rows
```

`TYPES` defines a blueprint. `DATA` creates variables from it. Change `ty_order` once and every variable built on it follows. Typing the fields from the database table (`vbak-vbeln`) keeps them identical to the DDIC definitions (Lesson 13).

## Table Types

A table type fixes the table category and its key:

```abap
" Standard table with an explicit non-unique key
TYPES tt_orders        TYPE STANDARD TABLE OF ty_order WITH NON-UNIQUE KEY order_id.

" Sorted table, unique key: kept in key order, fast binary lookups
TYPES tt_orders_sorted TYPE SORTED TABLE OF ty_order WITH UNIQUE KEY order_id.

" Hashed table, unique key: constant-time lookups by full key
TYPES tt_orders_hashed TYPE HASHED TABLE OF ty_order WITH UNIQUE KEY order_id.

" Use the named type in a method signature
CLASS lcl_processor DEFINITION.
  PUBLIC SECTION.
    METHODS process_orders IMPORTING it_orders TYPE tt_orders.
ENDCLASS.

CLASS lcl_processor IMPLEMENTATION.
  METHOD process_orders.
    WRITE: / |{ lines( it_orders ) } orders received|.
  ENDMETHOD.
ENDCLASS.
```

Method parameters need a **named** type. You can't write `TYPE TABLE OF ty_order` in a METHODS statement, so define a table type first (or use a DDIC table type).

About keys: `DATA itab TYPE TABLE OF struct` without a key gets the **standard key**, which for a structured row SAP's cheat sheet describes as "all fields with character-like and byte-like data types" ([SAP ABAP cheat sheet: Internal Tables](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/01_Internal_Tables.md)). That's rarely what you want. Say what you mean: `WITH EMPTY KEY` for tables you only loop over, or an explicit `WITH ... KEY` for tables you look things up in.

## Nested and Deep Structures

```abap
TYPES: BEGIN OF ty_address,
         street  TYPE string,
         city    TYPE string,
         zip     TYPE string,
         country TYPE land1,
       END OF ty_address.

TYPES: BEGIN OF ty_customer_full,
         customer_id TYPE kna1-kunnr,
         name        TYPE string,
         address     TYPE ty_address,   " nested structure
         orders      TYPE tt_orders,    " deep: contains an internal table
       END OF ty_customer_full.

DATA ls_customer TYPE ty_customer_full.

START-OF-SELECTION.
  ls_customer-name            = 'Alice'.
  ls_customer-address-city    = 'Mumbai'.
  ls_customer-address-country = 'IN'.
  APPEND VALUE #( order_id = '0000100001' amount = '2500.00' status = 'O' )
         TO ls_customer-orders.
```

Nested components chain with dashes: `ls_customer-address-city`. A structure that contains an internal table (or a string or reference) is called **deep**. Deep structures are common for business objects, but a deep structure can't be a database row and can't get a start value with `DATA ... VALUE`.

## RANGES: Selection Criteria in a Table

A range table stores selection conditions, like a WHERE clause kept in a variable. Each row has four components:

| Component | Values |
|---|---|
| `SIGN` | `I` include, `E` exclude |
| `OPTION` | `EQ`, `NE`, `BT` (between), `NB`, `GT`, `GE`, `LT`, `LE`, `CP` (pattern), `NP` |
| `LOW` | The value, or the start of a BT interval |
| `HIGH` | The end of a BT interval |

```abap
  DATA lr_emp_id TYPE RANGE OF zemployees-employee_id.

  lr_emp_id = VALUE #( ( sign = 'I' option = 'EQ' low = '0000000001' )
                       ( sign = 'I' option = 'EQ' low = '0000000003' ) ).

  SELECT employee_id, name
    FROM zemployees
    WHERE employee_id IN @lr_emp_id
    INTO TABLE @DATA(lt_selected).
```

With the course data (Lesson 16), `lt_selected` holds Alice and Charlie.

### Common Range Patterns

```abap
  " An interval
  lr_emp_id = VALUE #( ( sign = 'I' option = 'BT' low = '0000000001' high = '0000000004' ) ).

  " Everything in an interval except one value
  lr_emp_id = VALUE #(
    ( sign = 'I' option = 'BT' low = '0000000001' high = '0000000005' )
    ( sign = 'E' option = 'EQ' low = '0000000002' ) ).           " not Bob

  " Pattern: * = any string, + = one character
  DATA lr_name TYPE RANGE OF zemployees-name.
  lr_name = VALUE #( ( sign = 'I' option = 'CP' low = '*Smith*' ) ).
```

### Why Ranges Matter

- `SELECT-OPTIONS` on a selection screen creates a range table for you (Lesson 18).
- Many function modules and BAPIs take ranges as parameters.
- You can build conditions in code and pass them to a single SELECT:

```abap
  TYPES ty_department TYPE zemployees-department.

  DATA: lr_department     TYPE RANGE OF ty_department,
        lv_include_sales  TYPE abap_bool VALUE abap_true,
        lv_include_mktg   TYPE abap_bool VALUE abap_false.

  IF lv_include_sales = abap_true.
    APPEND VALUE #( sign = 'I' option = 'EQ' low = 'Sales' ) TO lr_department.
  ENDIF.
  IF lv_include_mktg = abap_true.
    APPEND VALUE #( sign = 'I' option = 'EQ' low = 'Marketing' ) TO lr_department.
  ENDIF.

  IF lr_department IS NOT INITIAL.
    SELECT name, department
      FROM zemployees
      WHERE department IN @lr_department
      INTO TABLE @DATA(lt_by_department).
  ENDIF.
```

**An empty range matches everything.** For selection tables SAP puts it plainly: "If the selection table is empty, all lines are respected" ([SAP ABAP cheat sheet: Selection Screens and Classic Lists](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/20_Selection_Screens_Lists.md)). On a selection screen that's the desired behavior (no input = no filter). In code that builds conditions, it's usually a bug, hence the `IS NOT INITIAL` check above.

## INCLUDE TYPE: Reusing Structures

```abap
  TYPES: BEGIN OF ty_audit_fields,
           created_by   TYPE syuname,
           created_date TYPE datum,
           changed_by   TYPE syuname,
           changed_date TYPE datum,
         END OF ty_audit_fields.

  TYPES BEGIN OF ty_order_extended.
          INCLUDE TYPE ty_order.          " all components of ty_order
          INCLUDE TYPE ty_audit_fields.   " plus the audit fields
  TYPES END OF ty_order_extended.
```

`INCLUDE TYPE` copies all components of another structure into this one, at the same level. If two included structures have a component with the same name, add `AS name` or `RENAMING WITH SUFFIX` to avoid the clash (both shown in SAP's [structures cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/02_Structures.md)).

## Common Mistakes

- **Leaving SIGN or OPTION empty.** A range row needs both. Write them in every row: `( sign = 'I' option = 'EQ' low = ... )`.
- **Running a SELECT with an empty range you built in code.** It reads everything. Check `IS NOT INITIAL` first.
- **Confusing TYPES and DATA.** `TYPES` allocates nothing. You can't APPEND to or WRITE a type.
- **Relying on the standard key.** `TYPE TABLE OF struct` without a key uses all character-like and byte-like fields as key. State the key you want, or `WITH EMPTY KEY`.

## Key Takeaways

- `TYPES` defines reusable structures and table types. Type fields from the DDIC where you can.
- Method parameters need named table types with a deliberate key.
- Nested structures chain with dashes. Deep structures contain tables.
- Range tables (`SIGN`, `OPTION`, `LOW`, `HIGH`) feed `WHERE ... IN` and are what SELECT-OPTIONS creates.
- An empty range means "no restriction".

## Practice

**1. Build a range that selects every employee hired in 2020 or later, except those in Marketing, and read their names from ZEMPLOYEES.**

<details><summary>Show answer</summary>

```abap
  DATA: lr_hire_date TYPE RANGE OF zemployees-hire_date,
        lr_dept      TYPE RANGE OF zemployees-department.

  lr_hire_date = VALUE #( ( sign = 'I' option = 'GE' low = '20200101' ) ).
  lr_dept      = VALUE #( ( sign = 'E' option = 'EQ' low = 'Marketing' ) ).

  SELECT name
    FROM zemployees
    WHERE hire_date  IN @lr_hire_date
      AND department IN @lr_dept
    INTO TABLE @DATA(lt_recent).
```

With the course data this returns Alice (2020), Charlie (2021) and Diana (2022). Eve was hired in 2020 but works in Marketing, and Bob was hired in 2019.

</details>

**2. Define a hashed table type of ZEMPLOYEES rows with a unique key on EMPLOYEE_ID, fill it from the database, and look up employee 4.**

<details><summary>Show answer</summary>

```abap
  TYPES tt_emp_hashed TYPE HASHED TABLE OF zemployees WITH UNIQUE KEY employee_id.
  DATA lt_emp_hashed TYPE tt_emp_hashed.

  SELECT * FROM zemployees INTO TABLE @lt_emp_hashed.

  READ TABLE lt_emp_hashed INTO DATA(ls_diana)
       WITH TABLE KEY employee_id = '0000000004'.
  IF sy-subrc = 0.
    WRITE: / ls_diana-name.
  ENDIF.
```

`WITH TABLE KEY` uses the hashed key, so the lookup time doesn't grow with the table size.

</details>

**3. Define `ty_employee_with_audit` that contains all fields of ZEMPLOYEES plus the audit fields from `ty_audit_fields`.**

<details><summary>Show answer</summary>

```abap
  TYPES BEGIN OF ty_employee_with_audit.
          INCLUDE TYPE zemployees.
          INCLUDE TYPE ty_audit_fields.
  TYPES END OF ty_employee_with_audit.
```

A DDIC table can be included like any flat structure type.

</details>

## Next Lesson

Module 3 is complete. You can define tables, query data, modify records and organize complex types. In **Module 4: Reports & User Interfaces**, we start with **Lesson 18: Selection Screens**, the input screens of ABAP reports.
