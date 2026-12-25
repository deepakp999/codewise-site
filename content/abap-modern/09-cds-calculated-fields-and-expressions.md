---
title: "Calculated Fields, CASE, CAST, and SQL Functions in CDS"
description: "Learn to create calculated fields in CDS view entities with CASE, CAST, built-in SQL functions and aggregation, including the currency references that amount fields need."
order: 9
module: "cds-views"
module_title: "CDS Views"
tags: ["cds calculated fields", "case expression", "cast", "sql functions", "abap cds"]
prev_slug: "cds-annotations"
next_slug: "cds-compositions-and-hierarchies"
---

# Calculated Fields, CASE, CAST, and SQL Functions

## What You'll Learn
- The final TechMart tables: administrative columns for orders and a new item table, with correct currency references
- CASE expressions for readable status texts and order tiers
- CAST for type conversion, and why amounts need special care
- Built-in string, date and numeric functions
- Aggregation with GROUP BY, COUNT(DISTINCT) and a zero-safe division

## The TechMart Tables

From this lesson on, every CDS view and the RAP business object (Lessons 14 to 24) read the same three tables. Two of them exist since Lesson 7; this lesson brings them into their final form. On the shared trial, keep using your two-character code instead of `TM` (Lesson 3).

**1. Extend `ztm_salesorder`.** Open the Lesson 7 table and add the five administrative columns at the end, so the source reads as below. The RAP business object in Lesson 14 needs them. Activating adds the columns; the demo-data class further down refills the table anyway.

```abap
@EndUserText.label : 'TechMart Sales Order'
@AbapCatalog.enhancement.category : #NOT_EXTENSIBLE
@AbapCatalog.tableCategory : #TRANSPARENT
@AbapCatalog.deliveryClass : #A
@AbapCatalog.dataMaintenance : #RESTRICTED
define table ztm_salesorder {
  key client            : abap.clnt not null;
  key order_uuid        : sysuuid_x16 not null;
  order_id              : abap.numc(10);
  customer_id           : abap.char(10);
  order_date            : abap.dats;
  status                : abap.char(1);
  @Semantics.amount.currencyCode : 'ztm_salesorder.currency'
  amount                : abap.curr(15,2);
  currency              : abap.cuky;
  created_by            : abp_creation_user;
  created_at            : abp_creation_tstmpl;
  local_last_changed_by : abp_locinst_lastchange_user;
  local_last_changed_at : abp_locinst_lastchange_tstmpl;
  last_changed_at       : abp_lastchange_tstmpl;
}
```

**2. Create `ztm_soitem`** (**New → Other ABAP Repository Object → Database Table**), the new table for order items:

```abap
@EndUserText.label : 'TechMart Sales Order Item'
@AbapCatalog.enhancement.category : #NOT_EXTENSIBLE
@AbapCatalog.tableCategory : #TRANSPARENT
@AbapCatalog.deliveryClass : #A
@AbapCatalog.dataMaintenance : #RESTRICTED
define table ztm_soitem {
  key client            : abap.clnt not null;
  key item_uuid         : sysuuid_x16 not null;
  order_uuid            : sysuuid_x16;
  product_id            : abap.char(10);
  quantity              : abap.int4;
  @Semantics.amount.currencyCode : 'ztm_soitem.currency'
  price                 : abap.curr(15,2);
  currency              : abap.cuky;
  local_last_changed_at : abp_locinst_lastchange_tstmpl;
}
```

**3. Keep `ztm_customer`** from Lesson 7 unchanged.

Three design choices matter later:

- **UUID keys** (`sysuuid_x16`) on orders and items. RAP's managed numbering fills them in Lesson 14. The readable `order_id` is an ordinary field.
- **Currency references.** Every `abap.curr` column carries `@Semantics.amount.currencyCode` pointing at its currency column; SAP's own RAP100 table does the same ([RAP100 Exercise 1](https://github.com/SAP-samples/abap-platform-rap100/blob/main/exercises/ex01/README.md)). In a view entity, an amount taken straight from such a column takes the reference over as long as the currency element is selected too (SAP's [example view](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/src/zdemo_abap_cds_ve_sel.ddls.asddls) selects `price` and `currency` with no annotation); calculated amounts need the annotation written out. This course writes it on every amount, so the link is visible.
- **Administrative fields** use SAP's `abp_*` data elements, also copied from that RAP100 table.

### Demo data

This class replaces Lesson 7's rows with the numbers every later lesson uses: the same customers and order numbers, order 1004 now assigned to customer `C001`, and five items. Run it with **F9**.

