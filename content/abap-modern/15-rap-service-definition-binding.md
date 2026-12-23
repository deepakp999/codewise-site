---
title: "Service Definition and Service Binding — Exposing Your RAP App"
description: "Expose TechMart's Sales Order BO as an OData service: metadata extensions for the Fiori UI, a service definition, OData V4 and V2 UI bindings, publishing, and the Fiori elements preview."
order: 15
module: "rap-fundamentals"
module_title: "RAP Fundamentals"
tags: ["service definition", "service binding", "odata", "fiori preview", "rap"]
prev_slug: "rap-managed-bo"
next_slug: "rap-eml"
---

# Service Definition and Service Binding

## What You'll Learn
- Why the Fiori preview shows an empty list until UI annotations exist, and how to add them in metadata extensions
- Writing a service definition with a provider contract
- Creating, publishing and previewing an OData V4 UI service binding
- Looking at the service URL and its `$metadata` document
- OData V2 vs V4, and UI vs Web API bindings

## Step 1 — UI Annotations in Metadata Extensions

A service binding can be published without any UI annotations, but the Fiori elements preview then shows a filter bar and a table with no columns. SAP's own V4 course points this out: the columns are missing because "the corresponding annotations have not been added" ([SAP Learning: creating an OData V4 service](https://learning.sap.com/courses/getting-started-with-creating-an-sap-fiori-elements-app-based-on-an-odata-v4-rap-service/creating-an-odata-v4-service)).

Lesson 10 gave both projection views `@Metadata.allowExtensions: true`, so the UI annotations can live in **metadata extensions** (DDLX) on the `ZC_` views, the usual place for them. In ADT: right-click `ZC_TM_SalesOrder` → **New Metadata Extension**, same name.

```sql
@Metadata.layer: #CORE
@UI.headerInfo: { typeName: 'Sales Order',
                  typeNamePlural: 'Sales Orders',
                  title: { type: #STANDARD, value: 'OrderId' } }
annotate entity ZC_TM_SalesOrder with
{
  @UI.facet: [ { id:       'OrderHeader',
                 purpose:  #STANDARD,
                 type:     #IDENTIFICATION_REFERENCE,
                 label:    'Order',
                 position: 10 },
               { id:            'OrderItems',
                 purpose:       #STANDARD,
                 type:          #LINEITEM_REFERENCE,
                 label:         'Items',
                 position:      20,
                 targetElement: '_Items' } ]
  @UI.hidden: true
  OrderUUID;

  @UI: { lineItem:       [ { position: 10, importance: #HIGH } ],
         identification: [ { position: 10 } ],
         selectionField: [ { position: 10 } ] }
  OrderId;

  @UI: { lineItem:       [ { position: 20, importance: #HIGH } ],
         identification: [ { position: 20 } ],
         selectionField: [ { position: 20 } ] }
  CustomerId;

  @UI: { lineItem:       [ { position: 30 } ],
         identification: [ { position: 30 } ] }
  OrderDate;

  @UI: { lineItem:       [ { position: 40, importance: #HIGH } ],
         identification: [ { position: 40 } ],
         selectionField: [ { position: 30 } ] }
  Status;

  @UI: { lineItem:       [ { position: 50, importance: #HIGH } ],
         identification: [ { position: 50 } ] }
  TotalAmount;

  @UI.hidden: true
  LocalLastChangedAt;
}
```

And for the items, `ZC_TM_SalesOrderItem`:

```sql
@Metadata.layer: #CORE
@UI.headerInfo: { typeName: 'Item',
                  typeNamePlural: 'Items',
                  title: { type: #STANDARD, value: 'ProductId' } }
annotate entity ZC_TM_SalesOrderItem with
{
  @UI.facet: [ { id:       'Item',
                 purpose:  #STANDARD,
                 type:     #IDENTIFICATION_REFERENCE,
                 label:    'Item',
                 position: 10 } ]
  @UI.hidden: true
  ItemUUID;

  @UI.hidden: true
  OrderUUID;

  @UI: { lineItem:       [ { position: 10, importance: #HIGH } ],
         identification: [ { position: 10 } ] }
  ProductId;

  @UI: { lineItem:       [ { position: 20, importance: #HIGH } ],
         identification: [ { position: 20 } ] }
  Quantity;

  @UI: { lineItem:       [ { position: 30 } ],
         identification: [ { position: 30 } ] }
  Price;
}
```

