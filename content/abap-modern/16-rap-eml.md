---
title: "Entity Manipulation Language (EML) — CRUD Operations in Code"
description: "Use EML to read, create, update and delete TechMart's draft-enabled Sales Order BO from ABAP: %tky and %is_draft, %cid for new instances, COMMIT ENTITIES, and IN LOCAL MODE in handlers."
order: 16
module: "rap-fundamentals"
module_title: "RAP Fundamentals"
tags: ["eml", "entity manipulation language", "rap crud", "read entities", "modify entities"]
prev_slug: "rap-service-definition-binding"
next_slug: "rap-unmanaged-bo"
---

# Entity Manipulation Language (EML)

## What You'll Learn
- What EML is and when you need it instead of the Fiori app
- `READ ENTITIES`, including reading by association
- `MODIFY ENTITIES` for create (with `%cid`), update and delete
- Why a draft-enabled BO wants `%tky` and `%is_draft`, not `%key`
- `COMMIT ENTITIES`, the response parameters, and checking `sy-subrc`
- What `IN LOCAL MODE` does inside behavior implementations

## What Is EML?

EML is the part of the ABAP language for working with RAP business objects. ABAP SQL reads and writes tables; EML reads and changes *business objects*. The difference matters: EML goes through the BO, so its determinations, validations, authorization, feature control and locking all apply. An `UPDATE ztm_salesorder` in ABAP SQL skips every one of them.

You use EML in background jobs, in integrations, in tests (Lesson 23), and inside the BO's own handler methods.

All examples run against `ZI_TM_SalesOrder` from Lesson 14, with the entity aliases `SalesOrder` and `SalesOrderItem`.

## Keys in a Draft BO: %tky, %key, %is_draft

TechMart's BO is `with draft`, so every order can exist twice: as an active instance and as a draft. Two component groups identify an instance:

- `%key`: the primary key fields (here `OrderUUID`).
- `%tky`, the *transactional key*: `%key` plus the draft indicator `%is_draft`.

SAP recommends using `%tky` instead of `%key` wherever possible. In a draft BO it's the only way to say *which* instance you mean, and in a non-draft BO it keeps your code ready for a later switch to draft ([EML cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/08_EML_ABAP_for_RAP.md)). `%is_draft = if_abap_behv=>mk-off` (`'00'`) means the active instance, `if_abap_behv=>mk-on` (`'01'`) the draft. Left initial, it means active.

## A Complete EML Program

Create a class and run it with **F9**. Each step is explained below.

```abap
CLASS zcl_tm_eml_demo DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
ENDCLASS.

CLASS zcl_tm_eml_demo IMPLEMENTATION.
  METHOD if_oo_adt_classrun~main.

    " 1. CREATE an active order with two items in one request
    MODIFY ENTITIES OF zi_tm_salesorder
      ENTITY SalesOrder
        CREATE FIELDS ( CustomerId OrderDate Status Currency )
        WITH VALUE #( ( %cid       = 'order_1'
                        CustomerId = 'C003'
                        OrderDate  = cl_abap_context_info=>get_system_date( )
                        Status     = 'N'
                        Currency   = 'USD' ) )
        CREATE BY \_Items FIELDS ( ProductId Quantity Price Currency )
        WITH VALUE #( ( %cid_ref = 'order_1'
                        %target  = VALUE #(
                          ( %cid = 'item_1' ProductId = 'WIDGET-A' Quantity = 2
                            Price = '49.99' Currency = 'USD' )
                          ( %cid = 'item_2' ProductId = 'WIDGET-B' Quantity = 3
                            Price = '29.99' Currency = 'USD' ) ) ) )
      MAPPED DATA(mapped)
      FAILED DATA(failed)
      REPORTED DATA(reported).

    IF failed IS NOT INITIAL.
      out->write( |Create failed: { failed-salesorder[ 1 ]-%fail-cause }| ).
      RETURN.
    ENDIF.

    COMMIT ENTITIES
      RESPONSE OF zi_tm_salesorder
        FAILED DATA(commit_failed)
        REPORTED DATA(commit_reported).
    IF sy-subrc <> 0.
      out->write( |Commit failed| ).
      RETURN.
    ENDIF.

    DATA(order_uuid) = mapped-salesorder[ 1 ]-OrderUUID.
    out->write( |Created order { order_uuid } with { lines( mapped-salesorderitem ) } items| ).

    " 2. READ the order and its items
    READ ENTITIES OF zi_tm_salesorder
      ENTITY SalesOrder
        FIELDS ( CustomerId Status Currency )
        WITH VALUE #( ( %tky-OrderUUID = order_uuid
                        %tky-%is_draft = if_abap_behv=>mk-off ) )
        RESULT DATA(orders)
      ENTITY SalesOrder BY \_Items
        FIELDS ( ProductId Quantity Price )
        WITH VALUE #( ( %tky-OrderUUID = order_uuid
                        %tky-%is_draft = if_abap_behv=>mk-off ) )
        RESULT DATA(items)
      FAILED DATA(read_failed).

    out->write( orders ).
    out->write( items ).

    " 3. UPDATE the status
    MODIFY ENTITIES OF zi_tm_salesorder
      ENTITY SalesOrder
        UPDATE FIELDS ( Status )
        WITH VALUE #( ( %tky-OrderUUID = order_uuid
                        %tky-%is_draft = if_abap_behv=>mk-off
                        Status         = 'P' ) )
      FAILED failed
      REPORTED reported.
    COMMIT ENTITIES.
    out->write( |Update: sy-subrc = { sy-subrc }| ).

    " 4. DELETE the order; its items go with it
    MODIFY ENTITIES OF zi_tm_salesorder
      ENTITY SalesOrder
        DELETE FROM VALUE #( ( %tky-OrderUUID = order_uuid
                               %tky-%is_draft = if_abap_behv=>mk-off ) )
      FAILED failed
      REPORTED reported.
    COMMIT ENTITIES.
    out->write( |Delete: sy-subrc = { sy-subrc }| ).

  ENDMETHOD.
ENDCLASS.
```

