---
title: "What Are CDS Views? Creating Your First CDS View Entity"
description: "Learn what Core Data Services (CDS) views are, why view entities replaced the old DDIC-based CDS views, and create TechMart's product table and first CDS view entity."
order: 6
module: "cds-views"
module_title: "CDS Views"
tags: ["cds views", "cds view entity", "core data services", "abap", "data modeling"]
prev_slug: "abap-oop-for-rap"
next_slug: "cds-joins-and-associations"
---

# What Are CDS Views? Your First CDS View Entity

## What You'll Learn
- What CDS views are and what they add over classic DDIC views
- `define view` (obsolete, DDIC-based) versus `define view entity`
- How to create a database table and a CDS view entity in ADT
- Keys, aliases, and the currency reference every amount field needs
- How to read a CDS view from ABAP, and what "code pushdown" means

## Why CDS Views?

In Classic ABAP, you modeled data in SE11 — tables, views, structures, data elements, domains. DDIC views could join tables, but they couldn't carry calculated fields, associations, or metadata about how the data should be shown in a UI.

[Core Data Services (CDS)](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/15_CDS_View_Entities.md) are SAP's infrastructure for defining semantically rich data models on the database. In modern ABAP, everything flows through them:

```text
Database tables → CDS view entities → RAP business objects → OData services → Fiori apps
```

Think of a CDS view as an intelligent window into your data: a SELECT plus calculated fields, annotations, associations, access control and parameters, defined in one place and executed on the database.

## `define view` vs `define view entity`

You'll meet two kinds of CDS view in existing systems:

```sql
// OBSOLETE: CDS DDIC-based view (needs an extra SQL view name)
@AbapCatalog.sqlViewName: 'ZVTMPRODOLD'
define view ZI_TM_Product_Old as select from ztm_product { ... }

// CURRENT: CDS view entity
define view entity ZI_TM_Product as select from ztm_product { ... }
```

The first form is a **DDIC-based view**: activating it also creates a classic ABAP Dictionary view, named by `@AbapCatalog.sqlViewName`. SAP's documentation now labels these views **obsolete** ([ABAP release news](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/33_ABAP_Release_News.md)), and [new CDS features are added only to view entities](https://blogs.sap.com/2021/10/16/a-new-generation-of-cds-views-how-to-migrate-your-cds-views-to-cds-view-entities/). View entities have one name instead of two and need no extra Dictionary view, so they [activate faster](https://blogs.sap.com/2020/09/04/cds-view-entities-the-new-cds-views): one object is activated instead of two. And when a RAP business object is created in strict mode, [the syntax check enforces view entities](https://blogs.sap.com/2021/10/16/a-new-generation-of-cds-views-how-to-migrate-your-cds-views-to-cds-view-entities/).

If you inherit DDIC-based views, ADT has a migration wizard (from ABAP 7.58, the ABAP Platform 2023, and in cloud systems) that converts them to view entities. **This course uses only view entities.**

## Step 1 — The Product Table

CDS views read from database tables, so TechMart's product catalog needs one. In ADT, right-click your package → **New → Other ABAP Repository Object** → **Database Table**, name it `ZTM_PRODUCT` (with your two-character code on the trial — Lesson 3), and enter:

```abap
@EndUserText.label : 'TechMart Product'
@AbapCatalog.enhancement.category : #NOT_EXTENSIBLE
@AbapCatalog.tableCategory : #TRANSPARENT
@AbapCatalog.deliveryClass : #A
@AbapCatalog.dataMaintenance : #RESTRICTED
define table ztm_product {
  key client     : abap.clnt not null;
  key product_id : abap.char(10) not null;
  name           : abap.char(40);
  category       : abap.char(20);
  @Semantics.amount.currencyCode : 'ztm_product.currency'
  price          : abap.curr(15,2);
  currency       : abap.cuky;
  stock_quantity : abap.int4;
}
```

The header annotations follow SAP's [ABAP Dictionary cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/26_ABAP_Dictionary.md). Note the line above `price`: an `abap.curr` field must say which field holds its **currency key**. Without that reference, a currency amount is just a number — is it 49.99 dollars or 49.99 yen? — and the table won't activate.

Activate with **Ctrl+F3**.

## Step 2 — Some Data

A view over an empty table shows nothing, so fill it with a console class, using the same pattern as SAP's [ABAP SQL cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/03_ABAP_SQL.md):

