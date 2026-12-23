---
title: "Actions in RAP — Static, Instance, and Factory Actions"
description: "Implement RAP actions for TechMart's Sales Order: an instance action that approves, an action with a parameter, a factory action that copies an order with its items, and a static action, plus how to expose them in the projection."
order: 20
module: "rap-advanced"
module_title: "RAP Advanced Features"
tags: ["rap actions", "instance action", "static action", "factory action", "abap rap"]
prev_slug: "rap-validations-determinations"
next_slug: "rap-draft"
---

# Actions — Static, Instance, and Factory Actions

## What You'll Learn
- What actions are and how the three kinds differ
- Instance actions with a result, and actions with an input parameter
- Factory actions that create new instances, including correct `%cid` mapping
- Static actions that aren't tied to a record
- Exposing actions in the projection and showing them as buttons

## What Are Actions?

Actions are operations beyond create, update and delete. Fiori shows them as buttons. TechMart needs:

| Requirement | Kind of action |
|---|---|
| Approve an order (New → Approved) | Instance action |
| Reject an order with a reason | Instance action with a parameter |
| Copy an order, items included | Factory action |
| Report how many orders are still New | Static action |

SAP's BDL cheat sheet lists all variants and their additions ([RAP BDL cheat sheet, "Actions"](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/36_RAP_Behavior_Definition_Language.md)). The code below follows the patterns in SAP's action demo BO `ZR_DEMO_ABAP98` ([cheat-sheet `rap` branch](https://github.com/SAP-samples/abap-cheat-sheets/tree/rap)).

## Declaring the Actions

Add to the `SalesOrder` entity in the BDEF:

```
  action approve result [1] $self;
  action rejectOrder parameter ZA_TM_RejectParams result [1] $self;
  factory action copyOrder [1];
  static action generateReport;
```

The parameter of `rejectOrder` is a CDS **abstract entity**: a structure with no data of its own.

```sql
@EndUserText.label: 'Rejection reason'
define abstract entity ZA_TM_RejectParams
{
  Reason : abap.char(200);
}
```

The ADT quick fix generates these handler definitions in `lhc_salesorder`:

```abap
METHODS approve FOR MODIFY
  IMPORTING keys FOR ACTION SalesOrder~approve RESULT result.
METHODS rejectOrder FOR MODIFY
  IMPORTING keys FOR ACTION SalesOrder~rejectOrder RESULT result.
METHODS copyOrder FOR MODIFY
  IMPORTING keys FOR ACTION SalesOrder~copyOrder.
METHODS generateReport FOR MODIFY
  IMPORTING keys FOR ACTION SalesOrder~generateReport.
```

## Instance Action: Approve

`result [1] $self` means the action returns the changed instance, so the Fiori page refreshes.

```abap
METHOD approve.
  READ ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder
      FIELDS ( OrderId Status ) WITH CORRESPONDING #( keys )
    RESULT DATA(orders)
    FAILED failed.

  LOOP AT orders INTO DATA(order) WHERE Status <> 'N'.
    APPEND VALUE #( %tky = order-%tky  %action-approve = if_abap_behv=>mk-on ) TO failed-salesorder.
    APPEND VALUE #( %tky = order-%tky
                    %msg = new_message_with_text(
                             severity = if_abap_behv_message=>severity-error
                             text     = |Order { order-OrderId } can't be approved: status is not New| ) )
           TO reported-salesorder.
  ENDLOOP.

  DATA(to_approve) = orders.
  DELETE to_approve WHERE Status <> 'N'.
  CHECK to_approve IS NOT INITIAL.

  MODIFY ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder
      UPDATE FIELDS ( Status )
      WITH VALUE #( FOR o IN to_approve ( %tky = o-%tky  Status = 'A' ) ).

  " Return the changed instances
  READ ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder
      ALL FIELDS WITH CORRESPONDING #( to_approve )
    RESULT DATA(approved).

  result = VALUE #( FOR a IN approved ( %tky = a-%tky  %param = a ) ).
ENDMETHOD.
```

The method gets a **table** of keys, because a user can select several rows. Every key ends up either in `result` or in `failed`. In Lesson 22, feature control hides the button for orders that aren't New, so the error branch becomes a safety net rather than the normal path.

## Instance Action With a Parameter: Reject

Each key carries its own parameter in `%param`. Don't read only `keys[ 1 ]`.

```abap
METHOD rejectOrder.
  MODIFY ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder
      UPDATE FIELDS ( Status )
      WITH VALUE #( FOR k IN keys ( %tky = k-%tky  Status = 'X' ) )
    FAILED failed
    REPORTED reported.

  LOOP AT keys INTO DATA(key).
    APPEND VALUE #( %tky = key-%tky
                    %msg = new_message_with_text(
                             severity = if_abap_behv_message=>severity-information
                             text     = |Order rejected: { key-%param-Reason }| ) ) TO reported-salesorder.
  ENDLOOP.

  READ ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder
      ALL FIELDS WITH CORRESPONDING #( keys )
    RESULT DATA(rejected).

  result = VALUE #( FOR r IN rejected ( %tky = r-%tky  %param = r ) ).
ENDMETHOD.
```

The BO has no field to store the reason yet; Practice 2 adds one. Fiori shows a small dialog for the `Reason` field automatically, because the action has a parameter.

## Factory Action: Copy an Order

A factory action creates new instances. Its contract is strict: for every key you receive, the new instance must be created with **that key's `%cid`**, and `mapped` must contain it. A fixed `%cid = 'copy_1'` with only `keys[ 1 ]` breaks as soon as two orders are copied at once.

```abap
METHOD copyOrder.
  DATA orders_new TYPE TABLE FOR CREATE ZI_TM_SalesOrder.
  DATA items_new  TYPE TABLE FOR CREATE ZI_TM_SalesOrder\_Items.

  READ ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder
      FIELDS ( CustomerId Currency ) WITH CORRESPONDING #( keys )
    RESULT DATA(sources)
    FAILED failed.

  READ ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder BY \_Items
      FIELDS ( OrderUUID ProductId Quantity Price Currency ) WITH CORRESPONDING #( keys )
    RESULT DATA(source_items).

  LOOP AT keys INTO DATA(key).
    READ TABLE sources INTO DATA(source) WITH KEY id COMPONENTS %tky = key-%tky.
    CHECK sy-subrc = 0.

    APPEND VALUE #( %cid       = key-%cid
                    %is_draft  = key-%param-%is_draft   " the consumer decides: draft or active copy
                    CustomerId = source-CustomerId
                    Currency   = source-Currency
                    Status     = 'N'
                    OrderDate  = cl_abap_context_info=>get_system_date( ) ) TO orders_new.

    APPEND VALUE #( %cid_ref  = key-%cid
                    %is_draft = key-%param-%is_draft
                    %target   = VALUE #( FOR item IN source_items INDEX INTO i
                                         WHERE ( OrderUUID = source-OrderUUID AND %is_draft = source-%is_draft )
                                         ( %cid      = |{ key-%cid }_{ i }|
                                           %is_draft = key-%param-%is_draft
                                           ProductId = item-ProductId
                                           Quantity  = item-Quantity
                                           Price     = item-Price
                                           Currency  = item-Currency ) ) ) TO items_new.
  ENDLOOP.

  MODIFY ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder
      CREATE FIELDS ( CustomerId Currency Status OrderDate ) WITH orders_new
      CREATE BY \_Items FIELDS ( ProductId Quantity Price Currency ) WITH items_new
    MAPPED DATA(mapped_create).

  mapped-salesorder = mapped_create-salesorder.
ENDMETHOD.
```

Why the details matter:

- `%cid = key-%cid` connects the new order to the request, so the consumer (and Fiori, which navigates to the copy) can find it in `mapped`.
- The item `%cid` values only need to be unique within the request. `INDEX INTO i` gives each item a number.
- `OrderId` and `TotalAmount` are left empty. The determinations from Lesson 19 fill them: the total on item create, the number at save.
- In a draft BO, a factory action's `%param` includes `%is_draft`, so the consumer decides whether the copy starts as a draft (`01`) or as an active instance (`00`). SAP's RAP100 copy action evaluates it the same way ([RAP100 Exercise 6](https://github.com/SAP-samples/abap-platform-rap100/blob/main/exercises/ex06/README.md)). Fiori asks for a draft.

## Static Action: Generate a Report

A static action has no instance. `keys` holds only a `%cid` per call, and messages go to `reported-%other`, because no instance can carry them.

```abap
METHOD generateReport.
  SELECT COUNT( * ) FROM ztm_salesorder WHERE status = 'N' INTO @DATA(open_orders).

  APPEND new_message_with_text(
           severity = if_abap_behv_message=>severity-information
           text     = |{ open_orders } orders are waiting for approval| ) TO reported-%other.
ENDMETHOD.
```

Reading the database directly is fine here: it only reads active data and changes nothing. If the count had to include drafts, you'd read through EML instead.

## Exposing the Actions

Actions declared in the base BDEF are invisible to the app until the projection behavior exposes them. Every kind of action, static included, is exposed with `use action` ([BDL cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/36_RAP_Behavior_Definition_Language.md); SAP's demo projection `ZC_DEMO_ABAP98` exposes its static action `count` the same way).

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
```

The draft actions come from Lesson 14 and are explained in Lesson 21. The `ZC_TM_SalesOrderItem` block stays as in Lesson 14.

To show the buttons, add `#FOR_ACTION` entries to the `@UI.lineItem` (list) and `@UI.identification` (object page) annotations in the metadata extension of `ZC_TM_SalesOrder`, on any field:

```sql
  @UI.lineItem: [ { position: 10 },
                  { type: #FOR_ACTION, dataAction: 'approve',     label: 'Approve' },
                  { type: #FOR_ACTION, dataAction: 'rejectOrder', label: 'Reject' },
                  { type: #FOR_ACTION, dataAction: 'copyOrder',   label: 'Copy' } ]
  @UI.identification: [ { position: 10 },
                        { type: #FOR_ACTION, dataAction: 'approve', label: 'Approve' } ]
  OrderId;
```

## Common Mistakes

- **Processing only `keys[ 1 ]`.** Every action handler gets a table. Loop over it.
- **Fixed `%cid` in a factory action.** Use each key's `%cid` and pass `mapped` back.
- **Declaring `result` and not filling it.** The UI then doesn't refresh the instance.
- **Writing `use static action`.** That isn't projection syntax; it's `use action` for every action.
- **Business checks only in the action.** If an order must never be approved twice, also hide the button (Lesson 22). If data must be consistent whatever path changed it, use a validation.

## Practice

1. Add an instance action `markInProcess` that moves Approved orders (A) to In Process (P) and returns them. Give the BDEF line, the projection line, and the method.

<details><summary>Show answer</summary>

BDEF: `action markInProcess result [1] $self;`
Projection: `use action markInProcess;`

```abap
METHODS markInProcess FOR MODIFY
  IMPORTING keys FOR ACTION SalesOrder~markInProcess RESULT result.

METHOD markInProcess.
  READ ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder
      FIELDS ( Status ) WITH CORRESPONDING #( keys )
    RESULT DATA(orders)
    FAILED failed.

  DATA(to_change) = orders.
  DELETE to_change WHERE Status <> 'A'.

  LOOP AT orders INTO DATA(order) WHERE Status <> 'A'.
    APPEND VALUE #( %tky = order-%tky  %action-markInProcess = if_abap_behv=>mk-on ) TO failed-salesorder.
  ENDLOOP.
  CHECK to_change IS NOT INITIAL.

  MODIFY ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder
      UPDATE FIELDS ( Status )
      WITH VALUE #( FOR o IN to_change ( %tky = o-%tky  Status = 'P' ) ).

  READ ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder ALL FIELDS WITH CORRESPONDING #( to_change )
    RESULT DATA(changed).
  result = VALUE #( FOR c IN changed ( %tky = c-%tky  %param = c ) ).
ENDMETHOD.
```

</details>

2. Store the rejection reason. Assume a new field `RejectReason` (`abap.char(200)`) has been added to the table, the CDS views, the draft table and the BDEF mapping. What changes in `rejectOrder`?

<details><summary>Show answer</summary>

Make the field read-only in the BDEF (`field ( readonly ) RejectReason;`), because only the action sets it. Then update it together with the status:

```abap
MODIFY ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
  ENTITY SalesOrder
    UPDATE FIELDS ( Status RejectReason )
    WITH VALUE #( FOR k IN keys ( %tky         = k-%tky
                                  Status       = 'X'
                                  RejectReason = k-%param-Reason ) )
  FAILED failed
  REPORTED reported.
```

Read-only applies to consumers; `IN LOCAL MODE` lets the BO itself change the field.

</details>

3. A user selects two orders and presses Copy. What does `keys` contain, and what must `mapped-salesorder` contain afterwards?

<details><summary>Show answer</summary>

`keys` has two rows. Each has the `%tky` of a source order, a `%cid` chosen by the consumer, and `%param-%is_draft`. Afterwards `mapped-salesorder` must have two rows, each with one of those `%cid` values and the `%tky` of the new order. Because `copyOrder` creates each order with `%cid = key-%cid` and passes `mapped_create-salesorder` back, that's exactly what happens.

</details>

## Key Takeaways

- Instance actions work on selected records; static actions have none; factory actions create new instances.
- Handle every key, fill `result` when the BDEF declares one, and report failures per instance.
- Factory actions create each instance with the key's `%cid` and return it in `mapped`.
- Expose every action in the projection with `use action`, and add `#FOR_ACTION` UI annotations for the buttons.

## Next Lesson

TechMart's users want to save half-finished orders and come back later. In Lesson 21 we look at **draft handling** in detail: the draft table, the draft actions and Prepare.
