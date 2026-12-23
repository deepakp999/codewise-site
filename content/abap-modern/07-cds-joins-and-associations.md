---
title: "Joins and Associations in CDS Views"
description: "Learn the difference between CDS joins and associations, define relationships between TechMart's customers and sales orders, and understand cardinality and path expressions."
order: 7
module: "cds-views"
module_title: "CDS Views"
tags: ["cds associations", "cds joins", "abap", "cardinality", "data modeling"]
prev_slug: "what-are-cds-views"
next_slug: "cds-annotations"
---

# Joins and Associations in CDS Views

## What You'll Learn
- How joins work in CDS (same idea as SQL, cleaner syntax)
- What associations are and how they differ from joins
- Cardinality: `[0..1]`, `[1..1]`, `[0..*]`, `[1..*]`, and the newer `of many to one` form
- Path expressions — navigating associations in CDS and in ABAP SQL
- When to use a join and when to use an association

## TechMart's Customers and Orders

Lesson 6 gave us products. Now TechMart needs customers and sales orders. Create two more database tables (as in Lesson 6, with your two-character code on the trial):

```abap
@EndUserText.label : 'TechMart Customer'
@AbapCatalog.enhancement.category : #NOT_EXTENSIBLE
@AbapCatalog.tableCategory : #TRANSPARENT
@AbapCatalog.deliveryClass : #A
@AbapCatalog.dataMaintenance : #RESTRICTED
define table ztm_customer {
  key client      : abap.clnt not null;
  key customer_id : abap.char(10) not null;
  name            : abap.char(80);
  city            : abap.char(40);
  country         : land1;
}
```

```abap
@EndUserText.label : 'TechMart Sales Order'
@AbapCatalog.enhancement.category : #NOT_EXTENSIBLE
@AbapCatalog.tableCategory : #TRANSPARENT
@AbapCatalog.deliveryClass : #A
@AbapCatalog.dataMaintenance : #RESTRICTED
define table ztm_salesorder {
  key client     : abap.clnt not null;
  key order_uuid : sysuuid_x16 not null;
  order_id       : abap.numc(10);
  customer_id    : abap.char(10);
  order_date     : abap.dats;
  status         : abap.char(1);
  @Semantics.amount.currencyCode : 'ztm_salesorder.currency'
  amount         : abap.curr(15,2);
  currency       : abap.cuky;
}
```

`land1` is a released data element for country keys. The order key is a 16-byte UUID because RAP will create orders later (Lesson 14 explains why); `order_id` is the readable number. These two tables are TechMart's for the rest of the course. Lesson 9 adds administrative columns to `ztm_salesorder` and a third table for order items; `ztm_customer` stays exactly as it is.

Fill both tables with a console class:

```abap
CLASS zcl_tm_fill_orders DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
ENDCLASS.

CLASS zcl_tm_fill_orders IMPLEMENTATION.
  METHOD if_oo_adt_classrun~main.
    DELETE FROM ztm_customer.
    INSERT ztm_customer FROM TABLE @( VALUE #(
      ( customer_id = 'C001' name = 'Northwind Retail' city = 'Chennai'   country = 'IN' )
      ( customer_id = 'C002' name = 'Bergmann Handel'  city = 'Stuttgart' country = 'DE' )
      ( customer_id = 'C003' name = 'Lakeside Stores'  city = 'Austin'    country = 'US' ) ) ).

    TRY.
        DELETE FROM ztm_salesorder.
        INSERT ztm_salesorder FROM TABLE @( VALUE #(
          ( order_uuid = cl_system_uuid=>create_uuid_x16_static( ) order_id = '0000001001'
            customer_id = 'C001' order_date = '20260115' status = 'N'
            amount = '449.94' currency = 'USD' )
          ( order_uuid = cl_system_uuid=>create_uuid_x16_static( ) order_id = '0000001002'
            customer_id = 'C002' order_date = '20260320' status = 'C'
            amount = '11999.40' currency = 'USD' )
          ( order_uuid = cl_system_uuid=>create_uuid_x16_static( ) order_id = '0000001003'
            customer_id = 'C003' order_date = '20260328' status = 'P'
            amount = '1199.60' currency = 'USD' )
          ( order_uuid = cl_system_uuid=>create_uuid_x16_static( ) order_id = '0000001004'
            customer_id = 'C999' order_date = '20260402' status = 'X'
            amount = '49.99' currency = 'USD' ) ) ).
        out->write( |{ sy-dbcnt } orders inserted| ).
      CATCH cx_uuid_error.
        out->write( `Could not create UUIDs` ).
    ENDTRY.
  ENDMETHOD.
ENDCLASS.
```

