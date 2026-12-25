---
title: "Modern ABAP Syntax — Inline Declarations, Expressions, and Constructor Operators"
description: "Learn modern ABAP syntax with side-by-side comparisons to Classic ABAP. Covers inline declarations, string templates, constructor operators, and table expressions, all in one runnable ABAP Cloud class."
order: 4
module: "modern-abap-landscape"
module_title: "The Modern ABAP Landscape"
tags: ["modern abap syntax", "inline declaration", "string templates", "constructor operators", "abap expressions"]
prev_slug: "setting-up-adt"
next_slug: "abap-oop-for-rap"
---

# Modern ABAP Syntax — Inline Declarations and Expressions

## What You'll Learn
- Inline declarations with `DATA()` and `FINAL()`
- String templates with `| |` and their formatting options
- Constructor operators: `VALUE`, `CONV`, `COND`, `SWITCH`, `REDUCE`, `FILTER`, `CORRESPONDING`
- Table expressions: `itab[ ... ]`, `line_exists( )`, `OPTIONAL`
- Why this matters for CDS and RAP code

## Why Syntax Matters

"It's just syntax — the logic is the same." True, but modern syntax makes code shorter and easier to read, and RAP code is written almost entirely in it. You'll read it in every behavior implementation from Lesson 14 on.

Every snippet in this lesson lives in **one console class**, `ZCL_TM_SYNTAX_DEMO` (with your two-character code on the trial — see Lesson 3). The complete class is at the end of the lesson; you can paste it, activate it and press F9. We don't touch the database yet: the data comes from local types, so the class works before you've created any tables.

## The Demo Types

