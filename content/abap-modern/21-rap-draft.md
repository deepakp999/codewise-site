---
title: "Draft Handling — Save Incomplete Work in RAP"
description: "How RAP draft really works: the draft table and its admin include, the draft actions you must declare under strict mode, Prepare, the total ETag, side effects, and collaborative draft."
order: 21
module: "rap-advanced"
module_title: "RAP Advanced Features"
tags: ["rap draft", "draft handling", "total etag", "side effects", "abap rap"]
prev_slug: "rap-actions"
next_slug: "rap-feature-control"
---

# Draft Handling — Save Incomplete Work

## What You'll Learn
- What draft is and when it's worth it
- The draft table and the admin include it needs
- The draft actions (Edit, Activate, Discard, Resume, Prepare) and why you declare them
- How the exclusive lock and the **total ETag** protect an edited order
- Side effects, `%is_draft`, and collaborative draft

## Why Draft?

Without draft, a Fiori object page sends everything in one request when the user presses Save. If they close the browser halfway, the input is gone. With draft, every change is written immediately to a separate **draft table**. The user can leave, come back on another device and continue. Only when they press Save is the draft checked and turned into an active instance.

Draft costs something: a second table per entity, more requests while editing, and logic that has to cope with half-finished data. For an order form with items, which users fill in over several minutes, it's worth it. For a one-field settings screen, it usually isn't.

## The Pieces in the Behavior Definition

Lesson 14 started this BDEF. Here are the draft-relevant lines, in the form SAP's own draft demos use ([RAP BDL cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/36_RAP_Behavior_Definition_Language.md)):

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
  ...
  draft action Edit;
  draft action Activate optimized;
  draft action Discard;
  draft action Resume;
  draft determine action Prepare
  {
    validation validateCustomer;
    validation validateStatus;
  }

  association _Items { create; with draft; }
}

define behavior for ZI_TM_SalesOrderItem alias SalesOrderItem
persistent table ztm_soitem
draft table ztm_soi_d
etag master LocalLastChangedAt
lock dependent by _SalesOrder
authorization dependent by _SalesOrder
{
  ...
  association _SalesOrder { with draft; }
}
```

Line by line:

| Line | Meaning |
|---|---|
| `with draft;` | Draft for the whole BO. Every entity needs a `draft table`. |
| `draft table ztm_so_d` | Where draft instances of this entity live. |
| `lock master total etag LastChangedAt` | Locking on the root, plus the total ETag (explained below). Required for draft BOs. |
| `etag master LocalLastChangedAt` | The per-instance ETag OData uses for concurrent changes. SAP recommends a different field from the total ETag. |
| `draft action ...` | The draft operations. In strict mode they must be declared; the framework implements them. |
| `draft determine action Prepare { ... }` | Runs the listed `on save` validations and determinations. |
| `{ with draft; }` on associations | Draft-enabled create and read along the composition. |

Under `strict ( 2 )` you declare the draft actions, as SAP's demo BDEF does; they aren't added for you. What you don't do is implement them. The framework provides the implementation, unless you add `with additional implementation` to one of them.

## The Draft Table

A draft table holds the same fields as the CDS entity, named like the **CDS elements** (not like the persistent table's columns), plus a client field and the draft admin include. ADT generates it: put the cursor on `ztm_so_d` in the BDEF and use the quick fix (Ctrl+1).

```abap
@EndUserText.label : 'Draft table for ZI_TM_SalesOrder'
@AbapCatalog.enhancement.category : #EXTENSIBLE_ANY
@AbapCatalog.tableCategory : #TRANSPARENT
@AbapCatalog.deliveryClass : #A
@AbapCatalog.dataMaintenance : #RESTRICTED
define table ztm_so_d {
  key mandt          : mandt not null;
  key orderuuid      : sysuuid_x16 not null;
  orderid            : abap.numc(10);
  customerid         : abap.char(10);
  orderdate          : abap.dats;
  status             : abap.char(1);
  @Semantics.amount.currencyCode : 'ztm_so_d.currency'
  totalamount        : abap.curr(15,2);
  currency           : abap.cuky;
  createdby          : abp_creation_user;
  createdat          : abp_creation_tstmpl;
  locallastchangedby : abp_locinst_lastchange_user;
  locallastchangedat : abp_locinst_lastchange_tstmpl;
  lastchangedat      : abp_lastchange_tstmpl;
  "%admin"           : include sych_bdl_draft_admin_inc;
}
```

Compare with SAP's demo draft table `ZDEMOABAP_D99`: the same pattern of element-named fields, the same `abp_*` data elements for the administrative fields as in the active table (`ztm_salesorder`, Lesson 9), plus the `SYCH_BDL_DRAFT_ADMIN_INC` include. The include holds technical data the draft runtime needs (draft UUID, who created and changed the draft, and so on).

Three rules:

- **It's generated once, not kept in sync.** When you add a field to `ZI_TM_SalesOrder`, add it to the draft table too, or regenerate the table. Otherwise activation of the BDEF fails.
- **Every entity needs one.** `ztm_soi_d` for the items follows the same pattern (Practice 1).
- **Never read or write it with SQL.** Use EML; the draft runtime owns these tables.

## The Draft Lifecycle

```
Create     → new draft row in ztm_so_d; nothing in ztm_salesorder yet
Edit       → active order copied into ztm_so_d; active order locked exclusively
Change     → each change written to the draft; on modify determinations run
Save       → Activate: Prepare runs the listed validations;
             if they pass, the draft is written to ztm_salesorder and deleted
             if they fail, messages are shown and the draft stays