`cl_system_uuid` is a released class ([SAP cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/22_Released_ABAP_Classes.md)). Order 1004 deliberately points to a customer, `C999`, that doesn't exist — you'll see why that matters. (Lesson 9 replaces this data with the final demo set, in which order 1004 belongs to `C001`.)

Finally, a view entity for customers, so other views can point at it:

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Customer'
define view entity ZI_TM_Customer
  as select from ztm_customer
{
  key customer_id as CustomerId,
      name        as CustomerName,
      city        as City,
      country     as Country
}
```

## Joins in CDS — Familiar but Cleaner

CDS joins work like SQL joins:

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Order with Customer (join)'
define view entity ZI_TM_OrderWithCustomer
  as select from ztm_salesorder as so
    inner join   ztm_customer   as cust on so.customer_id = cust.customer_id
{
  key so.order_uuid  as OrderUUID,
      so.order_id    as OrderId,
      so.order_date  as OrderDate,
      so.status      as Status,
      cust.name      as CustomerName,
      cust.city      as CustomerCity,
      cust.country   as Country
}
```

With a join, every element is prefixed with its data source. Two things to notice:

1. **The join always runs**, even if a consumer only asks for `OrderId` and `Status`.
2. **Inner joins drop rows.** Order 1004 has no matching customer, so this view returns three orders, not four.

## Associations — Joins on Demand

An association defines a **relationship** without executing a join. The join only happens when someone actually uses the associated data:

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Sales Order'
define view entity ZI_TM_SalesOrder
  as select from ztm_salesorder
  association [0..1] to ZI_TM_Customer as _Customer
    on $projection.CustomerId = _Customer.CustomerId
{
  key order_uuid  as OrderUUID,
      order_id    as OrderId,
      customer_id as CustomerId,
      order_date  as OrderDate,
      status      as Status,
      @Semantics.amount.currencyCode: 'Currency'
      amount      as TotalAmount,
      currency    as Currency,

      _Customer   // expose the association
}
```

What's different from a join, following [SAP Learning's association lesson](https://learning.sap.com/courses/building-data-models-with-the-abap-dictionary-and-abap-core-data-services/defining-associations-between-cds-views_b325f87f-ff81-4bbe-a5c3-06d0c3ba5def):

- The target should be a **CDS entity** (`ZI_TM_Customer`), not a table.
- The name should start with `_` by convention.
- Listing `_Customer` in the element list **exposes** it, so consumers can follow it. An association that is neither exposed nor used produces a warning.
- The `on` condition here uses `$projection.CustomerId` — the view's own element. Writing the source field, `on ztm_salesorder.customer_id = _Customer.CustomerId`, is also valid; SAP recommends the `$projection` form because it guarantees the field is in the element list.

This is the `ZI_TM_SalesOrder` view you'll extend in Lesson 10 (into a root with a composition) and build a RAP business object on in Lesson 14. Its element names — `OrderUUID`, `CustomerId`, `Status`, `TotalAmount` — stay the same from here on.

### Path Expressions in ABAP SQL

```abap
" Only order data: no join to the customer table
SELECT FROM ZI_TM_SalesOrder
  FIELDS OrderId, Status
  ORDER BY OrderId
  INTO TABLE @DATA(lt_orders).

" Order + customer name: now the join runs
SELECT FROM ZI_TM_SalesOrder
  FIELDS OrderId, Status, \_Customer-CustomerName
  ORDER BY OrderId
  INTO TABLE @DATA(lt_orders_with_cust).