The program follows the structure of SAP's RAP100 EML exercise class ([Exercise 9](https://github.com/SAP-samples/abap-platform-rap100/blob/main/exercises/ex09/README.md)), adapted to TechMart.

### Output (illustrative; not executed)

```
Created order 3F2A...C91 with 2 items
CUSTOMERID  STATUS  CURRENCY
C003        N       USD
PRODUCTID  QUANTITY  PRICE
WIDGET-A          2  49.99
WIDGET-B          3  29.99
Update: sy-subrc = 0
Delete: sy-subrc = 0
```

The UUID differs on every run. `out->write( )` prints every component of the result tables, including `%IS_DRAFT`, the key and the fields that weren't read (left initial); the block above shows only the fields read. `TotalAmount` of the new order is still 0: nothing calculates it yet. Lesson 19 adds the determination.

## Step by Step

### CREATE with %cid

A new instance has no key yet; the UUID is assigned during the request. `%cid` (content ID) is a temporary name for it within the request, and `%cid_ref` lets the child creation refer to the parent before its key exists. `%target` holds the child instances. Without `%is_draft`, EML creates **active** instances.

`CREATE BY \_Items` works because the BDEF declares `association _Items { create; with draft; }`. The items are created only because the request contains them: this is a deep create that *you* ask for.

### MAPPED, FAILED, REPORTED

| Parameter | Contains |
|---|---|
| `MAPPED` | Instances created in this request, with `%cid` and their key, so you can find the generated UUID |
| `FAILED` | Instances that couldn't be processed, with `%fail-cause` (for example not found, locked, unauthorized) |
| `REPORTED` | Messages for those instances, and global messages |

Always check `FAILED`. An EML statement does not raise an exception when an instance fails.

### READ ENTITIES

`FIELDS ( ... )` reads selected fields, `ALL FIELDS` reads all. `BY \_Items` reads the children of the given parents. The input table contains *parent* keys, the result contains items.

### COMMIT ENTITIES

Until you commit, all changes sit in the **transactional buffer**. `COMMIT ENTITIES` triggers the save sequence (determinations and validations on save, then the database write) and includes `COMMIT WORK`. It sets `sy-subrc`: if the early save phase fails, for example a validation rejects the data, you get `sy-subrc = 4` and the data is not saved. Check it. The short form `COMMIT ENTITIES.` is fine when you don't need the responses.

In a Fiori or OData scenario the RAP runtime commits for you. Inside behavior implementations `COMMIT ENTITIES` "cannot be used" at all ([EML cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/08_EML_ABAP_for_RAP.md)).

### Drafts from EML

Set `%is_draft = if_abap_behv=>mk-on` to create or change a draft instead. A draft becomes active only through the draft action `Activate`, followed by a commit:

```abap
MODIFY ENTITIES OF zi_tm_salesorder
  ENTITY SalesOrder
    EXECUTE Activate FROM VALUE #( ( %cid = 'activate_1'
                                     %key-OrderUUID = draft_uuid ) )
  MAPPED DATA(act_mapped)
  FAILED DATA(act_failed)
  REPORTED DATA(act_reported).
COMMIT ENTITIES.
```

