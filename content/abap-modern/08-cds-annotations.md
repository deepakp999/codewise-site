---
title: "CDS Annotations — UI, Search, and Metadata Extensions"
description: "Learn how CDS annotations control Fiori elements layout and search, and how metadata extensions on a projection view keep your data model clean."
order: 8
module: "cds-views"
module_title: "CDS Views"
tags: ["cds annotations", "ui annotations", "metadata extensions", "fiori elements", "search"]
prev_slug: "cds-joins-and-associations"
next_slug: "cds-calculated-fields-and-expressions"
---

# Annotations — UI, Search, and Metadata Extensions

## What You'll Learn
- What annotations are and where they go
- `@UI` annotations for Fiori elements list and object pages
- `@Search` annotations for the search field
- Metadata extensions and layers — keeping UI metadata out of the data model
- Why UI annotations belong on the `ZC_` view, not the `ZI_` view

## What Are Annotations?

Annotations are metadata attached to a CDS entity or its elements. They don't change the data; they tell consumers — Fiori elements, search, analytics, the RAP runtime — **how** to use it. You've already used three: `@AccessControl.authorizationCheck`, `@EndUserText.label` and `@Semantics.amount.currencyCode`.

Think of labels on a shipping box. The contents don't change, but "This side up" and "Fragile" tell the handler what to do.

In Classic ABAP you controlled layout in the Screen Painter or an ALV field catalog. In modern ABAP, annotations do it declaratively. A Fiori elements app reads them and builds the list report and object page; there's no frontend code to write.

## Two Layers: `ZI_` for Data, `ZC_` for the UI

