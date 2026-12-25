---
title: "Compositions — Parent-Child Relationships in CDS"
description: "Learn how CDS compositions define parent-child trees like Sales Order → Line Items, why the parent must be a root view entity, and how projections redirect the composition."
order: 10
module: "cds-views"
module_title: "CDS Views"
tags: ["cds composition", "parent child", "hierarchy", "rap business object", "abap"]
prev_slug: "cds-calculated-fields-and-expressions"
next_slug: "cds-parameters-and-input"
---

# Compositions — Parent-Child Relationships in CDS

## What You'll Learn
- How compositions differ from associations
- `define root view entity`, `composition of` and `association to parent`
- Modelling TechMart's Sales Order → Line Items tree on the Lesson 9 tables
- What RAP does with a composition, and what it doesn't do by itself
- Projection views with `provider contract transactional_query` and redirected compositions

## Associations vs Compositions

In Lesson 7 you met associations: relationships between independent entities. A customer exists whether or not it has orders.

A composition expresses **ownership**. A line item cannot exist without its sales order; delete the order and its items go too. The parent and its children form a **composition tree**, and RAP treats the whole tree as one business object.

```
Association: Order ──► Customer    (independent, linked by reference)
Composition: Order ◆─► Line Items  (parent owns children, shared lifecycle)
```

## The Reference Entity: Customer

The order needs a customer to point at. That is `ZI_TM_Customer` from Lesson 7, a plain view entity on `ztm_customer` with the elements `CustomerId`, `CustomerName`, `City` and `Country`. Nothing changes there; it stays outside the composition tree as reference data.

## The Parent: a Root View Entity