```abap
CLASS zcl_tm_gen_data DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
ENDCLASS.

CLASS zcl_tm_gen_data IMPLEMENTATION.
  METHOD if_oo_adt_classrun~main.
    DATA now TYPE timestampl.
    GET TIME STAMP FIELD now.
    DATA(user) = cl_abap_context_info=>get_user_technical_name( ).

    " One UUID per order, so each item can point at its parent
    DATA(o1) = xco_cp=>uuid( )->value.
    DATA(o2) = xco_cp=>uuid( )->value.
    DATA(o3) = xco_cp=>uuid( )->value.
    DATA(o4) = xco_cp=>uuid( )->value.

    DELETE FROM ztm_soitem.
    DELETE FROM ztm_salesorder.
    DELETE FROM ztm_customer.

    INSERT ztm_customer FROM TABLE @( VALUE #(
      ( customer_id = 'C001' name = 'Northwind Retail' city = 'Chennai'   country = 'IN' )
      ( customer_id = 'C002' name = 'Bergmann Handel'  city = 'Stuttgart' country = 'DE' )
      ( customer_id = 'C003' name = 'Lakeside Stores'  city = 'Austin'    country = 'US' ) ) ).

    INSERT ztm_salesorder FROM TABLE @( VALUE #(
      currency = 'USD' created_by = user created_at = now
      local_last_changed_by = user local_last_changed_at = now last_changed_at = now
      ( order_uuid = o1 order_id = '0000001001' customer_id = 'C001'
        order_date = '20260115' status = 'N' amount = '449.94' )
      ( order_uuid = o2 order_id = '0000001002' customer_id = 'C002'
        order_date = '20260320' status = 'C' amount = '11999.40' )
      ( order_uuid = o3 order_id = '0000001003' customer_id = 'C003'
        order_date = '20260328' status = 'P' amount = '1199.60' )
      ( order_uuid = o4 order_id = '0000001004' customer_id = 'C001'
        order_date = '20260402' status = 'X' amount = '49.99' ) ) ).

    INSERT ztm_soitem FROM TABLE @( VALUE #(
      currency = 'USD' local_last_changed_at = now
      ( item_uuid = xco_cp=>uuid( )->value order_uuid = o1
        product_id = 'WIDGET-A' quantity = 5  price = '49.99' )
      ( item_uuid = xco_cp=>uuid( )->value order_uuid = o1
        product_id = 'GADGET-X' quantity = 1  price = '199.99' )
      ( item_uuid = xco_cp=>uuid( )->value order_uuid = o2
        product_id = 'GADGET-X' quantity = 60 price = '199.99' )
      ( item_uuid = xco_cp=>uuid( )->value order_uuid = o3
        product_id = 'WIDGET-B' quantity = 40 price = '29.99' )
      ( item_uuid = xco_cp=>uuid( )->value order_uuid = o4
        product_id = 'WIDGET-A' quantity = 1  price = '49.99' ) ) ).

    COMMIT WORK.
    out->write( |TechMart demo data: 3 customers, 4 orders, 5 items| ).
  ENDMETHOD.
ENDCLASS.
```

Each header `amount` is the sum of its items: order 1001 is 5 × 49.99 + 1 × 199.99 = 449.94. The prices match the product catalogue from Lesson 6.

## CASE Expressions