What the annotations do:

- `lineItem` puts a field in the list table, `selectionField` in the filter bar, `identification` in the object page's identification facet.
- The `#LINEITEM_REFERENCE` facet with `targetElement: '_Items'` puts the items table on the order's object page; its columns come from the item's `lineItem` annotations.
- `@UI.headerInfo` gives the page title. `Currency` needs no annotation: the currency reference makes Fiori show it next to `TotalAmount` and `Price`.

The layout follows SAP's demo metadata extension [`ZC_DEMO_ABAP99`](https://github.com/SAP-samples/abap-cheat-sheets/blob/rap/src/zc_demo_abap99.ddlx.asddlxs). That demo uses `annotate entity`, so these extensions do too; `annotate view`, which Lesson 8 used for `ZC_TM_Product`, works as well for a projection view. Pick one keyword per extension.

## Step 2 — Service Definition: What to Expose

Right-click the package → **New → Service Definition** `ZUI_TM_SALESORDER`:

```
@EndUserText.label: 'TechMart Sales Order Service'
define service ZUI_TM_SALESORDER
  provider contracts odata_v4_ui {
  expose ZC_TM_SalesOrder     as SalesOrder;
  expose ZC_TM_SalesOrderItem as SalesOrderItem;
  expose ZI_TM_Customer       as Customer;
  expose ZI_TM_Product        as Product;
}
```

- The transactional entities are exposed through their **projections** (`ZC_`). The behavior projection from Lesson 14 decides which operations the service offers.
- `ZI_TM_Customer` (Lesson 7) and `ZI_TM_Product` (Lesson 6) are read-only reference entities. Exposing them makes the `_Customer` and `_Product` associations navigable in the service.
- The alias after `as` becomes the entity set name.
- `provider contracts odata_v4_ui` declares the intended use, as in SAP's demo service [`ZUI_DEMO_ABAP_O499`](https://github.com/SAP-samples/abap-cheat-sheets/blob/rap/src/zui_demo_abap_o499.srvd.srvdsrv), so the syntax check can apply the rules for that scenario.

The `UI_` prefix and the `_O4` suffix on the binding below follow SAP's naming convention ([SAP Learning: OData UI services](https://learning.sap.com/courses/building-transactional-apps-with-the-abap-restful-application-programming-model/defining-an-odata-ui-service)).

## Step 3 — Service Binding: How to Expose

Right-click the service definition → **New Service Binding**:

- Name: `ZUI_TM_SALESORDER_O4`
- Binding type: **OData V4 - UI**
- Service definition: `ZUI_TM_SALESORDER`

Activate it, then press **Publish** in the binding editor. Activation alone is not enough. Publishing enables the service only in the current system.

After publishing, the editor shows the **Service URL** and the entity sets. Select `SalesOrder` and press **Preview**: a Fiori elements list report opens in the browser, generated from the annotations.

### Output (illustrative; not executed)

After **Go**, with the Lesson 9 demo data:

```
Sales Orders (4)                                   [Create] [Delete]
Order ID ▾   Customer ID ▾   Status ▾                         [Go]
┌────────────┬─────────────┬────────────┬────────┬────────────────┐
│ Order ID   │ Customer ID │ Order Date │ Status │ Total Amount   │
├────────────┼─────────────┼────────────┼────────┼────────────────┤
│ 0000001001 │ C001        │ 01/15/2026 │ N      │ 449.94 USD     │
│ 0000001002 │ C002        │ 03/20/2026 │ C      │ 11,999.40 USD  │
│ 0000001003 │ C003        │ 03/28/2026 │ P      │ 1,199.60 USD   │
│ 0000001004 │ C001        │ 04/02/2026 │ X      │ 49.99 USD      │
└────────────┴─────────────┴────────────┴────────┴────────────────┘
```

Click order 1001: the object page shows the identification fields and an **Items** table with GADGET-X and WIDGET-A. Press **Edit** and the order becomes a draft; change a quantity, press **Save**, and the draft is activated. That is the draft lifecycle from Lesson 14 (Edit, Activate) at work. Date format and labels depend on your browser language and the data elements.

If you see no rows, check the access control from Lesson 12: the PFCG version hides every order from a user without the authorization.

## Step 4 — The Service URL and $metadata