Cancel     → Discard: the draft is deleted; the active order is unchanged
```

`Activate optimized` is what SAP recommends. It reduces how often determinations and validations run during activation.

### Locks and the total ETag

When a user presses Edit on an existing order, RAP locks the active order exclusively. That lock lasts for a configurable time, even if the user's session ends. After it expires, an **optimistic** phase begins: the draft still exists, and the user may continue (that's what `Resume` does) as long as nobody has changed the active order in the meantime.

How does RAP know whether someone changed it? Through the **total ETag**. When the draft is created, it stores the active order's `LastChangedAt`. On resume, RAP compares the two values. If they still match, the user continues. If someone changed the order in between, the old draft can't be resumed ([BDL cheat sheet, "Concurrency control"](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/36_RAP_Behavior_Definition_Language.md)). In a managed BO this works automatically when the total ETag field carries `@Semantics.systemDateTime.lastChangedAt: true`, as `LastChangedAt` does in Lesson 14.

## Prepare: What Runs on Save

`draft determine action Prepare` runs **only** the `on save` validations and determinations you list inside it. An empty `draft determine action Prepare;` is valid and checks nothing. That's why Lesson 19 added every validation to the list. A validation that's missing there isn't run on the draft, so the user gets no message on the draft they're editing, and side effects that trigger Prepare (below) can't show it either.

Validations of child entities go into the root's Prepare with the entity alias, for example `validation SalesOrderItem~validateItemQuantity;`.

## The Projection

The projection behavior must opt in to draft and expose each draft action:

```
projection;
strict ( 2 );
use draft;
use side effects;