```abap
CLASS zcl_tm_fill_products DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
ENDCLASS.

CLASS zcl_tm_fill_products IMPLEMENTATION.
  METHOD if_oo_adt_classrun~main.
    DELETE FROM ztm_product.

    INSERT ztm_product FROM TABLE @( VALUE #(
      ( product_id = 'WIDGET-A' name = 'Widget Pro'  category = 'ELECTRONICS'
        price = '49.99'  currency = 'USD' stock_quantity = 500 )
      ( product_id = 'WIDGET-B' name = 'Widget Lite' category = 'ELECTRONICS'
        price = '29.99'  currency = 'USD' stock_quantity = 1200 )
      ( product_id = 'GADGET-X' name = 'Gadget Max'  category = 'GADGETS'
        price = '199.99' currency = 'USD' stock_quantity = 85 ) ) ).

    out->write( |{ sy-dbcnt } products inserted| ).
  ENDMETHOD.
ENDCLASS.
```

Run it with **F9**. You don't fill `client`: ABAP SQL handles the client for you. These three products are TechMart's catalog for the rest of the course.

## Step 3 — Your First CDS View Entity

Right-click your package → **New → Other ABAP Repository Object** → **Data Definition**. Name `ZI_TM_Product`, description `TechMart Product`. Choose the **Define View Entity** template if ADT offers one, or replace the generated text with:

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Product'
define view entity ZI_TM_Product
  as select from ztm_product
{
  key product_id     as ProductId,
      name           as ProductName,
      category       as Category,
      @Semantics.amount.currencyCode: 'Currency'
      price          as Price,
      currency       as Currency,
      stock_quantity as StockQuantity
}
```

Activate with **Ctrl+F3**. Two details:

- `@AccessControl.authorizationCheck: #NOT_REQUIRED` says no access control applies. That's fine while learning; Lesson 12 adds real access control.
- `@Semantics.amount.currencyCode: 'Currency'` points `Price` at the view's `Currency` element. SAP's own [CDS view entity example](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/src/zdemo_abap_cds_ve_sel.ddls.asddls) does the same for amounts. Because `Currency` is in the view, the reference from the table would also carry over, but writing it makes the link visible to anyone reading the view.

### Data Preview

With the view open, press **F8** (or right-click → **Open With → Data Preview**).

#### Output (illustrative; not executed)

| ProductId | ProductName | Category | Price | Currency | StockQuantity |
|---|---|---|---|---|---|
| GADGET-X | Gadget Max | GADGETS | 199.99 | USD | 85 |
| WIDGET-A | Widget Pro | ELECTRONICS | 49.99 | USD | 500 |
| WIDGET-B | Widget Lite | ELECTRONICS | 29.99 | USD | 1200 |

## Keys and Aliases

`key` marks key elements. In a view entity they mainly **document** the semantics of the model — SAP's [example view](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/src/zdemo_abap_cds_ve_sel.ddls.asddls) notes that keys don't enforce unique rows in the result. They become essential once a view is the base of a RAP business object or an OData entity set, which needs a key to address single records. Put key elements first, and mark several for a composite key:

```sql
{
  key order_id as OrderId,
  key item_no  as ItemNo,
      ...
}
```

That is the classic semantic key for an order item. TechMart's own item table (Lesson 9) uses a single UUID key instead, for reasons Lesson 14 explains.

`as` gives an element its alias. The CamelCase style (`ProductId`, `StockQuantity`) is SAP's convention for CDS element names, and it's what you'll see in SAP's released views such as `I_Timezone`. It isn't technically required — but the alias is the name every consumer sees, so choose it deliberately.

## Naming Conventions

SAP's virtual data model uses prefixes to show what a view is for. They are conventions, not rules the system enforces:

| Prefix | Typical use | In this course |
|---|---|---|
| `I_` / `ZI_` | Interface (reusable base) views | `ZI_TM_Product`, and the RAP base views from Lesson 10 on |
| `R_` / `ZR_` | Base view of a RAP business object, in SAP's newer guidance | Not used; we keep `ZI_` for the BO base |
| `C_` / `ZC_` | Consumption or projection views, used by a UI or API | `ZC_TM_Product` (Lesson 8), `ZC_TM_SalesOrder` (Lesson 10) |
| `A_` / `ZA_` | Abstract entities, for example action parameters | `ZA_TM_RejectParams` (Lesson 20) |

