---
title: "Building Your First RAP Managed Business Object"
description: "Build TechMart's managed, draft-enabled Sales Order business object step by step: behavior definition in strict mode, draft actions, global authorization handler, and behavior projection."
order: 14
module: "rap-fundamentals"
module_title: "RAP Fundamentals"
tags: ["rap managed", "business object", "behavior definition", "abap rap tutorial"]
prev_slug: "what-is-rap"
next_slug: "rap-service-definition-binding"
---

# Building Your First RAP Managed Business Object

## What You'll Learn
- What the behavior definition (BDEF) needs from the tables and views of Lessons 7 to 10
- A managed, draft-enabled BDEF in strict mode 2, line by line
- Why the draft actions must be listed, and how the projection exposes them
- The behavior pool, with the handler that `authorization master ( global )` requires
- The behavior projection that the Fiori app in Lesson 15 will use

## Step 1 — Check the Data Model

The BO sits on objects you already have:

| Object | From | What the BDEF relies on |
|---|---|---|
| `ztm_salesorder`, `ztm_soitem` | Lessons 7 and 9 | UUID keys, admin columns, currency references |
| `ZI_TM_SalesOrder` | Lesson 10 | `define root view entity`, `composition of ... _Items`, `@Semantics` on admin fields |
| `ZI_TM_SalesOrderItem` | Lesson 10 | `association to parent ... _SalesOrder`, key `ItemUUID`, field `OrderUUID` |
| `ZC_TM_SalesOrder`, `ZC_TM_SalesOrderItem` | Lesson 10 | Root projection with `provider contract transactional_query`, redirected associations |

Three annotations in the root view do real work now:

- `@Semantics.systemDateTime.localInstanceLastChangedAt` on `LocalLastChangedAt`: the managed runtime fills it and uses it as the **ETag** for optimistic locking.
- `@Semantics.systemDateTime.lastChangedAt` on `LastChangedAt`: used as the **total ETag**, which a draft-enabled BO needs.
- `@Semantics.user.createdBy` and friends: filled automatically on create and change.

The ETag rules come from SAP's [BDL cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/36_RAP_Behavior_Definition_Language.md): the ETag field should be `timestampl`, `timestamp` or `utclong` and read-only, `total etag` is mandatory only for draft-enabled BOs, and it should be a different field from the ETag.

**Why UUID keys?** With `numbering : managed`, the runtime assigns a UUID the moment an instance is created, before anything is saved, so drafts and new items have a key straight away and no number range is needed. The readable `OrderId` is filled by a determination in Lesson 19.

## Step 2 — The Behavior Definition

In ADT: right-click `ZI_TM_SalesOrder` → **New Behavior Definition**, implementation type **Managed**. Replace the generated source with:

```
managed implementation in class zbp_i_tm_salesorder unique;
strict ( 2 );
with draft;

define behavior for ZI_TM_SalesOrder alias SalesOrder
persistent table ztm_salesorder
draft table ztm_so_d
etag master LocalLastChangedAt
lock master total etag LastChangedAt
authorization master ( global )
{
  field ( numbering : managed, readonly ) OrderUUID;
  field ( readonly ) OrderId, CreatedBy, CreatedAt,
                     LocalLastChangedBy, LocalLastChangedAt, LastChangedAt;

  create;
  update;
  delete;

  association _Items { create; with draft; }

  draft action Edit;
  draft action Activate optimized;
  draft action Discard;
  draft action Resume;
  draft determine action Prepare;

  mapping for ztm_salesorder corresponding
  {
    OrderUUID          = order_uuid;
    OrderId            = order_id;
    CustomerId         = customer_id;
    OrderDate          = order_date;
    Status             = status;
    TotalAmount        = amount;
    Currency           = currency;
    CreatedBy          = created_by;
    CreatedAt          = created_at;
    LocalLastChangedBy = local_last_changed_by;
    LocalLastChangedAt = local_last_changed_at;
    LastChangedAt      = last_changed_at;
  }
}

define behavior for ZI_TM_SalesOrderItem alias SalesOrderItem
persistent table ztm_soitem
draft table ztm_soi_d
etag master LocalLastChangedAt
lock dependent by _SalesOrder
authorization dependent by _SalesOrder
{
  field ( numbering : managed, readonly ) ItemUUID;
  field ( readonly ) OrderUUID, LocalLastChangedAt;

  update;
  delete;

  association _SalesOrder { with draft; }

  mapping for ztm_soitem corresponding
  {
    ItemUUID           = item_uuid;
    OrderUUID          = order_uuid;
    ProductId          = product_id;
    Quantity           = quantity;
    Price              = price;
    Currency           = currency;
    LocalLastChangedAt = local_last_changed_at;
  }
}
```

The structure follows SAP's demo BOs in the cheat-sheet repository ([`ZR_DEMO_ABAP99`, draft](https://github.com/SAP-samples/abap-cheat-sheets/blob/rap/src/zr_demo_abap99.bdef.asbdef) and [`ZR_DEMO_ABAP98`, managed UUIDs](https://github.com/SAP-samples/abap-cheat-sheets/blob/rap/src/zr_demo_abap98.bdef.asbdef)).