The class defines three local types in its public section (you'll see them in full in the complete class):

- `ty_product` with `product_id`, `name`, `category` and `price`, plus the table types `tt_products` (standard) and `tt_products_by_category` (sorted by `category`)
- `ty_order` with `order_id`, `customer_id`, `order_date`, `status` and `amount`
- `ty_product_line`, a smaller structure with `product_id`, `label` and `price`

The products are the same three TechMart products you'll store in a database table in Lesson 6.

## Inline Declarations

Classic ABAP declares everything up front:

```abap
" CLASSIC
DATA: lt_products TYPE tt_products,
      ls_product  TYPE ty_product,
      lv_name     TYPE c LENGTH 40.

READ TABLE lt_products INTO ls_product INDEX 1.
lv_name = ls_product-name.
```

Modern ABAP declares a variable where it gets its first value:

```abap
" MODERN
DATA(lt_products) = VALUE tt_products(
  ( product_id = 'WIDGET-A' name = 'Widget Pro'  category = 'ELECTRONICS' price = '49.99' )
  ( product_id = 'WIDGET-B' name = 'Widget Lite' category = 'ELECTRONICS' price = '29.99' )
  ( product_id = 'GADGET-X' name = 'Gadget Max'  category = 'GADGETS'     price = '199.99' ) ).

DATA(ls_product) = lt_products[ 1 ].
FINAL(lv_name)   = ls_product-name.
FINAL(lv_count)  = lines( lt_products ).
" lv_count = 99.   " would be a syntax error: a FINAL variable can't be changed
```

`FINAL()` declares an **immutable** variable: after the declaration, no other statement may change it. Prefer it when a value shouldn't change; it tells the reader so.

**Version note:** `FINAL` arrived with [ABAP release 7.57](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/33_ABAP_Release_News.md) (the ABAP platform of S/4HANA 2022). The BTP ABAP environment and current S/4HANA Cloud have it; an older on-premise system will reject it, so use `DATA()` there.

## String Templates

Classic string building needed `CONCATENATE`, which only accepts character-like operands:

```abap
" CLASSIC
DATA lv_msg TYPE string.
CONCATENATE 'Product' ls_product-name 'is in category' ls_product-category
  INTO lv_msg SEPARATED BY space.
```

A string template embeds any expression between `{ }`, numbers included:

```abap
" MODERN
DATA(lv_msg) = |Product { ls_product-name } costs { ls_product-price } USD|.
```

Formatting options go inside the braces. These are taken from SAP's [string processing cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/07_String_Processing.md):

```abap
DATA(lv_order_id) = `42`.
DATA(lv_padded)   = |{ lv_order_id WIDTH = 10 ALIGN = RIGHT PAD = `0` }|.  " 0000000042
DATA(lv_alpha)    = |{ lv_order_id ALPHA = IN WIDTH = 10 }|.               " 0000000042
DATA(lv_today)    = |{ cl_abap_context_info=>get_system_date( ) DATE = ISO }|. " e.g. 2026-12-23
```

Leading zeros need `ALIGN = RIGHT`: padding fills the space *not* used by the value, so `ALIGN = LEFT PAD = '0'` would give `4200000000`. For SAP-style IDs, `ALPHA = IN` is the usual choice.

## Constructor Operators

These are the biggest productivity boost in modern ABAP.

### VALUE — Build Structures and Tables Inline

```abap
" CLASSIC
DATA lt_statuses_old TYPE string_table.
APPEND `New` TO lt_statuses_old.
APPEND `In Process` TO lt_statuses_old.

" MODERN
DATA(lt_statuses) = VALUE string_table( ( `New` ) ( `In Process` ) ( `Completed` ) ).

DATA(ls_order) = VALUE ty_order(
  order_id    = '0000001001'
  customer_id = 'C001'
  order_date  = '20261201'
  status      = 'N'
  amount      = '1299.90' ).
```

You already saw `VALUE tt_products( ( ... ) ( ... ) )` building a whole table above.

### COND and SWITCH — Conditional Values

```abap
" CLASSIC
DATA lv_tier TYPE string.
IF ls_order-amount > 1000.
  lv_tier = `Premium`.
ELSEIF ls_order-amount > 100.
  lv_tier = `Standard`.
ELSE.
  lv_tier = `Basic`.
ENDIF.

" MODERN — COND for any conditions
DATA(lv_category) = COND string(
  WHEN ls_order-amount > 1000 THEN `Premium`
  WHEN ls_order-amount > 100  THEN `Standard`
  ELSE `Basic` ).

" SWITCH — compare one value against fixed cases
DATA(lv_status_text) = SWITCH string( ls_order-status
  WHEN 'N' THEN `New`
  WHEN 'P' THEN `In Process`
  WHEN 'C' THEN `Completed`
  WHEN 'X' THEN `Cancelled`
  ELSE `Unknown` ).
```

The status codes N/P/C/X are the ones TechMart's sales orders use throughout the course.

### FOR — Loops Inside Expressions

```abap
" CLASSIC
DATA lt_names_old TYPE string_table.
LOOP AT lt_products INTO DATA(ls_prod).
  APPEND ls_prod-name TO lt_names_old.
ENDLOOP.

" MODERN
DATA(lt_names) = VALUE string_table( FOR ls_p1 IN lt_products ( ls_p1-name ) ).

" With a WHERE condition
DATA(lt_expensive) = VALUE tt_products(
  FOR ls_p2 IN lt_products WHERE ( price > 100 ) ( ls_p2 ) ).
```

### REDUCE — Aggregate to One Value

```abap
" CLASSIC
DATA lv_total_old TYPE p LENGTH 8 DECIMALS 2.
LOOP AT lt_products INTO DATA(ls_sum_old).
  lv_total_old = lv_total_old + ls_sum_old-price.
ENDLOOP.

" MODERN
DATA(lv_total) = REDUCE decfloat34(
  INIT total = CONV decfloat34( 0 )
  FOR ls_p3 IN lt_products
  NEXT total = total + ls_p3-price ).
```

### FILTER — Rows Matching a Table Key

`FILTER` needs a sorted or hashed key on the fields in its `WHERE` condition, so copy the data into the sorted table type first:

```abap
DATA lt_by_category TYPE tt_products_by_category.
lt_by_category = lt_products.

DATA(lt_electronics) = FILTER #( lt_by_category WHERE category = 'ELECTRONICS' ).
```

### CORRESPONDING — Map Between Structures

```abap
" CLASSIC: MOVE-CORRESPONDING ls_product TO ls_line.

" MODERN: same-name components are copied; MAPPING renames the others
DATA(ls_line) = CORRESPONDING ty_product_line( ls_product MAPPING label = name ).
```

## Table Expressions

```abap
" Read by key; raises CX_SY_ITAB_LINE_NOT_FOUND if there is no match
DATA(lv_price) = lt_products[ product_id = 'WIDGET-B' ]-price.

" Check first
IF line_exists( lt_products[ product_id = 'WIDGET-Z' ] ).
  out->write( `WIDGET-Z exists` ).
ELSE.
  out->write( `WIDGET-Z not found` ).
ENDIF.

" Or get an initial structure back instead of an exception
DATA(ls_maybe) = VALUE #( lt_products[ product_id = 'NOPE' ] OPTIONAL ).
```

## Putting It Together

The classic way to report on TechMart's electronics:

```abap
" CLASSIC (classic ABAP only: DESCRIBE TABLE and WRITE ... TO are not allowed in ABAP Cloud)
DATA: lt_elec_old  TYPE tt_products,
      ls_row       TYPE ty_product,
      lv_cnt       TYPE i,
      lv_sum       TYPE p LENGTH 8 DECIMALS 2,
      lv_cnt_text  TYPE c LENGTH 10,
      lv_sum_text  TYPE c LENGTH 20,
      lv_report    TYPE string.

LOOP AT lt_products INTO ls_row WHERE category = 'ELECTRONICS'.
  APPEND ls_row TO lt_elec_old.
ENDLOOP.
DESCRIBE TABLE lt_elec_old LINES lv_cnt.
LOOP AT lt_elec_old INTO ls_row.
  lv_sum = lv_sum + ls_row-price.
ENDLOOP.
WRITE lv_cnt TO lv_cnt_text LEFT-JUSTIFIED.
WRITE lv_sum TO lv_sum_text LEFT-JUSTIFIED.
CONCATENATE 'Found' lv_cnt_text 'electronics products, total value:' lv_sum_text
  INTO lv_report SEPARATED BY space.
```

The modern way, which is also valid ABAP Cloud:

```abap
" MODERN
DATA(lv_elec_total) = REDUCE decfloat34(
  INIT t = CONV decfloat34( 0 )
  FOR ls_e IN lt_electronics
  NEXT t = t + ls_e-price ).

out->write( |Found { lines( lt_electronics ) } electronics products, total value: { lv_elec_total }| ).
```

Same logic, far less code, no helper variables. The [ABAP for Cloud Development cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/19_ABAP_for_Cloud_Development.md) lists `DESCRIBE TABLE` as invalid in ABAP Cloud; `lines( )` replaces it.

## The Complete Class

```abap
CLASS zcl_tm_syntax_demo DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.

    TYPES: BEGIN OF ty_product,
             product_id TYPE c LENGTH 10,
             name       TYPE c LENGTH 40,
             category   TYPE c LENGTH 20,
             price      TYPE p LENGTH 8 DECIMALS 2,
           END OF ty_product,
           tt_products             TYPE STANDARD TABLE OF ty_product WITH EMPTY KEY,
           tt_products_by_category TYPE SORTED TABLE OF ty_product
                                   WITH NON-UNIQUE KEY category.

    TYPES: BEGIN OF ty_order,
             order_id    TYPE n LENGTH 10,
             customer_id TYPE c LENGTH 10,
             order_date  TYPE d,
             status      TYPE c LENGTH 1,
             amount      TYPE p LENGTH 8 DECIMALS 2,
           END OF ty_order.

    TYPES: BEGIN OF ty_product_line,
             product_id TYPE c LENGTH 10,
             label      TYPE c LENGTH 40,
             price      TYPE p LENGTH 8 DECIMALS 2,
           END OF ty_product_line.
ENDCLASS.

CLASS zcl_tm_syntax_demo IMPLEMENTATION.
  METHOD if_oo_adt_classrun~main.
    DATA(lt_products) = VALUE tt_products(
      ( product_id = 'WIDGET-A' name = 'Widget Pro'  category = 'ELECTRONICS' price = '49.99' )
      ( product_id = 'WIDGET-B' name = 'Widget Lite' category = 'ELECTRONICS' price = '29.99' )
      ( product_id = 'GADGET-X' name = 'Gadget Max'  category = 'GADGETS'     price = '199.99' ) ).

    DATA(ls_product) = lt_products[ 1 ].
    FINAL(lv_count) = lines( lt_products ).
    out->write( |{ lv_count } products; the first is { ls_product-name }| ).
    out->write( |Product { ls_product-name } costs { ls_product-price } USD| ).

    DATA(lv_order_id) = `42`.
    out->write( |Padded: { lv_order_id WIDTH = 10 ALIGN = RIGHT PAD = `0` }| ).
    out->write( |Alpha:  { lv_order_id ALPHA = IN WIDTH = 10 }| ).

    DATA(ls_order) = VALUE ty_order( order_id = '0000001001' customer_id = 'C001'
                                     order_date = '20261201' status = 'N' amount = '1299.90' ).
    DATA(lv_category) = COND string(
      WHEN ls_order-amount > 1000 THEN `Premium`
      WHEN ls_order-amount > 100  THEN `Standard`
      ELSE `Basic` ).
    DATA(lv_status_text) = SWITCH string( ls_order-status
      WHEN 'N' THEN `New`
      WHEN 'P' THEN `In Process`
      WHEN 'C' THEN `Completed`
      WHEN 'X' THEN `Cancelled`
      ELSE `Unknown` ).
    out->write( |Order { CONV i( ls_order-order_id ) }: { lv_category }, { lv_status_text }| ).

    DATA(lt_names) = VALUE string_table( FOR ls_p1 IN lt_products ( ls_p1-name ) ).
    DATA(lt_expensive) = VALUE tt_products(
      FOR ls_p2 IN lt_products WHERE ( price > 100 ) ( ls_p2 ) ).
    out->write( |Names: { lines( lt_names ) }, over 100 USD: { lines( lt_expensive ) }| ).

    DATA(lv_total) = REDUCE decfloat34(
      INIT total = CONV decfloat34( 0 )
      FOR ls_p3 IN lt_products
      NEXT total = total + ls_p3-price ).
    out->write( |Catalog value: { lv_total }| ).

    DATA lt_by_category TYPE tt_products_by_category.
    lt_by_category = lt_products.
    DATA(lt_electronics) = FILTER #( lt_by_category WHERE category = 'ELECTRONICS' ).
    DATA(lv_elec_total) = REDUCE decfloat34(
      INIT t = CONV decfloat34( 0 )
      FOR ls_e IN lt_electronics
      NEXT t = t + ls_e-price ).
    out->write( |Found { lines( lt_electronics ) } electronics products, total value: { lv_elec_total }| ).

    DATA(ls_line) = CORRESPONDING ty_product_line( ls_product MAPPING label = name ).
    out->write( |{ ls_line-product_id }: { ls_line-label }| ).

    DATA(lv_price) = lt_products[ product_id = 'WIDGET-B' ]-price.
    out->write( |WIDGET-B costs { lv_price }| ).
    IF line_exists( lt_products[ product_id = 'WIDGET-Z' ] ).
      out->write( `WIDGET-Z exists` ).
    ELSE.
      out->write( `WIDGET-Z not found` ).
    ENDIF.
    DATA(ls_maybe) = VALUE #( lt_products[ product_id = 'NOPE' ] OPTIONAL ).
    out->write( |NOPE gives an empty ID: '{ ls_maybe-product_id }'| ).
  ENDMETHOD.
ENDCLASS.
```

### Output (illustrative; not executed)

Worked out by hand from the code above:

```text
3 products; the first is Widget Pro
Product Widget Pro costs 49.99 USD
Padded: 0000000042
Alpha:  0000000042
Order 1001: Premium, New
Names: 3, over 100 USD: 1
Catalog value: 279.97
Found 2 electronics products, total value: 79.98
WIDGET-A: Widget Pro
WIDGET-B costs 29.99
WIDGET-Z not found
NOPE gives an empty ID: ''
```

## Common Mistakes

- **Forgetting the `@` escape in ABAP SQL** — host variables need `@`: `INTO TABLE @DATA(lt)`. [SAP's ABAP course](https://learning.sap.com/courses/basic-abap-programming/implementing-basic-select-statements_a6d4effa-f6b0-4ef8-96c8-b79baa2da157) calls it mandatory for every variable and constant in an ABAP SQL statement.
- **Unguarded table expressions** — `lt_products[ 1 ]` raises `CX_SY_ITAB_LINE_NOT_FOUND` on an empty table. Use `line_exists( )` or `VALUE #( ... OPTIONAL )`.
- **`FILTER` on a standard table** — it needs a sorted or hashed key on the `WHERE` fields.
- **`FINAL` on an old system** — it needs ABAP 7.57 or later.

## Practice

Add each answer to the `main` method of `ZCL_TM_SYNTAX_DEMO`, after `lt_products` is filled.

**1. Build a `string_table` with one line per product, like `Widget Pro: Budget`. Use `Budget` below 50, `Mid` below 150, otherwise `Premium`.**

<details><summary>Show answer</summary>

```abap
DATA(lt_price_bands) = VALUE string_table(
  FOR ls_band IN lt_products
  ( |{ ls_band-name }: { COND string( WHEN ls_band-price < 50  THEN `Budget`
                                      WHEN ls_band-price < 150 THEN `Mid`
                                      ELSE `Premium` ) }| ) ).
out->write( lt_price_bands ).
```

Illustrative output (not executed): `Widget Pro: Budget`, `Widget Lite: Budget`, `Gadget Max: Premium`.

</details>

**2. Use `REDUCE` to find the highest price in `lt_products`.**

<details><summary>Show answer</summary>

```abap
DATA(lv_max_price) = REDUCE decfloat34(
  INIT highest = CONV decfloat34( 0 )
  FOR ls_max IN lt_products
  NEXT highest = COND #( WHEN ls_max-price > highest THEN ls_max-price ELSE highest ) ).
out->write( |Highest price: { lv_max_price }| ).
```

`COND #` takes its type from `highest`. For these products the result is 199.99.

</details>

**3. Print the price of `GADGET-X`, or `GADGET-X not in catalog` if it's missing — without risking an exception.**

<details><summary>Show answer</summary>

```abap
IF line_exists( lt_products[ product_id = 'GADGET-X' ] ).
  out->write( |GADGET-X costs { lt_products[ product_id = 'GADGET-X' ]-price }| ).
ELSE.
  out->write( `GADGET-X not in catalog` ).
ENDIF.
```

</details>

## Key Takeaways

- Declare inline with `DATA()`; use `FINAL()` (ABAP 7.57+) for values that shouldn't change.
- String templates replace `CONCATENATE`; constructor operators and table expressions replace most helper loops and `READ TABLE`.
- Some classic statements, such as `DESCRIBE TABLE` and `MOVE`, aren't just old-fashioned — they're invalid in ABAP Cloud.

## Next Lesson

In Lesson 5, we'll do a focused **OOP refresher** — interfaces, abstract classes, and the patterns that connect directly to RAP behavior implementations.