`draft_uuid` is the key of a draft you created before. Activate copies the draft to the active buffer and runs `Prepare`; the commit then saves it ([RAP100 Exercise 9](https://github.com/SAP-samples/abap-platform-rap100/blob/main/exercises/ex09/README.md)).

## EML Inside Behavior Implementations

Validations, determinations and actions (Module 4) use EML on their own BO with `IN LOCAL MODE`:

```abap
" Inside a handler method, for example a validation
READ ENTITIES OF zi_tm_salesorder IN LOCAL MODE
  ENTITY SalesOrder
    FIELDS ( CustomerId Status )
    WITH CORRESPONDING #( keys )
  RESULT DATA(orders).
```

`IN LOCAL MODE` suppresses **feature control, authorization checks and prechecks** for this statement ([EML cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/08_EML_ABAP_for_RAP.md)). The reason is not loops; it's that the BO's own logic must be able to do things a consumer may not. Example: `Status` will be read-only for users (Lesson 22), yet the `approve` action (Lesson 20) must change it. Without `IN LOCAL MODE`, the action's own `MODIFY` would be rejected by the read-only rule.

`WITH CORRESPONDING #( keys )` passes on the `%tky` of the instances the handler was called for, so draft and active instances are handled correctly without extra code.

## Common Mistakes

- **`%key` in a draft BO.** It has no draft indicator. Use `%tky` (and set `%is_draft` when you build keys yourself).
- **`COMMIT ENTITIES` in a handler.** Not allowed; the runtime owns the transaction.
- **Not checking `FAILED` and `sy-subrc`.** EML does not raise exceptions for failed instances.
- **Mixing EML with ABAP SQL writes on the BO's tables.** SQL bypasses validations, determinations, locks and ETags.
- **Forgetting `IN LOCAL MODE` in handlers** when the logic must change fields that are read-only for consumers.

## Practice

**1.** Write the EML to change the quantity of every item of an order (`order_uuid`, active) to 10, and commit. Read the items first.

<details><summary>Show answer</summary>

```abap
READ ENTITIES OF zi_tm_salesorder
  ENTITY SalesOrder BY \_Items
    FIELDS ( Quantity )
    WITH VALUE #( ( %tky-OrderUUID = order_uuid
                    %tky-%is_draft = if_abap_behv=>mk-off ) )
    RESULT DATA(items).

MODIFY ENTITIES OF zi_tm_salesorder
  ENTITY SalesOrderItem
    UPDATE FIELDS ( Quantity )
    WITH VALUE #( FOR item IN items
                  ( %tky = item-%tky  Quantity = 10 ) )
  FAILED DATA(failed)
  REPORTED DATA(reported).

IF failed IS INITIAL.
  COMMIT ENTITIES.
ENDIF.
```

The result rows of the read carry each item's `%tky`, so they can be passed straight to the update.

</details>

**2.** Add a third item to an existing active order with `CREATE BY \_Items`. What do you use instead of `%cid_ref`?

<details><summary>Show answer</summary>

The parent already has a key, so you pass its `%tky`:

```abap
MODIFY ENTITIES OF zi_tm_salesorder
  ENTITY SalesOrder
    CREATE BY \_Items FIELDS ( ProductId Quantity Price Currency )
    WITH VALUE #( ( %tky-OrderUUID = order_uuid
                    %tky-%is_draft = if_abap_behv=>mk-off
                    %target = VALUE #( ( %cid = 'item_3' ProductId = 'GADGET-X'
                                         Quantity = 1 Price = '199.99'
                                         Currency = 'USD' ) ) ) )
  MAPPED DATA(mapped)
  FAILED DATA(failed)
  REPORTED DATA(reported).
COMMIT ENTITIES.
```

`%cid_ref` is only needed when the parent is created in the same request and has no key yet.

</details>

**3.** A consumer creates an order with EML, then calls `COMMIT ENTITIES`, and gets `sy-subrc = 4`. `FAILED` from the `MODIFY` was empty. What happened, and where do they find the reason?

<details><summary>Show answer</summary>

The `MODIFY` succeeded in the transactional buffer, but the save sequence rejected the data, typically a validation on save (Lesson 19). Nothing was written. The reason is in the commit's responses: `COMMIT ENTITIES RESPONSE OF zi_tm_salesorder FAILED DATA(commit_failed) REPORTED DATA(commit_reported)`, with the messages in `commit_reported-salesorder`.

</details>

## Next Lesson

Managed RAP is ideal when you start fresh. TechMart also has legacy order code that still works. In Lesson 17 we look at **unmanaged RAP**, and at the managed variants with an unmanaged or additional save, to bring existing persistence under a RAP service.