SAP Learning's current ABAP course, for example, names its views `Z##_R_Employee` and `Z##_C_EmployeeQuery` ([SAP Learning](https://learning.sap.com/learning-journeys/acquire-core-abap-skills/preventing-unauthorized-access-to-data_e73ee8f7-8547-44d6-95a8-2675a62ee0cf)). Whichever scheme your team picks, use it consistently.

## Using CDS Views in ABAP Code

Once activated, a view entity can be read with ABAP SQL like a table — using the **aliases**, not the column names:

```abap
SELECT FROM ZI_TM_Product
  FIELDS ProductId, ProductName, Price, Currency
  WHERE Category = 'ELECTRONICS'
  ORDER BY ProductId
  INTO TABLE @DATA(lt_electronics).

LOOP AT lt_electronics INTO DATA(ls_product).
  out->write( |{ ls_product-ProductName } - { ls_product-Price } { ls_product-Currency }| ).
ENDLOOP.
```

### Output (illustrative; not executed)

```text
Widget Pro - 49.99 USD
Widget Lite - 29.99 USD
```

## Code Pushdown

When you SELECT from a CDS view, the database does the joins, filters and calculations and sends back only the result. That's **code pushdown**:

```text
Classic habit:  database → all rows → ABAP loops and COLLECT → result
CDS / ABAP SQL: database does the work → only the result → ABAP
```

Aggregation is the classic example. Instead of looping and summing in ABAP, ask the database:

```abap
SELECT FROM ZI_TM_Product
  FIELDS Category, COUNT(*) AS ProductCount, SUM( StockQuantity ) AS TotalStock
  GROUP BY Category
  ORDER BY Category
  INTO TABLE @DATA(lt_stock_by_category).
```

#### Output (illustrative; not executed)

| Category | ProductCount | TotalStock |
|---|---|---|
| ELECTRONICS | 2 | 1700 |
| GADGETS | 1 | 85 |

With three products the difference is invisible. With millions of order lines, sending one row per category instead of every line is what makes reports fast on HANA.

## Common Mistakes

- **Leaving out `@AccessControl.authorizationCheck`** — set it explicitly; `#NOT_REQUIRED` while learning, real access control in Lesson 12.
- **An amount without a currency reference** — every `abap.curr` field needs `@Semantics.amount.currencyCode` pointing at a currency key field.
- **Copying old `define view` examples** — they create obsolete DDIC-based views. Use `define view entity`.
- **Using table column names in ABAP SQL** — once you select from the view, it's `ProductName`, not `name`.
- **Looking for CDS in SE11** — CDS objects are created in ADT.

## Practice

**1. Create a view entity `ZI_TM_LowStockProduct` that shows only products with fewer than 100 units in stock. Which products does it return?**

<details><summary>Show answer</summary>

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Low-Stock Product'
define view entity ZI_TM_LowStockProduct
  as select from ztm_product
{
  key product_id     as ProductId,
      name           as ProductName,
      stock_quantity as StockQuantity
}
where stock_quantity < 100
```

With the course data, only `GADGET-X` (85 units). No amount field is selected, so no currency reference is needed.

</details>

**2. In ABAP SQL, read all products from `ZI_TM_Product` that cost more than 40 USD, most expensive first, and print name and price.**

<details><summary>Show answer</summary>

```abap
SELECT FROM ZI_TM_Product
  FIELDS ProductName, Price
  WHERE Price > 40
  ORDER BY Price DESCENDING
  INTO TABLE @DATA(lt_pricey).

LOOP AT lt_pricey INTO DATA(ls_pricey).
  out->write( |{ ls_pricey-ProductName }: { ls_pricey-Price }| ).
ENDLOOP.
```

Illustrative output (not executed): `Gadget Max: 199.99`, then `Widget Pro: 49.99`.

</details>

**3. A teammate adds `discount : abap.curr(15,2);` to `ztm_product` and the table no longer activates. What's missing?**

<details><summary>Show answer</summary>

The currency reference. Add the annotation above the field:

```abap
  @Semantics.amount.currencyCode : 'ztm_product.currency'
  discount       : abap.curr(15,2);
```

</details>

## Key Takeaways

- CDS view entities are the data modeling layer of modern ABAP; the old DDIC-based `define view` is obsolete.
- Every amount field needs a currency reference, in the table and visibly in the view.
- Read views with their aliases in ABAP SQL, and let the database aggregate for you.

## Next Lesson

Our product view reads a single table. In Lesson 7, we'll create TechMart's customer and sales-order tables and connect them with **joins and associations** — and see why associations are the better default.