Copy the Service URL from the binding editor into the browser. It returns the **service document** (the list of entity sets). Append `$metadata` to the URL to get the **metadata document**: an XML description of every entity type, property, navigation property and annotation. `$metadata` is part of the OData standard, so any OData client reads it the same way. Things to look for:

- `EntityType Name="SalesOrderType"` (V4 naming) with properties `OrderUUID`, `OrderId`, ... and the key `OrderUUID`
- A navigation property `_Items` to the item type
- Draft-related properties such as `IsActiveEntity`, added because the BO is draft-enabled

A request like `.../SalesOrder?$top=2&$select=OrderId,TotalAmount` (append to the service URL) returns two orders in JSON. In the browser you can only send GET requests; creating data needs the Fiori app or an HTTP client.

## OData V2 vs V4

One service definition can have several bindings. The binding types offered for RAP include ([SAP Learning](https://learning.sap.com/courses/building-transactional-apps-with-the-abap-restful-application-programming-model/defining-an-odata-ui-service)):

| Binding type | Use |
|---|---|
| OData V4 - UI | Fiori elements apps; SAP's recommendation for new transactional services |
| OData V4 - Web API | Programmatic consumers; UI annotations are not part of the contract |
| OData V2 - UI | Fiori apps that still need V2 |
| OData V2 - Web API | V2 integration consumers |
| InA - UI | Live access to analytical data models |
| SQL - Web API | SQL access to published objects |

SAP Learning recommends "Version 4 wherever possible for transactional services". One practical difference it mentions: SAP Fiori doesn't support OData V4 for transactional apps without draft, which is why some V2 courses avoid draft. TechMart's BO is draft-enabled, so V4 fits.

To try V2, create a second service definition `ZUI_TM_SALESORDER_V2` with the same `expose` lines but without the V4 provider contract, bind it as **OData V2 - UI** (`ZUI_TM_SALESORDER_O2`), publish, and compare its `$metadata`: V2 uses `EntitySet`/`EntityType` in an EDMX version 1.0 document, V4 uses version 4.0.

**UI vs Web API.** A UI binding is meant for a Fiori front end and carries the UI annotations. A Web API binding is for system-to-system calls; use it when another application, not a person, consumes the BO.

## Common Mistakes

- **No metadata extension, or `@Metadata.allowExtensions` missing on the projection.** The preview shows a table without columns.
- **Forgetting Publish.** An activated but unpublished binding has no service URL.
- **Exposing interface views for transactional entities.** Expose `ZC_` projections; the behavior projection controls what the service can do.
- **Expecting a Web API binding to drive a Fiori app.** Use the UI binding type for apps.
- **Empty list because of access control.** A PFCG role without matching authorization hides all rows (Lesson 12).

## Practice

**1.** Add the order date as a filter in the filter bar, after Status.

<details><summary>Show answer</summary>

In the metadata extension `ZC_TM_SalesOrder`:

```sql
  @UI: { lineItem:       [ { position: 30 } ],
         identification: [ { position: 30 } ],
         selectionField: [ { position: 40 } ] }
  OrderDate;
```

Activate the metadata extension and refresh the preview. No change to the binding is needed: the annotations are read at runtime.

</details>

**2.** Customers should be visible as their own list in the service, but nobody may change them through it. What already makes that true?

<details><summary>Show answer</summary>

`ZI_TM_Customer` is exposed in the service definition but has no behavior definition, so the service offers it read-only. `GET .../Customer` returns the three demo customers; a create or update request is rejected. Only entities with a (projected) behavior definition have create, update or delete.

</details>

**3.** A teammate's preview shows the filter bar and an empty table header, even though `ztm_salesorder` has data and they are not using access control. Name two likely causes.

<details><summary>Show answer</summary>

1. The metadata extension is missing, inactive, or annotates the wrong entity (for example `ZI_TM_SalesOrder` instead of the exposed `ZC_TM_SalesOrder`), so there are no `lineItem` annotations.
2. `@Metadata.allowExtensions: true` is missing on the projection view, so the metadata extension is not allowed.

If columns appear but no rows, press **Go**; the list report doesn't load data until you do (unless configured to).

</details>

## Next Lesson

The Fiori app lets people work with orders. In Lesson 16 we use the same BO from ABAP code with **EML (Entity Manipulation Language)**: read, create, update, delete and commit, the way background jobs and integrations do.