TechMart stores status as one character (`N`, `P`, `C`, `X`, and `A` for Approved, which the approve action of Lesson 20 sets); users want words. A **simple CASE** compares one operand with values. A **searched CASE** evaluates conditions in order and returns the first match.

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Order Overview'
define view entity ZI_TM_OrderOverview
  as select from ztm_salesorder
{
  key order_uuid  as OrderUUID,
      order_id    as OrderId,
      customer_id as CustomerId,
      order_date  as OrderDate,
      status      as StatusCode,

      case status
        when 'N' then 'New'
        when 'A' then 'Approved'
        when 'P' then 'In Process'
        when 'C' then 'Completed'
        when 'X' then 'Cancelled'
        else 'Unknown'
      end as StatusText,

      case
        when amount > 10000 then 'Enterprise'
        when amount > 1000  then 'Premium'
        when amount > 100   then 'Standard'
        else 'Basic'
      end as OrderTier,

      // type conversion
      cast( order_date as abap.char(8) ) as OrderDateText,
      cast( amount as abap.dec(15,2) )   as AmountDecimal,

      // date functions
      dats_days_between( order_date, $session.system_date ) as AgeInDays,
      dats_add_days( order_date, 30, 'INITIAL' )           as PaymentDueDate,

      @Semantics.amount.currencyCode: 'Currency'
      amount   as Amount,
      currency as Currency
}
```

### Output (illustrative; not executed)

Data Preview (F8) with the demo data, as it would look on 23 Dec 2026:

```
| OrderId    | StatusText | OrderTier  | Amount   | AgeInDays | PaymentDueDate |
|------------|------------|------------|----------|-----------|----------------|
| 0000001001 | New        | Standard   | 449.94   | 342       | 2026-02-14     |
| 0000001002 | Completed  | Enterprise | 11999.40 | 278       | 2026-04-19     |
| 0000001003 | In Process | Premium    | 1199.60  | 270       | 2026-04-27     |
| 0000001004 | Cancelled  | Basic      | 49.99    | 265       | 2026-05-02     |
```

`AgeInDays` changes daily because it uses `$session.system_date`. The third argument of `dats_add_days` says what to return when the date is invalid.

## CAST and Amounts

`cast( operand as type )` converts to a built-in type such as `abap.char(n)`, `abap.int4`, `abap.dec(p,s)` or `abap.dats`, or to a data element. The view above casts the date to text and the amount to a plain decimal, the same pattern as SAP's [CDS operands example](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/src/zdemo_abap_cds_ve_sel.ddls.asddls).

Amounts follow their own rules in view entities. SAP's [amounts and quantities cheat sheet](https://blogs.sap.com/t5/technology-blogs-by-sap/abap-cds-cheat-sheet-amounts-and-quantities-in-abap-cds/ba-p/13542627) summarises them:

- An amount element needs a currency reference, `@Semantics.amount.currencyCode: 'Currency'`, and the referenced field must be in the same view.
- amount × number and amount ÷ number give an amount, so the result needs the annotation too. amount + number is not allowed.
- amount ÷ amount gives a "calculated quantity", which needs a calculated unit.
- Cast expressions don't handle amounts, so cast to `abap.dec` when you want a plain number.

You need `cast` when an operation demands a particular type; there is no rule that every field sent to OData must be cast.

## String Functions

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Customer Labels'
define view entity ZI_TM_CustomerLabel
  as select from ztm_customer
{
  key customer_id                                   as CustomerId,
      name                                          as CustomerName,
      concat_with_space( name, city, 1 )            as NameAndCity,
      concat( country, concat( '-', customer_id ) ) as CountryKey,
      upper( name )                                 as NameUpper,
      length( name )                                as NameLength,
      lpad( customer_id, 8, '0' )                   as PaddedId
}
```

### Output (illustrative; not executed)

```
| CustomerId | NameAndCity               | CountryKey | NameLength | PaddedId |
|------------|---------------------------|------------|------------|----------|
| C001       | Northwind Retail Chennai  | IN-C001    | 16         | 0000C001 |
| C002       | Bergmann Handel Stuttgart | DE-C002    | 15         | 0000C002 |
| C003       | Lakeside Stores Austin    | US-C003    | 15         | 0000C003 |
```