define behavior for ZC_TM_SalesOrder alias SalesOrder
use etag
{
  use create;
  use update;
  use delete;

  use action approve;
  use action rejectOrder;
  use action copyOrder;
  use action generateReport;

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

This is the complete projection so far: Lesson 14's operations and draft actions, plus the four TechMart actions from Lesson 20. `use side effects;` passes the side effects below to the OData service.

## Side Effects: Refresh What Changed

In Lesson 19, changing an item's quantity recalculates `TotalAmount` on the header. The determination runs on the server, but the Fiori page doesn't know it has to re-read the header. A **side effect** tells it:

```
define behavior for ZI_TM_SalesOrderItem alias SalesOrderItem
...
{
  ...
  side effects
  {
    field Quantity affects field _SalesOrder.TotalAmount;
    field Price    affects field _SalesOrder.TotalAmount;
  }
}

define behavior for ZI_TM_SalesOrder alias SalesOrder
...
{
  ...
  side effects
  {
    determine action Prepare executed on field ( CustomerId, Status ) affects messages;
  }
}
```

The item side effects reload the header total after a quantity or price change. The header side effect runs Prepare when the customer or status changes and reloads the messages, so the user sees "Customer does not exist" right away instead of only on Save. SAP's draft demo `ZR_DEMO_ABAP99` uses the same `determine action Prepare executed on ... affects messages` form. Side effects need no ABAP code.

## Draft or Active? `%is_draft`

In handler methods, every instance carries `%is_draft`, which is part of `%tky`:

```abap
LOOP AT orders INTO DATA(order).
  IF order-%is_draft = if_abap_behv=>mk-on.
    " a draft instance
  ELSE.
    " an active instance
  ENDIF.
ENDLOOP.
```

Most of the time you don't need to check it. If you pass `%tky` around, as all the code in Lessons 19 and 20 does, each instance stays in its own world. Don't use `%is_draft` to switch validations off for drafts. In a draft BO, validations run through Prepare (on Save, or when a side effect triggers it), and a failed validation never stops the draft itself from being stored. It only blocks activation.

## Collaborative Draft

Standard draft gives one user exclusive edit access. Since SAP S/4HANA 2025, **collaborative draft** lets several users work on the same draft instance at the same time without blocking each other ([SAP Community, ABAP platform in S/4HANA 2025](https://community.sap.com/t5/enterprise-resource-planning-blog-posts-by-sap/abap-platform-in-sap-s-4hana-cloud-private-edition-and-sap-s-4hana-2025/ba-p/14289979)). It's enabled with `with collaborative draft;` in place of `with draft;` in the BDEF header. Check that your target release supports it before you plan on it.

## Common Mistakes

- **Leaving out the draft actions under strict mode.** Declare Edit, Activate, Discard, Resume and Prepare, and `use` them in the projection.
- **Forgetting Prepare's list.** Validations not listed there aren't run on the draft, so their messages never reach the draft the user is editing.
- **Adding a field to the CDS view but not to the draft table.** Regenerate or extend the draft table each time.
- **The same field for `etag master` and `total etag`.** Use `LocalLastChangedAt` for one and `LastChangedAt` for the other.
- **No side effect for derived values.** The server calculates correctly, but the screen shows the old total.

## Practice

1. Write the draft table `ztm_soi_d` for `ZI_TM_SalesOrderItem` (elements `ItemUUID`, `OrderUUID`, `ProductId`, `Quantity`, `Price`, `Currency`, `LocalLastChangedAt`). Use the types of `ztm_soitem` from Lesson 9 (`ProductId` is `abap.char(10)`, `Quantity` is `abap.int4`).

<details><summary>Show answer</summary>

```abap
@EndUserText.label : 'Draft table for ZI_TM_SalesOrderItem'
@AbapCatalog.enhancement.category : #EXTENSIBLE_ANY
@AbapCatalog.tableCategory : #TRANSPARENT
@AbapCatalog.deliveryClass : #A
@AbapCatalog.dataMaintenance : #RESTRICTED
define table ztm_soi_d {
  key mandt          : mandt not null;
  key itemuuid       : sysuuid_x16 not null;
  orderuuid          : sysuuid_x16;
  productid          : abap.char(10);
  quantity           : abap.int4;
  @Semantics.amount.currencyCode : 'ztm_soi_d.currency'
  price              : abap.curr(15,2);
  currency           : abap.cuky;
  locallastchangedat : abp_locinst_lastchange_tstmpl;
  "%admin"           : include sych_bdl_draft_admin_inc;
}
```

In practice, let the ADT quick fix generate it and compare with this.

</details>

2. A user changes the customer on a draft order to `C099`, which doesn't exist. With the side effects above, when does the error appear, and which code produces it?

<details><summary>Show answer</summary>

Right after the field change. The header side effect `determine action Prepare executed on field CustomerId ... affects messages` makes Fiori call Prepare. Prepare runs `validateCustomer` (it's in Prepare's list), which adds the message with `%element-CustomerId`. Fiori reloads the messages and shows the error next to the field. The draft itself stays saved; only activation is blocked until the customer is fixed.

</details>

3. User A presses Edit on order 1000042 at 09:00 and goes to lunch. The exclusive lock expires. At 13:00, user B changes the order through another app. At 13:30, user A comes back. What happens, and why?

<details><summary>Show answer</summary>

User A can't resume the old draft. After the lock expired, the draft could only be resumed if the active order was unchanged. User B's change updated `LastChangedAt` on the active order, so it no longer matches the total ETag value stored in A's draft. The comparison fails, and A has to discard the draft and start editing again from the current active data.

</details>

## Key Takeaways

- Draft stores unfinished data in a draft table per entity, with fields named like the CDS elements plus the `sych_bdl_draft_admin_inc` include.
- Under strict mode, declare the draft actions and `use` them in the projection. The framework implements them.
- Prepare runs only the validations and determinations you list inside it.
- The total ETag decides whether an old draft can be resumed. Side effects keep the screen in step with server-side changes.

## Next Lesson

The Sales Order app has validations, actions and draft. Lesson 22 adds **feature control and authorization**: hiding Delete on approved orders, disabling Approve when it makes no sense, and making fields read-only by status.