```

`\_Customer-CustomerName` is a **path expression**: backslash, association, dash, element. It's the same syntax SAP's [CDS cheat sheet class](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/src/zcl_demo_abap_cds_ve.clas.abap) uses. In an ABAP SQL `SELECT` list the path becomes a **left outer join**, so order 1004 stays in the result with an empty customer name.

#### Output (illustrative; not executed) — `lt_orders_with_cust`

| OrderId | Status | CustomerName |
|---|---|---|
| 0000001001 | N | Northwind Retail |
| 0000001002 | C | Bergmann Handel |
| 0000001003 | P | Lakeside Stores |
| 0000001004 | X | |

Inside CDS, you navigate with a dot instead: `_Customer.CustomerName as CustomerName`.

## Cardinality — How Many Related Rows?

Cardinality states how many target rows can belong to one source row. It goes in square brackets after `association`:

| Cardinality | Meaning | TechMart example |
|---|---|---|
| `[0..1]` | Zero or one | Order → customer (order 1004 has none) |
| `[1..1]` | Exactly one | Order item → product |
| `[0..*]` | Zero or many | Order → items (Lesson 10) |
| `[1..*]` | One or many | An order that must have at least one item |

If you leave it out, the default is `[0..1]`. The syntax check compares the `on` condition with the target's keys and warns if the cardinality doesn't fit.

What happens if you get it wrong? Not a runtime error. A **to-one** association that is really to-many produces [wrong results](https://community.sap.com/t5/application-development-and-automation-blog-posts/new-cardinality-syntax-for-performance-optimization-in-abap-cds-and-abap/ba-p/13554546) — for example, row counts that change depending on which fields you ask for — and the database may optimize joins based on a promise that isn't true.

### The Newer Syntax

Since SAP BTP ABAP environment 2302, you can state both sides in words. The square brackets describe only the target; the new form also says how many sources there are:

```sql
association of many to one ZI_TM_Customer as _Customer
  on $projection.CustomerId = _Customer.CustomerId
```

Many orders point to one customer. SAP recommends this form; the bracket form still works. Use it if your system supports it, and keep one style per project.

## When to Use Joins vs Associations

| Use a JOIN when... | Use an ASSOCIATION when... |
|---|---|
| You always need the joined data | The related data is only sometimes needed |
| You deliberately want an inner join's filtering | You want a reusable navigation path |
| You're building a flat result for aggregation | You're building a model others will consume (RAP, OData, analytics) |

**Rule of thumb:** use associations by default. Use a join when you always need the data, or when you want its filtering.

## Common Mistakes

- **Not exposing the association** — if `_Customer` isn't in the element list, consumers can't follow it.
- **Promising `[1..1]` when zero is possible** — order 1004 has no customer; the right cardinality is `[0..1]`.
- **Pointing associations at tables** — associate to CDS entities (`ZI_TM_Customer`), so you get their aliases, annotations and access control.
- **Forgetting that inner joins drop rows** — count your results when you switch between a join and an association.

## Practice

**1. Create `ZI_TM_OrderCustomerInfo` on top of `ZI_TM_SalesOrder` that shows `OrderId`, `Status`, the customer's name and the customer's city, using the association.**

<details><summary>Show answer</summary>

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Order Overview'
define view entity ZI_TM_OrderCustomerInfo
  as select from ZI_TM_SalesOrder
{
  key OrderUUID,
      OrderId,
      Status,
      _Customer.CustomerName as CustomerName,
      _Customer.City         as CustomerCity
}
```

Using fields of an exposed association in another view is what SAP's [association example](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/src/zdemo_abap_cds_ve_assoc.ddls.asddls) shows. The path becomes a left outer join, so all four orders appear.

</details>

**2. `ZI_TM_OrderWithCustomer` returns 3 rows, `ZI_TM_SalesOrder` returns 4. Explain the difference.**

<details><summary>Show answer</summary>

`ZI_TM_OrderWithCustomer` uses an inner join, which keeps only orders whose `customer_id` exists in `ztm_customer`. Order 1004 points to `C999`, which doesn't exist, so the join drops it. `ZI_TM_SalesOrder` reads only the order table; the association joins nothing unless you use it, and when you do, it's a left outer join.

</details>

**3. Write ABAP SQL that lists each order's number and the customer's country, ordered by order number.**

<details><summary>Show answer</summary>

```abap
SELECT FROM ZI_TM_SalesOrder
  FIELDS OrderId, \_Customer-Country
  ORDER BY OrderId
  INTO TABLE @DATA(lt_order_country).
```

Illustrative result (not executed): 1001 IN, 1002 DE, 1003 US, 1004 empty.

</details>

## Key Takeaways

- Joins always run and inner joins drop unmatched rows; associations join only when used, as left outer joins.
- Expose associations in the element list and navigate them with `\_Assoc-Field` in ABAP SQL or `_Assoc.Field` in CDS.
- Cardinality documents the model and drives optimization; wrong cardinality gives wrong results, not errors.

## Next Lesson

Our views have data and relationships but no presentation logic. In Lesson 8, we'll add **annotations** — the metadata that tells Fiori how to display fields and which fields are searchable — and move them into a metadata extension on a projection view.
