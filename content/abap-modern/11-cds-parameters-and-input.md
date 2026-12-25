---
title: "CDS Views with Parameters — Configurable Queries"
description: "Learn to define input parameters on CDS view entities, supply them from ABAP SQL and from other views, fill them from system fields, and pass them through associations."
order: 11
module: "cds-views"
module_title: "CDS Views"
tags: ["cds parameters", "parameterized view", "abap cds", "input parameters"]
prev_slug: "cds-compositions-and-hierarchies"
next_slug: "cds-access-control"
---

# CDS Views with Parameters

## What You'll Learn
- How to define input parameters on a CDS view entity and use them with `$parameters`
- Supplying parameter values from ABAP SQL, including host expressions
- Why CDS parameters have no `DEFAULT`, and what `@Environment.systemField` does instead
- Forwarding parameters from one view to another
- Passing parameters through an association in a path expression
- When to use a parameter and when a plain WHERE is enough

## Why Parameters?

A normal view returns the same data set every time; the consumer filters it with WHERE. Sometimes the *logic inside* the view needs an input: a reference date for an aging calculation, a period for a count, a target currency for a conversion. Parameters pass such values into the view definition itself.

## Defining Parameters

Parameters come after `with parameters`, separated by commas. Each one has an elementary type: a built-in type such as `abap.dats` or a data element. Structures, table types and references are not allowed ([SAP Learning: input parameters](https://learning.sap.com/courses/building-data-models-with-the-abap-dictionary-and-abap-core-data-services/defining-cds-views-with-input-parameters_bccd42ca-1dcb-4dfa-9ca7-903d4030e855)).

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Orders by Period'
define view entity ZI_TM_OrdersByPeriod
  with parameters
    p_date_from      : abap.dats,
    p_date_to        : abap.dats,
    @Environment.systemField: #SYSTEM_DATE
    p_reference_date : abap.dats
  as select from ztm_salesorder
{
  key order_uuid  as OrderUUID,
      order_id    as OrderId,
      customer_id as CustomerId,
      order_date  as OrderDate,
      status      as Status,
      @Semantics.amount.currencyCode: 'Currency'
      amount      as Amount,
      currency    as Currency,

      dats_days_between( order_date, $parameters.p_date_to ) as DaysToPeriodEnd,

      case
        when dats_days_between( order_date, $parameters.p_reference_date ) > 90
          then 'Overdue'
        when dats_days_between( order_date, $parameters.p_reference_date ) > 30
          then 'Aging'
        else 'Current'
      end as AgingStatus
}
where order_date between $parameters.p_date_from
                     and $parameters.p_date_to
```

Inside the view, a parameter is always written `$parameters.name`. It can appear in the element list, in CASE and other expressions, in function arguments, on the right side of WHERE conditions and in path-expression filters.

The aging logic uses `p_reference_date` rather than `$session.system_date`. That keeps the view testable: you can ask "how did this look on 31 March?" by passing a date.

## Calling from ABAP SQL

In ABAP SQL, parameter values go in parentheses after the view name, with `=` (CDS itself uses `:`).

```abap
CLASS zcl_tm_param_demo DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
ENDCLASS.

CLASS zcl_tm_param_demo IMPLEMENTATION.
  METHOD if_oo_adt_classrun~main.
    " Q1 2026, aging measured at the end of the quarter
    SELECT FROM zi_tm_ordersbyperiod( p_date_from      = '20260101',
                                      p_date_to        = '20260331',
                                      p_reference_date = '20260331' )
      FIELDS OrderId, OrderDate, Status, Amount, DaysToPeriodEnd, AgingStatus
      ORDER BY OrderId
      INTO TABLE @DATA(q1_orders).
    out->write( q1_orders ).

    " Reference date left out: filled from the system date (see below)
    SELECT FROM zi_tm_ordersbyperiod( p_date_from = '20260101',
                                      p_date_to   = '20261231' )
      FIELDS OrderId, AgingStatus
      WHERE Status = 'N'
      INTO TABLE @DATA(open_orders).
    out->write( open_orders ).
  ENDMETHOD.
ENDCLASS.
```

Values can be literals, host variables (`@lv_date`) or host expressions such as `@( cl_abap_context_info=>get_system_date( ) )`, with a blank after `@(` and before `)`. A date literal must be in internal format: `'20260101'`, not `'2026-01-01'`.

### Output (illustrative; not executed)

First SELECT, with the demo data from Lesson 9:

```
ORDERID     ORDERDATE   STATUS  AMOUNT    DAYSTOPERIODEND  AGINGSTATUS
0000001001  2026-01-15  N         449.94               75  Aging
0000001002  2026-03-20  C       11999.40               11  Current
0000001003  2026-03-28  P        1199.60                3  Current
```

Order 1001 is 75 days old on 31 March, so it is "Aging" (more than 30, not more than 90). Order 1004 (2 April) is outside the period.

## There Is No DEFAULT

CDS parameters have no `DEFAULT` clause; writing `p_min : abap.int4 DEFAULT 0` is a syntax error. What exists instead:

- **`@Environment.systemField`** links a parameter to a system value, for example `#SYSTEM_DATE` or `#SYSTEM_LANGUAGE`. If an ABAP SQL consumer leaves the parameter out, the ABAP runtime supplies the value. This works only when the view is accessed from ABAP. For CDS and on the database the parameter stays mandatory, and the syntax check still forces consumers to supply every parameter that has no such link ([SAP Learning](https://learning.sap.com/courses/building-data-models-with-the-abap-dictionary-and-abap-core-data-services/defining-cds-views-with-input-parameters_bccd42ca-1dcb-4dfa-9ca7-903d4030e855)).
- **UI consumers** (Fiori, analytical queries) have their own annotations for proposing values on a filter screen. ABAP SQL ignores them.

That is why the second SELECT above can omit `p_reference_date` but not `p_date_from` or `p_date_to`.

## Forwarding Parameters to Another View

A view can select from a parameterized view and pass values on. In CDS the syntax is `name: value`:

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Open Orders by Period'
define view entity ZI_TM_OpenOrdersByPeriod
  with parameters
    p_date_from : abap.dats,
    p_date_to   : abap.dats
  as select from ZI_TM_OrdersByPeriod( p_date_from:      $parameters.p_date_from,
                                       p_date_to:        $parameters.p_date_to,
                                       p_reference_date: $session.system_date )
{
  key OrderUUID,
      OrderId,
      CustomerId,
      AgingStatus
}
where Status = 'N' or Status = 'P'
```

Inside CDS you must pass `p_reference_date` explicitly; the system-field link only helps ABAP SQL consumers. `$session.system_date` is the CDS way to get today's date.

## Parameters Through Associations

When an association points at a view with parameters, you **don't** put the values in the association definition. You pass them where the association is used, in the path expression, right after the association name. If you expose such an association in the element list, you list it without parameters: no values may be given for an association published as an element ([path expressions, ABAP keyword docs mirror](https://eduardocopat.github.io/abap-docs/7.54/abencds_f1_path_expression)). A consumer that follows it supplies the values in its own path expression.

Target view: orders per customer in a period.

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Order Count per Customer'
define view entity ZI_TM_CustomerOrderCount
  with parameters
    p_date_from : abap.dats,
    p_date_to   : abap.dats
  as select from ztm_salesorder
{
  key customer_id as CustomerId,
      count( * )  as OrderCount
}
where order_date between $parameters.p_date_from and $parameters.p_date_to
group by customer_id
```

Source view: every customer from Lesson 7, with the count for the period.

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Customer Activity'
define view entity ZI_TM_CustomerActivity
  with parameters
    p_date_from : abap.dats,
    p_date_to   : abap.dats
  as select from ZI_TM_Customer
  association [0..1] to ZI_TM_CustomerOrderCount as _OrderCount
    on $projection.CustomerId = _OrderCount.CustomerId
{
  key CustomerId,
      CustomerName,
      Country,
      _OrderCount( p_date_from: $parameters.p_date_from,
                   p_date_to:   $parameters.p_date_to ).OrderCount as OrderCount
}
```

### Output (illustrative; not executed)

`SELECT FROM zi_tm_customeractivity( p_date_from = '20260101', p_date_to = '20260331' )`:

```
CUSTOMERID  CUSTOMERNAME      COUNTRY  ORDERCOUNT
C001        Northwind Retail  IN                1
C002        Bergmann Handel   DE                1
C003        Lakeside Stores   US                1
```

For the whole of 2026, C001 shows 2 (orders 1001 and 1004). A customer with no orders in the period gets the null value, which ABAP shows as 0.

## Keep Parameters off the RAP Business Object

Lessons 10 and 14 build the BO on `ZI_TM_SalesOrder`. Don't add parameters to that view or reuse its name for a parameterized variant. Transactional operations address BO instances by key alone, and a second definition with the same name cannot exist anyway. Give reporting variants their own names, as above. (This is the course's design rule, not a quoted SAP statement.)

## Parameters or WHERE?

| Use a parameter when... | Use WHERE in the consumer when... |
|---|---|
| A calculation inside the view needs the value (aging, conversion) | You only want fewer rows |
| An associated view needs the value | The filter is a simple equality or range on an output column |
| An aggregation must be restricted *before* grouping | Different consumers want different filters |

Rule of thumb: if removing the input would change what a column *means*, make it a parameter.

## Common Mistakes

- **Writing `DEFAULT`.** It doesn't exist; use `@Environment.systemField` for ABAP consumers.
- **Forgetting `$parameters.`** Without the prefix the name is read as an element.
- **Putting values in the association definition.** They belong in the path expression.
- **Wrong date format.** `'2026-01-01'` does not convert to `abap.dats`; use `'20260101'`.
- **Too many parameters.** A view with eight inputs is a report screen, not a data model. Split it.

## Practice

**1.** Call `ZI_TM_OrdersByPeriod` for the whole of 2026 and pass today's date as the reference date with a host expression. Which order is "Current" on 23 Dec 2026?

<details><summary>Show answer</summary>

```abap
SELECT FROM zi_tm_ordersbyperiod(
         p_date_from      = '20260101',
         p_date_to        = '20261231',
         p_reference_date = @( cl_abap_context_info=>get_system_date( ) ) )
  FIELDS OrderId, AgingStatus
  INTO TABLE @DATA(orders_2026).
```

None. On 23 Dec 2026 all four demo orders are more than 90 days old, so all are "Overdue" (from 265 days for order 1004 to 342 for order 1001).

</details>

**2.** Add a parameter `p_min_amount` to a new view `ZI_TM_LargeOrders` that selects from `ztm_salesorder` and returns orders whose amount is at least that value. Give the parameter a plain decimal type with two decimal places. How do you call it for 1,000?

<details><summary>Show answer</summary>

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Large Orders'
define view entity ZI_TM_LargeOrders
  with parameters
    p_min_amount : abap.dec(15,2)
  as select from ztm_salesorder
{
  key order_uuid as OrderUUID,
      order_id   as OrderId,
      @Semantics.amount.currencyCode: 'Currency'
      amount     as Amount,
      currency   as Currency
}
where amount >= $parameters.p_min_amount
```

```abap
SELECT FROM zi_tm_largeorders( p_min_amount = '1000.00' )
  FIELDS OrderId, Amount
  INTO TABLE @DATA(large).
```

A plain decimal parameter avoids needing a currency reference for the parameter itself. Comparing an amount with a number that is not a literal gives a syntax *warning* (not an error), according to SAP's amounts cheat sheet linked in Lesson 9. Result: orders 1002 and 1003. Strictly, this is a filter a consumer could write as WHERE; it earns a parameter only if more logic will depend on the threshold.

</details>

**3.** Why does this line fail in a CDS view, and what is the fix?

```sql
association [0..1] to ZI_TM_CustomerOrderCount( p_date_from: $parameters.p_date_from,
                                                p_date_to:   $parameters.p_date_to )
  as _OrderCount on $projection.CustomerId = _OrderCount.CustomerId
```

<details><summary>Show answer</summary>

Parameters cannot be given in the association definition. Define the association without them, as in `ZI_TM_CustomerActivity`, and pass the values in each path expression that uses it: `_OrderCount( p_date_from: ..., p_date_to: ... ).OrderCount`.

</details>

## Next Lesson

Data access needs security. In Lesson 12, we'll add **CDS access control**: row-level rules defined once in a DCL role and applied wherever the view is read.