### Line by line

| Line | Meaning |
|---|---|
| `managed implementation in class ... unique` | The runtime handles buffer and save; extra logic lives in this class. `unique` is mandatory: each operation is implemented once. |
| `strict ( 2 )` | Switches on additional syntax checks for the BDEF. Version 2 is the current recommended version. It does not unlock features; it makes the checks stricter. |
| `with draft` | Draft-enabled: unsaved changes are kept in draft tables. |
| `persistent table` / `draft table` | Active data and draft data. |
| `etag master LocalLastChangedAt` | Optimistic concurrency: a change is accepted only if the client sends the current ETag. |
| `lock master total etag LastChangedAt` | The root holds the lock for the whole tree; the total ETag decides whether a draft can be resumed. |
| `authorization master ( global )` | Authorization checked per operation, independent of the instance. Requires a handler method (Step 4). |
| `field ( numbering : managed, readonly )` | The runtime generates the UUID; nobody can set it. |
| `association _Items { create; with draft; }` | Items are created through their order, and the association works with drafts. |
| `draft action ...` / `draft determine action Prepare` | The draft lifecycle: copy to draft (Edit), save (Activate), throw away (Discard), re-lock (Resume), check (Prepare). |
| `lock dependent by` / `authorization dependent by` | The item uses its order's lock and authorization. |
| `mapping for ... corresponding` | CDS element names ↔ table column names. With `corresponding`, only differing names strictly need listing; listing all is clearer. |

### What strict mode 2 asks of this BDEF

Strict mode rejects shortcuts that older BDEFs got away with. For this BO that means:

- **Draft actions are declared explicitly.** SAP's demo notes list them as the "mandatory draft actions" of a draft-enabled BO ([cheat-sheet demo BOs](https://github.com/SAP-samples/abap-cheat-sheets/blob/rap/README.md)). Their implementation is provided by the runtime; you write no code for them unless you add `with additional implementation`.
- **Every association in a draft BO is draft-enabled**: `with draft` on `_Items` and on `_SalesOrder` ([SAP Learning: composite BOs](https://learning.sap.com/courses/building-transactional-apps-with-the-abap-restful-application-programming-model/defining-composite-business-objects)).
- **Child entities declare their dependencies**: `lock dependent by` and `authorization dependent by` point to the root; only the root can be authorization master.
- **ETag and admin fields are read-only**, so no consumer can overwrite them.

`draft determine action Prepare` is empty for now. In Lesson 19 the validations are listed inside it, so they also run when a draft is prepared for activation.

## Step 3 — Draft Tables

`ztm_so_d` and `ztm_soi_d` don't exist yet, so the BDEF shows errors. Put the cursor on each name and press **Ctrl+1** → *Create draft table*. ADT generates a table with the view's elements plus an administrative include that the draft runtime needs. Activate both tables, then the BDEF. If you later add a field to the view, regenerate (or extend) the draft table, otherwise activation fails.

## Step 4 — The Behavior Pool

On the first line of the BDEF, **Ctrl+1** → *Create behavior implementation class* `zbp_i_tm_salesorder`. ADT creates two parts.

The global class is just a frame:

```abap
CLASS zbp_i_tm_salesorder DEFINITION PUBLIC ABSTRACT FINAL
  FOR BEHAVIOR OF zi_tm_salesorder.
ENDCLASS.

CLASS zbp_i_tm_salesorder IMPLEMENTATION.
ENDCLASS.
```

The **Local Types** tab holds the handler class. Because the BDEF says `authorization master ( global )`, the handler needs a method `FOR GLOBAL AUTHORIZATION`; specifying global or instance authorization "requires implementing dedicated RAP handler methods" ([BDL cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/36_RAP_Behavior_Definition_Language.md)). Without it, ADT reports the missing implementation. For now it allows everything; Lesson 22 replaces it with a real check.

```abap
CLASS lhc_SalesOrder DEFINITION INHERITING FROM cl_abap_behavior_handler.
  PRIVATE SECTION.
    METHODS get_global_authorizations FOR GLOBAL AUTHORIZATION
      IMPORTING REQUEST requested_authorizations FOR SalesOrder RESULT result.
ENDCLASS.

CLASS lhc_SalesOrder IMPLEMENTATION.
  METHOD get_global_authorizations.
    " Lesson 22 replaces this with AUTHORITY-CHECK. Until then: allow.
    IF requested_authorizations-%create = if_abap_behv=>mk-on.
      result-%create = if_abap_behv=>auth-allowed.
    ENDIF.
    IF requested_authorizations-%update = if_abap_behv=>mk-on.
      result-%update = if_abap_behv=>auth-allowed.
    ENDIF.
    IF requested_authorizations-%delete = if_abap_behv=>mk-on.
      result-%delete = if_abap_behv=>auth-allowed.
    ENDIF.
    " In a draft BO, Edit is checked like an update
    IF requested_authorizations-%action-Edit = if_abap_behv=>mk-on.
      result-%action-Edit = if_abap_behv=>auth-allowed.
    ENDIF.
  ENDMETHOD.
ENDCLASS.
```

The method signature and the `auth-allowed` / `auth-unauthorized` constants are as in SAP's demo handler [`ZBP_R_DEMO_ABAP96`](https://github.com/SAP-samples/abap-cheat-sheets/blob/rap/src/zbp_r_demo_abap96.clas.locals_imp.abap), whose comments note that in draft scenarios Edit is treated like an update. The item needs no handler: it is `authorization dependent by _SalesOrder`.

That is all the code a basic managed BO needs. Create, update, delete, locking, ETags, numbering, admin fields and draft are handled by the runtime.

## Step 5 — The Behavior Projection

Right-click `ZC_TM_SalesOrder` (Lesson 10) → **New Behavior Definition**. The type is *projection*:

```
projection;
strict ( 2 );
use draft;

define behavior for ZC_TM_SalesOrder alias SalesOrder
use etag
{
  use create;
  use update;
  use delete;

  use action Edit;
  use action Activate;
  use action Discard;
  use action Resume;
  use action Prepare;

  use association _Items { create; with draft; }
}

define behavior for ZC_TM_SalesOrderItem alias SalesOrderItem
use etag
{
  use update;
  use delete;

  use association _SalesOrder { with draft; }
}
```

A projection only **re-uses** what the base BDEF defines; it can expose less, never more. Under strict mode the draft actions are exposed explicitly with `use action`, as in SAP's projection [`ZC_DEMO_ABAP99`](https://github.com/SAP-samples/abap-cheat-sheets/blob/rap/src/zc_demo_abap99.bdef.asbdef). Leave out `use action Edit` and the Fiori app has no Edit button for active orders.

Activate everything. Test the BO in Lesson 15 (Fiori preview) and Lesson 16 (EML).

## What You've Built

```
✓ ztm_salesorder, ztm_soitem      tables (Lessons 7, 9)
✓ ZI_TM_SalesOrder (+ item)       interface views (Lesson 10)
✓ ZC_TM_SalesOrder (+ item)       projection views (Lesson 10)
✓ ZI_TM_SalesOrder                behavior definition
✓ ztm_so_d, ztm_soi_d             draft tables (generated)
✓ zbp_i_tm_salesorder             behavior pool with global authorization
✓ ZC_TM_SalesOrder                behavior projection
```

## A Newer Option: CDS Table Entities

Since ABAP Platform 2025 (S/4HANA 2025 and Private Edition), a **CDS table entity**, a database table defined as a native CDS object, can be the active persistence of a managed RAP BO *without draft* ([SAP blog on ABAP Platform 2025](https://community.sap.com/t5/enterprise-resource-planning-blog-posts-by-sap/abap-platform-in-sap-s-4hana-cloud-private-edition-and-sap-s-4hana-2025/ba-p/14289979)). TechMart's BO uses draft, so it stays on classic tables.

## Common Mistakes

- **Leaving out the draft actions under `strict ( 2 )`.** Declare Edit, Activate, Discard, Resume and Prepare in the BDEF, and `use` them in the projection.
- **`authorization master ( global )` with an empty pool.** The `FOR GLOBAL AUTHORIZATION` method is required.
- **An association without `with draft`** in a draft-enabled BO.
- **Draft table out of date** after adding a field to the view.
- **Mapping to a column that doesn't exist.** Every right-hand side must be a column of the persistent table: `TotalAmount = amount`, not `= total_amount`.

## Practice

**1.** Make `CustomerId` and `OrderDate` mandatory when an order is created and read-only afterwards. Which line do you add, and where?

<details><summary>Show answer</summary>

In the `SalesOrder` body of the base BDEF:

```
  field ( mandatory : create, readonly : update ) CustomerId, OrderDate;
```

Characteristics can be combined in one parenthesis, as in SAP's demo `field ( mandatory : create, readonly : update ) ID;`. The projection needs no change.

</details>

**2.** A colleague removes `with draft` from `association _SalesOrder` in the item behavior. What happens, and why?

<details><summary>Show answer</summary>

The BDEF no longer activates. In a draft-enabled BO every association must be draft-enabled, so that navigation works between draft instances (a draft item must reach its draft order, not the active one).

</details>

**3.** The global authorization handler sets only `%create`, `%update` and `%delete`. Extend it so that delete is **not** allowed for anyone, and say what the user sees in the Fiori app.

<details><summary>Show answer</summary>

```abap
    IF requested_authorizations-%delete = if_abap_behv=>mk-on.
      result-%delete = if_abap_behv=>auth-unauthorized.
      APPEND VALUE #( %global = if_abap_behv=>mk-on
                      %msg    = new_message_with_text(
                                  severity = if_abap_behv_message=>severity-error
                                  text     = 'Deleting orders is not allowed.' )
                    ) TO reported-salesorder.
    ENDIF.
```

The message pattern is the one from SAP's demo handler. Because global authorization is checked before any instance is read, a Fiori elements app typically does not offer Delete; an EML `DELETE` returns the instances in `FAILED` with the message in `REPORTED`.

</details>

## Next Lesson

The BO exists but has no UI yet. In Lesson 15 we write the **metadata extensions, service definition and service binding**, and open TechMart's Sales Order app in the Fiori elements preview.