Lesson 6 built `ZI_TM_Product`, the reusable interface view. We won't touch it. UI metadata belongs to a specific use, so we put it on a **consumption view** on top:

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Product (UI)'
@Metadata.allowExtensions: true
@Search.searchable: true
define view entity ZC_TM_Product
  as select from ZI_TM_Product
{
      @Search.defaultSearchElement: true
  key ProductId,

      @Search.defaultSearchElement: true
      @Search.fuzzinessThreshold: 0.8
      ProductName,

      @Search.defaultSearchElement: true
      Category,

      @Semantics.amount.currencyCode: 'Currency'
      Price,

      @Consumption.valueHelpDefinition: [{ entity: { name: 'I_Currency', element: 'Currency' } }]
      Currency,

      StockQuantity
}
```

Create it as a new data definition (with your two-character code on the trial). The annotations here are about **data behavior**, not layout:

- `@Metadata.allowExtensions: true` lets a metadata extension add annotations to this view. Without it, you can't create one.
- `@Search.searchable: true` turns on the free-text search field; `@Search.defaultSearchElement: true` says which elements it searches. `@Search.fuzzinessThreshold` lets the search tolerate small typos; values closer to 1 are stricter. SAP's [RAP100 tutorial](https://developers.sap.com/tutorials/abap-environment-rap100-enhance-data-model.md) puts these search annotations on its projection view in the same way.
- `@Consumption.valueHelpDefinition` gives `Currency` a value help from the released view `I_Currency`, as the same tutorial does.

Why not add everything to `ZI_TM_Product`? Because other consumers use it too — Lesson 10's order items associate to it, and an analytics view might read it. Putting one app's column order into the shared view would force that layout on everyone. That's plain separation of concerns.

## Metadata Extensions

Even on the `ZC_` view, dozens of `@UI` lines would bury the element list. A **metadata extension** (object type DDLX) holds annotations for a view in a separate source. In ADT: right-click `ZC_TM_Product` → **New Metadata Extension**, name it `ZC_TM_PRODUCT`.

```sql
@Metadata.layer: #CORE
@UI.headerInfo: { typeName: 'Product',
                  typeNamePlural: 'Products',
                  title: { type: #STANDARD, value: 'ProductName' } }
annotate view ZC_TM_Product with
{
  @UI.facet: [ { id:       'ProductDetails',
                 purpose:  #STANDARD,
                 type:     #IDENTIFICATION_REFERENCE,
                 label:    'Product Details',
                 position: 10 } ]

  @UI: { lineItem:       [ { position: 10, importance: #HIGH } ],
         identification: [ { position: 10 } ],
         selectionField: [ { position: 10 } ] }
  ProductId;

  @UI: { lineItem:       [ { position: 20, importance: #HIGH } ],
         identification: [ { position: 20 } ] }
  ProductName;

  @UI: { lineItem:       [ { position: 30, importance: #MEDIUM } ],
         identification: [ { position: 30 } ],
         selectionField: [ { position: 20 } ] }
  Category;

  @UI: { lineItem:       [ { position: 40, importance: #HIGH } ],
         identification: [ { position: 40 } ] }
  Price;

  @UI: { lineItem:       [ { position: 50, importance: #LOW } ],
         identification: [ { position: 50 } ] }
  StockQuantity;
}
```

How this works, following [SAP Learning's lesson on metadata extensions](https://learning.sap.com/learning-journeys/acquire-core-abap-skills/creating-metadata-extensions_e9741689-4756-4528-a4b0-8e0ede0b14b0):

- `annotate view ZC_TM_Product with { ... }` names the target view. You can only annotate elements that exist there; a metadata extension can't add elements.
- `annotate entity` is the more general variant that works for any kind of CDS entity, with a smaller set of allowed annotations ([ABAP release news](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/33_ABAP_Release_News.md)). SAP Learning recommends `annotate view` for CDS views. Use one keyword or the other — never both.
- `@Metadata.layer` is mandatory. There are five layers, from lowest to highest priority: `#CORE`, `#LOCALIZATION`, `#INDUSTRY`, `#PARTNER`, `#CUSTOMER`. A higher layer overrides a lower one, so a partner or customer can change your layout without touching your source. Each layer can be used once per view.
- Entity annotations (`@UI.headerInfo`) go before `annotate view`; element annotations go before each element, which ends with `;`.
- `Currency` isn't listed: Fiori elements shows the currency next to `Price` automatically because of the currency reference.

## What Each UI Annotation Does

| Annotation | Effect in a Fiori elements app |
|---|---|
| `@UI.headerInfo` | Object name (singular/plural) and the title of the object page |
| `@UI.facet` | Sections of the object page; `#IDENTIFICATION_REFERENCE` shows the fields annotated with `identification` |
| `@UI.lineItem` | A column in the list report |
| `@UI.identification` | A field on the object page |
| `@UI.selectionField` | A filter in the filter bar |
| `@UI.hidden` | Keeps an element out of the UI |
| `position` | Order of columns and fields; steps of 10 leave room to insert later |
| `importance` | `#HIGH`, `#MEDIUM`, `#LOW`: on narrow screens, lower-importance columns are dropped first |

A view with annotations doesn't show an app by itself. Data preview (F8) ignores `@UI`. To see the list report, the view has to be exposed in a service definition and service binding, which you'll do in Lesson 15 — expose `ZC_TM_Product` there and open the preview to see these annotations at work.

## Common Mistakes

- **UI annotations in the `ZI_` view** — they leak one app's layout into every consumer. Put them in a metadata extension on the `ZC_` view.
- **Forgetting `@Metadata.allowExtensions: true`** — ADT won't let you create the metadata extension.
- **Combining keywords** — it's `annotate view` *or* `annotate entity`, never `annotate view entity`.
- **No `importance` on key columns** — on a phone, the list may show columns you didn't expect. Give the important ones `#HIGH`.
- **Expecting data preview to show the layout** — it shows data only; the layout appears in the Fiori preview of a service binding.

## Practice

**1. TechMart's warehouse team wants to filter the product list by stock. Change the metadata extension so `StockQuantity` also appears in the filter bar, after `Category`.**

<details><summary>Show answer</summary>

```sql
  @UI: { lineItem:       [ { position: 50, importance: #LOW } ],
         identification: [ { position: 50 } ],
         selectionField: [ { position: 30 } ] }
  StockQuantity;
```

Positions 10 and 20 are already used by `ProductId` and `Category`, so 30 puts it third.

</details>

**2. Move `StockQuantity` on the object page into its own section called "Inventory", using a field group.**

<details><summary>Show answer</summary>

Add a second facet to the `@UI.facet` array on the first element, and a `fieldGroup` annotation on `StockQuantity` instead of `identification`:

```sql
  @UI.facet: [ { id:       'ProductDetails',
                 purpose:  #STANDARD,
                 type:     #IDENTIFICATION_REFERENCE,
                 label:    'Product Details',
                 position: 10 },
               { id:              'Inventory',
                 purpose:         #STANDARD,
                 type:            #FIELDGROUP_REFERENCE,
                 targetQualifier: 'Inventory',
                 label:           'Inventory',
                 position:        20 } ]
  // ... the other elements stay as they are ...

  @UI: { lineItem:   [ { position: 50, importance: #LOW } ],
         fieldGroup: [ { qualifier: 'Inventory', position: 10 } ] }
  StockQuantity;
```

The facet's `targetQualifier` must match the field group's `qualifier`.

</details>

**3. A partner reselling TechMart's app wants `Category` to be low importance in the list, without editing your metadata extension. How?**

<details><summary>Show answer</summary>

The partner creates a second metadata extension (a separate DDLX object, for example `ZC_TM_PRODUCT_PARTNER`) for the same view in the `#PARTNER` layer, which overrides `#CORE`:

```sql
@Metadata.layer: #PARTNER
annotate view ZC_TM_Product with
{
  @UI.lineItem: [ { position: 30, importance: #LOW } ]
  Category;
}
```

</details>

## Key Takeaways

- Annotations describe how data should be used; `@UI` builds Fiori elements layouts, `@Search` drives the search field.
- Keep `ZI_` views free of UI metadata. Put a `ZC_` view on top and its `@UI` annotations in a metadata extension.
- Metadata extensions use `annotate view` (or `annotate entity`), a mandatory `@Metadata.layer`, and can't add elements.

## Next Lesson

Fields straight from the database aren't always enough. In Lesson 9, we'll add **calculated fields, CASE expressions, CAST and SQL functions** — turning raw TechMart data into business values directly in CDS.
