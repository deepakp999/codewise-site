---
title: "RAP Query — Read-Only Access Patterns"
description: "Build a read-only RAP custom entity with a query provider class: honour the data and count request flags, filtering, sorting and paging, and know when a plain CDS view is the better choice."
order: 18
module: "rap-fundamentals"
module_title: "RAP Fundamentals"
tags: ["rap query", "custom entity", "if_rap_query_provider", "read only", "abap rap"]
prev_slug: "rap-unmanaged-bo"
next_slug: "rap-validations-determinations"
---

# RAP Query — Read-Only Access Patterns

## What You'll Learn
- What a CDS **custom entity** is (and how it differs from an abstract entity)
- How to write a query provider class with `if_rap_query_provider`
- How to honour the request: data vs count flags, filter, sort and paging
- When a normal CDS view is the better answer

## Two Ways to Serve Read-Only Data

Most read-only data in RAP needs no ABAP at all. A CDS view entity with joins, associations and `GROUP BY` (Lessons 6 to 9) can be exposed in a service definition and read through OData, and the framework pushes filtering, sorting and paging down to the database for you.

You need a **custom entity** only when the data can't come from a `SELECT` on local tables. Typical cases:

- the data lives in another system and you call it over HTTP or RFC (SAP's [RAP620 workshop](https://github.com/SAP-samples/abap-platform-rap620/blob/main/exercises/ex3/README.md) builds a product value help this way, reading a remote OData service)
- the result is computed in ABAP, for example by a released API that has no CDS equivalent

A custom entity defines only the *shape* of the result. Your ABAP class fills it on every request.

### Custom entity vs abstract entity

They look alike but do different jobs. A **custom entity** (`define custom entity`) is a data source: it can be exposed in a service and queried, and its data comes from the class named in `@ObjectModel.query.implementedBy`. An **abstract entity** (`define abstract entity`) has no data at all; it only describes a structure, for example an action parameter (Lesson 20). You can't query an abstract entity.

## The TechMart Example

TechMart's sales team wants revenue per product category. Honestly, a CDS view with `GROUP BY` would do this job. We use it here because it lets you see the whole query API on data you already have. Later, the same class pattern can wrap a remote call.

```sql
@EndUserText.label: 'TechMart revenue by category'
@ObjectModel.query.implementedBy: 'ABAP:ZCL_TM_CATEGORY_REVENUE'
define custom entity ZCE_TM_CategoryRevenue
{
  key Category     : abap.char(20);
  key Currency     : abap.cuky;
      OrderCount   : abap.int4;
      @Semantics.amount.currencyCode: 'Currency'
      TotalRevenue : abap.curr(17,2);
}
```

Currency is part of the key on purpose. Adding up USD and EUR items into one number would be wrong, so the result has one row per category **and** currency. The `@Semantics.amount.currencyCode` annotation links the amount to its currency, as for any amount field.

## The Query Provider Class

The class implements one method, `if_rap_query_provider~select`. It receives `io_request` (what the client asked for) and `io_response` (where you put the answer). The structure below follows SAP's openSAP sample class ([week 5, unit 4](https://github.com/SAP-samples/abap-platform-rap-opensap/blob/main/week5/unit4.md)).

```abap
CLASS zcl_tm_category_revenue DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_rap_query_provider.
    TYPES tt_result TYPE STANDARD TABLE OF zce_tm_categoryrevenue WITH EMPTY KEY.
ENDCLASS.

CLASS zcl_tm_category_revenue IMPLEMENTATION.
  METHOD if_rap_query_provider~select.
    DATA result   TYPE tt_result.
    DATA page     TYPE tt_result.
    DATA category TYPE RANGE OF ztm_product-category.

    " 1. Filter: only Category can be filtered in this example
    TRY.
        DATA(filters) = io_request->get_filter( )->get_as_ranges( ).
      CATCH cx_rap_query_filter_no_range.
        " The $filter can't be expressed as ranges: return nothing rather than wrong data
        IF io_request->is_total_numb_of_rec_requested( ).
          io_response->set_total_number_of_records( 0 ).
        ENDIF.
        IF io_request->is_data_requested( ).
          io_response->set_data( page ).
        ENDIF.
        RETURN.
    ENDTRY.
    LOOP AT filters INTO DATA(filter) WHERE name = 'CATEGORY'.
      category = CORRESPONDING #( filter-range ).
    ENDLOOP.

    " 2. Read and aggregate
    SELECT prod~category                     AS category,
           item~currency                     AS currency,
           COUNT( DISTINCT item~order_uuid ) AS ordercount,
           SUM( item~quantity * item~price ) AS totalrevenue
      FROM ztm_soitem AS item
      INNER JOIN ztm_product AS prod ON prod~product_id = item~product_id
      WHERE prod~category IN @category
      GROUP BY prod~category, item~currency
      INTO CORRESPONDING FIELDS OF TABLE @result.

    " 3. Count: the total BEFORE paging ("1-20 of 342" needs 342)
    IF io_request->is_total_numb_of_rec_requested( ).
      io_response->set_total_number_of_records( lines( result ) ).
    ENDIF.

    " 4. Data: sort, then cut out the requested page
    IF io_request->is_data_requested( ).
      DATA(sort_order) = VALUE abap_sortorder_tab(
        FOR s IN io_request->get_sort_elements( )
        ( name = s-element_name  descending = s-descending ) ).
      SORT result BY (sort_order).

      DATA(offset)    = io_request->get_paging( )->get_offset( ).
      DATA(page_size) = io_request->get_paging( )->get_page_size( ).
      DATA(from_row)  = offset + 1.
      IF page_size > 0.
        DATA(to_row) = offset + page_size.
        LOOP AT result INTO DATA(row) FROM from_row TO to_row.
          APPEND row TO page.
        ENDLOOP.
      ELSE.
        " no $top: everything after $skip
        LOOP AT result INTO row FROM from_row.
          APPEND row TO page.
        ENDLOOP.
      ENDIF.

      io_response->set_data( page ).
    ENDIF.
  ENDMETHOD.
ENDCLASS.
```

Walk through the four steps.

**1. Filter.** `get_filter( )->get_as_ranges( )` turns the OData `$filter` into a table of name and range pairs, with element names in upper case. Not every filter can be turned into ranges (an `or` across two fields, for example); then the method raises an exception. Here we answer with no rows instead of silently returning unfiltered data.

**2. Read.** The range goes straight into the `WHERE` clause, so the database does the filtering. An empty range means "no restriction", which is what you want when no filter was sent.

**3. Count.** OData asks for the count separately (`$count=true`, or `/$count` alone). `is_total_numb_of_rec_requested( )` tells you whether it was asked for. The count must be the number of matching rows **before** paging. Setting it after paging would always report one page as the total.

**4. Data.** `is_data_requested( )` is false for a pure count request, so skip the work. Sort first, then page; paging an unsorted list gives random pages. `abap_sortorder_tab` lets `SORT` take its sort fields from a table at runtime, and ABAP matches the upper-case element names to the components. `get_offset( )` is `$skip` and `get_page_size( )` is `$top`. If no `$top` was sent the page size isn't positive, so the code returns all remaining rows.

SAP's sample says both rules plainly: if data is requested you must call `set_data( )`, and if the count is requested you must call `set_total_number_of_records( )`.

> **Note on scale.** This example aggregates in the database and then sorts and pages a small result in ABAP. That's fine for a few dozen categories. For large results, push sorting and paging into the `SELECT` (`ORDER BY` with `UP TO n ROWS OFFSET m`) so that you never load rows you don't return.

## Exposing the Query

Service definition and binding work as in Lesson 15:

```
@EndUserText.label: 'TechMart analytics'
define service ZUI_TM_ANALYTICS {
  expose ZCE_TM_CategoryRevenue as CategoryRevenue;
}
```

Bind it as OData V4 - UI and use the preview. To see columns in the list report, add `@UI.lineItem` annotations to the custom entity's elements (or a metadata extension, if you add `@Metadata.allowExtensions: true`).

With the five demo items from Lesson 9 (all USD) and the categories from Lesson 6 (WIDGET-A and WIDGET-B are ELECTRONICS, GADGET-X is GADGETS), a request without filters would return:

Output (illustrative; not executed)

| Category | Currency | OrderCount | TotalRevenue |
|---|---|---|---|
| ELECTRONICS | USD | 3 | 1499.54 |
| GADGETS | USD | 2 | 12199.39 |

ELECTRONICS is 5 × 49.99 (order 1001) + 40 × 29.99 (1003) + 1 × 49.99 (1004); GADGETS is 1 × 199.99 (1001) + 60 × 199.99 (1002).

## Common Mistakes

- **Using a custom entity for what CDS can do.** You lose database push-down and write code you have to test. Reach for it only when the data isn't in local tables.
- **Ignoring the request flags.** Returning data for a `$count` request, or no count when one was asked for, breaks Fiori's list display.
- **Counting after paging.** The total must describe the whole result, not the page.
- **Paging before sorting.** Each page then contains random rows.
- **Calling `get_as_ranges( )` without a `TRY`.** A filter that can't become ranges then ends in a short dump.

## Practice

1. A user filters on `Currency eq 'EUR'`. The class ignores that filter. Extend step 1 so that `Currency` is honoured too.

<details><summary>Show answer</summary>

Add a second range and use it in the `WHERE` clause:

```abap
DATA currency TYPE RANGE OF ztm_soitem-currency.

LOOP AT filters INTO DATA(filter).
  CASE filter-name.
    WHEN 'CATEGORY'.
      category = CORRESPONDING #( filter-range ).
    WHEN 'CURRENCY'.
      currency = CORRESPONDING #( filter-range ).
  ENDCASE.
ENDLOOP.

" in the SELECT:
      WHERE prod~category IN @category
        AND item~currency IN @currency
```

</details>

2. A Fiori list asks for `$skip=1&$top=1&$count=true` on the two rows shown above, sorted by `TotalRevenue` descending. What do `set_total_number_of_records` and `set_data` receive?

<details><summary>Show answer</summary>

The count is 2, because it's taken before paging. Sorted descending, the rows are GADGETS (12199.39) then ELECTRONICS (1499.54). With an offset of 1 and a page size of 1, `from_row` is 2 and `to_row` is 2, so `set_data` receives one row: ELECTRONICS, USD, 3, 1499.54.

</details>

3. Rewrite steps 2 and 4 so that the database does the sorting and paging. Assume only `Category` can be sorted on.

<details><summary>Show answer</summary>

```abap
DATA(sort_elements) = io_request->get_sort_elements( ).
DATA(descending) = xsdbool( line_exists( sort_elements[ element_name = 'CATEGORY' descending = abap_true ] ) ).
DATA(offset)     = io_request->get_paging( )->get_offset( ).
DATA(page_size)  = io_request->get_paging( )->get_page_size( ).
DATA(max_rows)   = COND i( WHEN page_size > 0 THEN page_size ELSE 0 ).  " 0 = no limit

IF descending = abap_true.
  SELECT prod~category AS category, item~currency AS currency,
         COUNT( DISTINCT item~order_uuid ) AS ordercount,
         SUM( item~quantity * item~price ) AS totalrevenue
    FROM ztm_soitem AS item
    INNER JOIN ztm_product AS prod ON prod~product_id = item~product_id
    WHERE prod~category IN @category
    GROUP BY prod~category, item~currency
    ORDER BY prod~category DESCENDING, item~currency
    INTO CORRESPONDING FIELDS OF TABLE @page
    UP TO @max_rows ROWS OFFSET @offset.
ELSE.
  " same SELECT with ORDER BY prod~category ASCENDING, item~currency
ENDIF.
```

`OFFSET` needs an `ORDER BY`. The total count now needs its own query, for example a `SELECT COUNT( * )` over a subquery or a second aggregate, because the paged result no longer contains every row.

</details>

## Key Takeaways

- A custom entity defines a result shape; the class in `@ObjectModel.query.implementedBy` supplies the data. An abstract entity has no data and can't be queried.
- In `select`, check `is_data_requested( )` and `is_total_numb_of_rec_requested( )`, and answer each one.
- Filter with ranges, count before paging, sort before paging.
- If a CDS view can produce the data, use the CDS view.

## Next Lesson

Module 3 is complete: you can build managed, unmanaged and query-based RAP services. In Lesson 19 we start **Module 4: RAP Advanced Features** with **validations and determinations**, the business rules that reject bad data and fill in values.