The top node of a composition tree must be a **root** entity, declared with the keyword `root`: `define root view entity`. A tree has exactly one root; it can be the source of a composition but never its target ([SAP Learning: composite business objects](https://learning.sap.com/courses/building-transactional-apps-with-the-abap-restful-application-programming-model/defining-composite-business-objects)).

Open `ZI_TM_SalesOrder` from Lesson 7 and replace its source with the version below. It keeps the Lesson 7 elements and the `_Customer` association, becomes a root, gains the composition, and adds the administrative columns from Lesson 9:

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Sales Order'
define root view entity ZI_TM_SalesOrder
  as select from ztm_salesorder
  composition [0..*] of ZI_TM_SalesOrderItem as _Items
  association [0..1] to ZI_TM_Customer       as _Customer
    on $projection.CustomerId = _Customer.CustomerId
{
  key order_uuid            as OrderUUID,
      order_id              as OrderId,
      customer_id           as CustomerId,
      order_date            as OrderDate,
      status                as Status,
      @Semantics.amount.currencyCode: 'Currency'
      amount                as TotalAmount,
      currency              as Currency,
      @Semantics.user.createdBy: true
      created_by            as CreatedBy,
      @Semantics.systemDateTime.createdAt: true
      created_at            as CreatedAt,
      @Semantics.user.localInstanceLastChangedBy: true
      local_last_changed_by as LocalLastChangedBy,
      @Semantics.systemDateTime.localInstanceLastChangedAt: true
      local_last_changed_at as LocalLastChangedAt,
      @Semantics.systemDateTime.lastChangedAt: true
      last_changed_at       as LastChangedAt,

      _Items,
      _Customer
}
```

Notes on this view:

- The composition has **no ON condition**. The join condition comes from the child's `association to parent`.
- `@Semantics.amount.currencyCode` repeats the currency reference from the table. Because `Currency` is in the element list, the view would take the reference over from the table anyway (Lesson 6); writing it keeps the link visible. What must not be missing is the `Currency` element itself.
- The `@Semantics.user...` and `@Semantics.systemDateTime...` annotations do nothing yet. In Lesson 14 they tell the managed RAP runtime which fields to fill automatically and which ones to use as ETags. The pattern matches SAP's demo root view ([`ZR_DEMO_ABAP99`](https://github.com/SAP-samples/abap-cheat-sheets/blob/rap/src/zr_demo_abap99.ddls.asddls)).

## The Child: Line Items

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Sales Order Item'
define view entity ZI_TM_SalesOrderItem
  as select from ztm_soitem
  association to parent ZI_TM_SalesOrder as _SalesOrder
    on $projection.OrderUUID = _SalesOrder.OrderUUID
  association [1..1] to ZI_TM_Product    as _Product
    on $projection.ProductId = _Product.ProductId
{
  key item_uuid             as ItemUUID,
      order_uuid            as OrderUUID,
      product_id            as ProductId,
      quantity              as Quantity,
      @Semantics.amount.currencyCode: 'Currency'
      price                 as Price,
      currency              as Currency,
      @Semantics.systemDateTime.localInstanceLastChangedAt: true
      local_last_changed_at as LocalLastChangedAt,

      _SalesOrder,
      _Product
}
```

The two halves of the relationship:

- **`composition [0..*] of`** in the parent: "I own these children".
- **`association to parent`** in the child, with the ON condition: "this is my parent". You don't write a cardinality; it is always 1..1. The ON condition must use all key fields of the parent, compared with `=` only.

The parent and child reference each other. SAP Learning's tip: define the child's to-parent association first, then add the composition to the parent, to avoid syntax errors. Then activate both together (**Ctrl+Shift+F3** activates all inactive objects).

**Keys.** With semantic keys, a child key usually repeats the parent key (`key OrderId, key ItemNo`). With UUIDs it doesn't have to: `ItemUUID` is unique on its own, and `OrderUUID` is an ordinary field that carries the parent key for the ON condition.

`_Product` points at `ZI_TM_Product` from Lesson 6. Products are not part of the tree; they are reference data.

## Reading the Tree with ABAP SQL

Compositions and associations can both be followed with path expressions:

```abap
CLASS zcl_tm_read_orders DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
ENDCLASS.

CLASS zcl_tm_read_orders IMPLEMENTATION.
  METHOD if_oo_adt_classrun~main.
    SELECT FROM zi_tm_salesorder
      FIELDS OrderId, TotalAmount, Currency,
             \_Customer-CustomerName AS CustomerName
      WHERE Status <> 'X'
      ORDER BY OrderId
      INTO TABLE @DATA(orders).
    out->write( orders ).
  ENDMETHOD.
ENDCLASS.
```

### Output (illustrative; not executed)

```
ORDERID     TOTALAMOUNT  CURRENCY  CUSTOMERNAME
0000001001       449.94  USD       Northwind Retail
0000001002     11999.40  USD       Bergmann Handel
0000001003      1199.60  USD       Lakeside Stores
```

Order 1004 is cancelled (`X`) and filtered out.

## What RAP Does with a Composition

When Lesson 14 puts a behavior definition on this tree, the composition gives RAP its structure:

```
RAP business object ZI_TM_SalesOrder
├── Root entity:  SalesOrder      (lock master)
└── Child entity: SalesOrderItem  (lock dependent by _SalesOrder)
```

What follows from that, in a managed BO:

- **Locking** happens on the root. Editing an item locks the whole order.
- **Deleting** an order deletes its items.
- **Creating** items goes through the parent (create-by-association, `CREATE BY \_Items` in EML, Lesson 16). A client can send an order with its items in one request (a "deep create"), but RAP only creates the items the request contains. It never invents child rows on its own.
- **Validations and determinations** can be defined on either entity and run in the same save.

## Projection Views

Interface views describe the complete model. **Projection views** pick what one app needs. For a RAP BO the root projection is also a root, with the **provider contract** `transactional_query`, which is the contract for the projection layer of a RAP BO ([SAP Learning: OData UI services](https://learning.sap.com/courses/building-transactional-apps-with-the-abap-restful-application-programming-model/defining-an-odata-ui-service)). The child projection has no provider contract of its own.

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'Sales Order - Fiori App'
@Metadata.allowExtensions: true
define root view entity ZC_TM_SalesOrder
  provider contract transactional_query
  as projection on ZI_TM_SalesOrder
{
  key OrderUUID,
      OrderId,
      CustomerId,
      OrderDate,
      Status,
      TotalAmount,
      Currency,
      CreatedBy,
      CreatedAt,
      LocalLastChangedBy,
      LocalLastChangedAt,
      LastChangedAt,

      _Items : redirected to composition child ZC_TM_SalesOrderItem,
      _Customer
}
```

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'Sales Order Item - Fiori App'
@Metadata.allowExtensions: true
define view entity ZC_TM_SalesOrderItem
  as projection on ZI_TM_SalesOrderItem
{
  key ItemUUID,
      OrderUUID,
      ProductId,
      Quantity,
      Price,
      Currency,
      LocalLastChangedAt,

      _SalesOrder : redirected to parent ZC_TM_SalesOrder,
      _Product
}
```

The composition and the to-parent association must be **redirected** to the projected entities, otherwise the projection would navigate back into the interface layer. Element annotations such as the currency reference are inherited from the projected view. The pattern from here on:

```
ZI_TM_SalesOrder (+ item)   complete data model
    ↓ projection on
ZC_TM_SalesOrder (+ item)   fields for this app
    ↓ service definition (Lesson 15)
OData service → Fiori elements app
```

## A Word on "Hierarchies"

This lesson's file name says hierarchies; in RAP terms, a composition tree is the hierarchy. CDS also has a separate object, `define hierarchy`, for recursive parent-child data such as an org chart, and since ABAP Platform 2025 RAP supports read-only and editable tree views in Fiori elements ([SAP blog on ABAP Platform 2025](https://community.sap.com/t5/enterprise-resource-planning-blog-posts-by-sap/abap-platform-in-sap-s-4hana-cloud-private-edition-and-sap-s-4hana-2025/ba-p/14289979)). Neither is needed for TechMart's orders.

## Common Mistakes

- **Composition in a non-root parent.** The top entity needs `define root view entity`, and its root projection needs `define root view entity ... provider contract transactional_query`.
- **Forgetting `association to parent` in the child.** Both sides are required, and the ON condition lives on the child side.
- **Projecting without redirecting.** Use `redirected to composition child` and `redirected to parent`.
- **Dropping the currency element.** `TotalAmount` and `Price` need `Currency` in the same view.
- **Deep trees.** RAP supports grandchildren (Order → Item → Schedule line), but every level adds behavior, locking and UI work. Model only the levels the business owns.

## Practice

**1.** Write an ABAP SQL `SELECT` that lists every item with its order number, product and quantity, sorted by order number. Use a path expression, not a join.

<details><summary>Show answer</summary>

```abap
SELECT FROM zi_tm_salesorderitem
  FIELDS \_SalesOrder-OrderId AS OrderId, ProductId, Quantity
  ORDER BY OrderId, ProductId
  INTO TABLE @DATA(items).
```

With the demo data this returns five rows; order 1001 has two (GADGET-X × 1 and WIDGET-A × 5).

</details>

**2.** This child view does not activate. Find the two problems.

```sql
define view entity ZI_TM_SalesOrderItem
  as select from ztm_soitem
  association [1..1] to ZI_TM_SalesOrder as _SalesOrder
    on $projection.OrderUUID = _SalesOrder.OrderUUID
{
  key item_uuid  as ItemUUID,
      order_uuid as OrderUUID,
      price      as Price,
      _SalesOrder
}
```

<details><summary>Show answer</summary>

1. The parent has `composition [0..*] of ZI_TM_SalesOrderItem`, so the child must declare `association to parent ZI_TM_SalesOrder as _SalesOrder` (no cardinality), not an ordinary `[1..1]` association.
2. `Price` is an amount, but its currency key isn't in the view, so the reference can't be resolved. Add `currency as Currency` to the element list (and, as in the course views, `@Semantics.amount.currencyCode: 'Currency'` above `Price`).

</details>

**3.** In plain ABAP SQL, `DELETE FROM ztm_salesorder WHERE order_id = '0000001004'` removes the header. What happens to its item, and why is that different from deleting the order through the RAP BO in Lesson 16?

<details><summary>Show answer</summary>

The item row stays in `ztm_soitem` with an `order_uuid` that no longer exists: an orphan. A composition is a CDS and RAP concept, not a database foreign key, so SQL on the table knows nothing about it. Deleting the order through RAP (EML `DELETE` or the Fiori app) deletes the whole tree, because the managed runtime follows the composition.

</details>

## Next Lesson

Sometimes a view needs input: a date range, a reference date, a threshold. In Lesson 11, we'll create **CDS views with parameters**, and see why a RAP root like `ZI_TM_SalesOrder` should not have them.