`concat` ignores trailing blanks of its arguments; `concat_with_space` puts the given number of blanks between them; `length` ignores trailing blanks. Others worth knowing: `substring`, `left`, `right`, `replace`, `instr`, `ltrim`, `rtrim`, `lower` (all shown in [SAP's example view](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/src/zdemo_abap_cds_ve_sel.ddls.asddls)).

## Line Totals and Aggregation

First a line-level view. Price × quantity is amount × number, so the result is an amount and needs its currency reference:

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Item Value'
define view entity ZI_TM_ItemValue
  as select from ztm_soitem
{
  key item_uuid  as ItemUUID,
      order_uuid as OrderUUID,
      product_id as ProductId,
      quantity   as Quantity,
      @Semantics.amount.currencyCode: 'Currency'
      price      as Price,
      @Semantics.amount.currencyCode: 'Currency'
      price * quantity as LineTotal,
      currency   as Currency
}
```

Then aggregate it. Every element outside an aggregate function must be listed in `group by` ([SAP Learning: aggregations](https://learning.sap.com/courses/building-data-models-with-the-abap-dictionary-and-abap-core-data-services/including-aggregations-joins-and-unions-in-cds-views_fa94fdc8-20e2-4fb4-b980-5323314a47bf)):

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Sales by Product'
define view entity ZI_TM_SalesByProduct
  as select from ZI_TM_ItemValue
{
  key ProductId,
  key Currency,
      count( distinct OrderUUID ) as OrderCount,
      sum( Quantity )             as UnitsSold,
      @Semantics.amount.currencyCode: 'Currency'
      sum( LineTotal )            as Revenue,
      @Semantics.amount.currencyCode: 'Currency'
      max( Price )                as MaxPrice
}
group by ProductId, Currency
```

`count( distinct OrderUUID )` counts orders. A plain `count(*)` would count item rows, which differs as soon as one order has two lines for the same product.

### Output (illustrative; not executed)

```
| ProductId | Currency | OrderCount | UnitsSold | Revenue  | MaxPrice |
|-----------|----------|------------|-----------|----------|----------|
| GADGET-X  | USD      | 2          | 61        | 12199.39 | 199.99   |
| WIDGET-A  | USD      | 2          | 6         | 299.94   | 49.99    |
| WIDGET-B  | USD      | 1          | 40        | 1199.60  | 29.99    |
```

GADGET-X: 199.99 + 60 × 199.99 = 12,199.39.

## Numeric Functions and Division

`division( a, b, n )` divides and rounds the result to `n` decimal places. That is all it promises; it gives no special treatment to `b = 0`. Guard the divisor yourself:

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Product KPIs'
define view entity ZI_TM_ProductKpi
  as select from ZI_TM_SalesByProduct
{
  key ProductId,
  key Currency,
      UnitsSold,
      OrderCount,
      case
        when OrderCount <> 0 then division( UnitsSold, OrderCount, 2 )
        else null
      end as UnitsPerOrder,
      cast( Revenue as abap.dec(15,2) ) * abap.dec'0.18' as TaxEstimate
}
```

`TaxEstimate` is a plain decimal, because the amount was cast first; it no longer carries a currency. Other numeric functions: `abs`, `ceil`, `floor`, `round( x, n )`, `div` (integer division) and `mod`.

### Output (illustrative; not executed)

```
| ProductId | UnitsSold | OrderCount | UnitsPerOrder | TaxEstimate |
|-----------|-----------|------------|---------------|-------------|
| GADGET-X  | 61        | 2          | 30.50         | 2195.8902   |
| WIDGET-A  | 6         | 2          | 3.00          | 53.9892     |
| WIDGET-B  | 40        | 1          | 40.00         | 215.9280    |
```

## Common Mistakes

- **Amount without a currency reference.** A CURR column in a table needs `@Semantics.amount.currencyCode`. In a view, keep the currency element next to every amount, and annotate calculated amounts such as `price * quantity` and `sum( ... )`.
- **`avg()` without a type.** CDS requires `avg( Price as abap.dec(15,2) )`; without `as` you get the error "Function AVG is only allowed with addition AS".
- **CASE without ELSE.** If nothing matches, the result is the null value.
- **Counting rows instead of orders.** Use `count( distinct ... )` when the rows are items.
- **Trusting `division` with zero.** Check the divisor with CASE.

## Practice

**1.** Add a field `IsLargeOrder` to `ZI_TM_OrderOverview` that is `'X'` when the amount is 1,000 or more and blank otherwise. Which demo orders get `'X'`?

<details><summary>Show answer</summary>

```sql
      case
        when amount >= 1000 then 'X'
        else ' '
      end as IsLargeOrder,
```

Orders 1002 (11,999.40) and 1003 (1,199.60). Comparing an amount with a number literal is allowed.

</details>

**2.** Add the average unit price to `ZI_TM_SalesByProduct` as a decimal with two places.

<details><summary>Show answer</summary>

```sql
      avg( Price as abap.dec(15,2) ) as AvgPrice
```

The `as abap.dec(15,2)` is required for `avg` in CDS, and the result is a decimal, so it needs no currency annotation. In the demo data each product has one price, so `AvgPrice` equals `MaxPrice`.

</details>

**3.** Write `ZI_TM_SalesByCustomer`: one row per customer and currency, with the number of orders and the total order amount, read from `ztm_salesorder`.

<details><summary>Show answer</summary>

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Sales by Customer'
define view entity ZI_TM_SalesByCustomer
  as select from ztm_salesorder
{
  key customer_id   as CustomerId,
  key currency      as Currency,
      count( * )    as OrderCount,
      @Semantics.amount.currencyCode: 'Currency'
      sum( amount ) as TotalAmount
}
group by customer_id, currency
```

With the demo data: C001 has 2 orders and 499.93 USD, C002 has 1 order and 11,999.40, C003 has 1 order and 1,199.60. Here `count(*)` is right, because each row is one order.

</details>

## Next Lesson

Single entities are useful, but business data has structure. In Lesson 10, we'll define **compositions**: the Sales Order → Line Items tree that becomes the backbone of TechMart's RAP business object.
