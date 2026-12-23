---
title: "Unmanaged RAP — When You Need Full Control"
description: "Learn when and how to use unmanaged RAP: handler methods for every operation, your own transactional buffer, the saver's save method, and the managed-with-unmanaged-save middle option."
order: 17
module: "rap-fundamentals"
module_title: "RAP Fundamentals"
tags: ["rap unmanaged", "legacy integration", "transactional buffer", "unmanaged save", "abap rap"]
prev_slug: "rap-eml"
next_slug: "rap-query-implementation"
---

# Unmanaged RAP — When You Need Full Control

## What You'll Learn
- What "unmanaged" really means: you provide the transactional buffer and every operation
- The handler methods an unmanaged BO must implement (create, update, delete, read, lock)
- The saver class and its methods (`finalize`, `check_before_save`, `save`, `cleanup`)
- The middle option most legacy projects use: **managed with unmanaged save**
- Why a BAPI that does its own `COMMIT WORK` can't run inside the save sequence

## When to Use Unmanaged

In Lesson 14 the managed framework did all the work: it kept changed instances in memory (the **transactional buffer**), locked them, and wrote them to `ztm_salesorder` at the end. In an unmanaged BO none of that comes for free. SAP's cheat sheet says the unmanaged provider "must supply everything": the buffer and the implementation of every operation ([RAP BDL cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/36_RAP_Behavior_Definition_Language.md)).

So why choose it? Because TechMart already has code that owns some data. Before the S/4HANA move, orders from the old web shop were written to a table `ztm_legacy_ord` by programs that other systems still call. TechMart wants a Fiori app on top of those orders, but the table and its rules stay as they are. Unmanaged RAP plugs that existing logic into the RAP runtime, so Fiori, OData and EML work as usual.

For a brand-new app with no legacy code, stay with managed. You write far less code.

## The Data Model

The legacy table uses the order number as its key, so this BO uses **external numbering**: the consumer sends the key on create.

```abap
@EndUserText.label : 'TechMart legacy web-shop orders'
@AbapCatalog.enhancement.category : #NOT_EXTENSIBLE
@AbapCatalog.tableCategory : #TRANSPARENT
@AbapCatalog.deliveryClass : #A
@AbapCatalog.dataMaintenance : #RESTRICTED
define table ztm_legacy_ord {
  key client   : abap.clnt not null;
  key order_id : abap.numc(10) not null;
  customer_id  : abap.char(10);
  order_date   : abap.dats;
  status       : abap.char(1);
  @Semantics.amount.currencyCode : 'ztm_legacy_ord.currency'
  amount       : abap.curr(15,2);
  currency     : abap.cuky;
}
```

```sql
@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'TechMart Legacy Order'
define root view entity ZI_TM_LegacyOrder
  as select from ztm_legacy_ord
{
  key order_id    as OrderId,
      customer_id as CustomerId,
      order_date  as OrderDate,
      status      as Status,
      @Semantics.amount.currencyCode: 'Currency'
      amount      as Amount,
      currency    as Currency
}
```

Also create a lock object `EZTM_LEGACY_ORD` on `ztm_legacy_ord` in ADT. The lock handler below uses it.

> **Shared trial system?** Replace `TM` with your two-character code in every object name (for example `ZI_K7_LegacyOrder`, `zk7_legacy_ord`, `EZK7_LEGACY_ORD`), as Lesson 3 explains. Otherwise activation fails because someone else already owns the name.

## The Behavior Definition

This follows the structure of SAP's unmanaged demo BO `ZR_DEMO_ABAP97` in the [cheat-sheet repository's `rap` branch](https://github.com/SAP-samples/abap-cheat-sheets/tree/rap):

```
unmanaged implementation in class zbp_i_tm_legacyorder unique;
strict ( 2 );

define behavior for ZI_TM_LegacyOrder alias LegacyOrder
lock master
authorization master ( none )
{
  create;
  update;
  delete;

  field ( mandatory : create, readonly : update ) OrderId;
  field ( mandatory ) CustomerId, Currency;

  mapping for ztm_legacy_ord corresponding
  {
    OrderId    = order_id;
    CustomerId = customer_id;
    OrderDate  = order_date;
    Status     = status;
    Amount     = amount;
    Currency   = currency;
  }
}
```

Compare this with Lesson 14. There's no `persistent table` (that clause exists only for managed BOs), no `numbering : managed`, and no draft. `authorization master ( none )` keeps the example short. A real app would use `( global )` and implement the check, as Lesson 22 shows.

## The Transactional Buffer

The buffer is just data you own. SAP's demo uses a local class with a static internal table and a flag per row saying what should happen to it at save time. Put this in the **Local Types** tab of `zbp_i_tm_legacyorder`:

```abap
CLASS lcl_buffer DEFINITION.
  PUBLIC SECTION.
    TYPES: BEGIN OF ENUM ty_operation,
             create,
             update,
             delete,
           END OF ENUM ty_operation.

    TYPES: BEGIN OF ty_buffer.
             INCLUDE TYPE ztm_legacy_ord AS data.
    TYPES:   flag TYPE ty_operation,
           END OF ty_buffer.

    TYPES tt_buffer TYPE SORTED TABLE OF ty_buffer WITH UNIQUE KEY order_id.
    TYPES tt_keys   TYPE TABLE OF ztm_legacy_ord-order_id WITH EMPTY KEY.

    CLASS-DATA orders TYPE tt_buffer.
    CLASS-METHODS load IMPORTING keys TYPE tt_keys.
ENDCLASS.

CLASS lcl_buffer IMPLEMENTATION.
  METHOD load.
    " Bring rows that aren't buffered yet in from the database
    SELECT * FROM ztm_legacy_ord
      WHERE EXISTS ( SELECT 'X' FROM @keys AS k WHERE order_id = k~table_line )
      INTO TABLE @DATA(db_rows).

    LOOP AT db_rows ASSIGNING FIELD-SYMBOL(<row>).
      INSERT VALUE #( data = <row> flag = lcl_buffer=>update ) INTO TABLE orders.
    ENDLOOP.
  ENDMETHOD.
ENDCLASS.
```

`INSERT ... INTO TABLE` on a sorted table with a unique key skips rows that are already buffered, so calling `load` twice is harmless. Rows loaded from the database are flagged `update`. That means `save` writes them back even if nobody touched them, which is wasteful. Practice 2 fixes it.

## The Handler Methods

In an unmanaged BO you implement **every** operation, read and lock included. There's no `read` keyword in the BDEF, yet the read handler is required.

```abap
CLASS lhc_legacyorder DEFINITION INHERITING FROM cl_abap_behavior_handler.
  PRIVATE SECTION.
    METHODS create FOR MODIFY IMPORTING entities FOR CREATE LegacyOrder.
    METHODS update FOR MODIFY IMPORTING entities FOR UPDATE LegacyOrder.
    METHODS delete FOR MODIFY IMPORTING keys FOR DELETE LegacyOrder.
    METHODS read   FOR READ   IMPORTING keys FOR READ LegacyOrder RESULT result.
    METHODS lock   FOR LOCK   IMPORTING keys FOR LOCK LegacyOrder.
ENDCLASS.

CLASS lhc_legacyorder IMPLEMENTATION.

  METHOD create.
    lcl_buffer=>load( VALUE #( FOR e IN entities ( e-OrderId ) ) ).

    LOOP AT entities ASSIGNING FIELD-SYMBOL(<new>).
      IF line_exists( lcl_buffer=>orders[ order_id = <new>-OrderId ] ).
        " Key already taken (in the database or earlier in this transaction)
        APPEND VALUE #( %cid = <new>-%cid  %key = <new>-%key
                        %create = if_abap_behv=>mk-on
                        %fail-cause = if_abap_behv=>cause-unspecific ) TO failed-legacyorder.
        APPEND VALUE #( %cid = <new>-%cid  %key = <new>-%key
                        %msg = new_message_with_text(
                                 severity = if_abap_behv_message=>severity-error
                                 text     = |Order { <new>-OrderId } already exists| ) ) TO reported-legacyorder.
        CONTINUE.
      ENDIF.

      INSERT VALUE #( data-order_id    = <new>-OrderId
                      data-customer_id = <new>-CustomerId
                      data-order_date  = <new>-OrderDate
                      data-status      = COND #( WHEN <new>-Status IS INITIAL THEN 'N' ELSE <new>-Status )
                      data-amount      = <new>-Amount
                      data-currency    = <new>-Currency
                      flag             = lcl_buffer=>create ) INTO TABLE lcl_buffer=>orders.

      INSERT VALUE #( %cid = <new>-%cid  %key = <new>-%key ) INTO TABLE mapped-legacyorder.
    ENDLOOP.
  ENDMETHOD.

  METHOD update.
    lcl_buffer=>load( VALUE #( FOR e IN entities ( e-OrderId ) ) ).

    LOOP AT entities ASSIGNING FIELD-SYMBOL(<chg>).
      READ TABLE lcl_buffer=>orders ASSIGNING FIELD-SYMBOL(<buf>)
        WITH TABLE KEY order_id = <chg>-OrderId.
      IF sy-subrc <> 0 OR <buf>-flag = lcl_buffer=>delete.
        APPEND VALUE #( %tky = <chg>-%tky  %update = if_abap_behv=>mk-on
                        %fail-cause = if_abap_behv=>cause-not_found ) TO failed-legacyorder.
        CONTINUE.
      ENDIF.

      " %control tells you which fields the consumer actually sent
      IF <chg>-%control-CustomerId = if_abap_behv=>mk-on. <buf>-customer_id = <chg>-CustomerId. ENDIF.
      IF <chg>-%control-OrderDate  = if_abap_behv=>mk-on. <buf>-order_date  = <chg>-OrderDate.  ENDIF.
      IF <chg>-%control-Status     = if_abap_behv=>mk-on. <buf>-status      = <chg>-Status.     ENDIF.
      IF <chg>-%control-Amount     = if_abap_behv=>mk-on. <buf>-amount      = <chg>-Amount.     ENDIF.
      IF <chg>-%control-Currency   = if_abap_behv=>mk-on. <buf>-currency    = <chg>-Currency.   ENDIF.

      IF <buf>-flag <> lcl_buffer=>create.
        <buf>-flag = lcl_buffer=>update.
      ENDIF.
    ENDLOOP.
  ENDMETHOD.

  METHOD delete.
    lcl_buffer=>load( VALUE #( FOR k IN keys ( k-OrderId ) ) ).

    LOOP AT keys ASSIGNING FIELD-SYMBOL(<del>).
      READ TABLE lcl_buffer=>orders ASSIGNING FIELD-SYMBOL(<buf>)
        WITH TABLE KEY order_id = <del>-OrderId.
      IF sy-subrc = 0 AND <buf>-flag <> lcl_buffer=>delete.
        <buf>-flag = lcl_buffer=>delete.
      ELSE.
        APPEND VALUE #( %tky = <del>-%tky  %delete = if_abap_behv=>mk-on
                        %fail-cause = if_abap_behv=>cause-not_found ) TO failed-legacyorder.
      ENDIF.
    ENDLOOP.
  ENDMETHOD.

  METHOD read.
    lcl_buffer=>load( VALUE #( FOR k IN keys ( k-OrderId ) ) ).

    LOOP AT keys ASSIGNING FIELD-SYMBOL(<key>).
      READ TABLE lcl_buffer=>orders ASSIGNING FIELD-SYMBOL(<buf>)
        WITH TABLE KEY order_id = <key>-OrderId.
      IF sy-subrc = 0 AND <buf>-flag <> lcl_buffer=>delete.
        APPEND VALUE #( %tky       = <key>-%tky
                        CustomerId = <buf>-customer_id
                        OrderDate  = <buf>-order_date
                        Status     = <buf>-status
                        Amount     = <buf>-amount
                        Currency   = <buf>-currency ) TO result.
      ELSE.
        APPEND VALUE #( %tky = <key>-%tky
                        %fail-cause = if_abap_behv=>cause-not_found ) TO failed-legacyorder.
      ENDIF.
    ENDLOOP.
  ENDMETHOD.

  METHOD lock.
    TRY.
        DATA(lock) = cl_abap_lock_object_factory=>get_instance( iv_name = 'EZTM_LEGACY_ORD' ).
      CATCH cx_abap_lock_failure.
        APPEND VALUE #( %fail-cause = if_abap_behv=>cause-unspecific ) TO failed-legacyorder.
        RETURN.
    ENDTRY.

    LOOP AT keys REFERENCE INTO DATA(key).
      TRY.
          lock->enqueue( it_parameter = VALUE #( ( name = 'ORDER_ID' value = REF #( key->OrderId ) ) ) ).
        CATCH cx_abap_foreign_lock.
          APPEND VALUE #( %key = key->%key
                          %fail-cause = if_abap_behv=>cause-locked ) TO failed-legacyorder.
        CATCH cx_abap_lock_failure.
          APPEND VALUE #( %key = key->%key
                          %fail-cause = if_abap_behv=>cause-unspecific ) TO failed-legacyorder.
      ENDTRY.
    ENDLOOP.
  ENDMETHOD.

ENDCLASS.
```

Every handler follows the same contract. It works only on the buffer, never on the database. It reports problems through `failed` (which instance, and why, in `%fail-cause`) and `reported` (the message). `mapped` tells the consumer which key belongs to which `%cid`.

## The Saver Class: Where the Database Is Touched

When the consumer commits (Fiori does this automatically; in EML you write `COMMIT ENTITIES`), RAP runs the **save sequence**. The early phase (`finalize`, `check_before_save`) can still reject the whole transaction and send it back to the user. Once it passes, the late phase (`save`) is the point of no return. SAP's EML cheat sheet lists database changes as allowed **only** in the late save phase ([EML cheat sheet, "Allowed/Forbidden Operations"](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/08_EML_ABAP_for_RAP.md)).

```abap
CLASS lsc_zi_tm_legacyorder DEFINITION INHERITING FROM cl_abap_behavior_saver.
  PROTECTED SECTION.
    METHODS finalize          REDEFINITION.
    METHODS check_before_save REDEFINITION.
    METHODS save              REDEFINITION.
    METHODS cleanup           REDEFINITION.
    METHODS cleanup_finalize  REDEFINITION.
ENDCLASS.

CLASS lsc_zi_tm_legacyorder IMPLEMENTATION.

  METHOD finalize.
    " Last chance to change buffered data. Nothing to derive in this example.
  ENDMETHOD.

  METHOD check_before_save.
    LOOP AT lcl_buffer=>orders ASSIGNING FIELD-SYMBOL(<o>) WHERE flag <> lcl_buffer=>delete.
      IF <o>-amount < 0.
        APPEND VALUE #( OrderId = <o>-order_id ) TO failed-legacyorder.
        APPEND VALUE #( OrderId = <o>-order_id
                        %msg = new_message_with_text(
                                 severity = if_abap_behv_message=>severity-error
                                 text     = |Order { <o>-order_id }: amount can't be negative| )
                        %element-Amount = if_abap_behv=>mk-on ) TO reported-legacyorder.
      ENDIF.
    ENDLOOP.
  ENDMETHOD.

  METHOD save.
    DATA rows TYPE STANDARD TABLE OF ztm_legacy_ord WITH EMPTY KEY.

    rows = VALUE #( FOR o IN lcl_buffer=>orders
                    WHERE ( flag = lcl_buffer=>create OR flag = lcl_buffer=>update )
                    ( o-data ) ).
    IF rows IS NOT INITIAL.
      MODIFY ztm_legacy_ord FROM TABLE @rows.
    ENDIF.

    rows = VALUE #( FOR o IN lcl_buffer=>orders WHERE ( flag = lcl_buffer=>delete ) ( o-data ) ).
    IF rows IS NOT INITIAL.
      DELETE ztm_legacy_ord FROM TABLE @rows.
    ENDIF.
  ENDMETHOD.

  METHOD cleanup.
    CLEAR lcl_buffer=>orders.
  ENDMETHOD.

  METHOD cleanup_finalize.
    CLEAR lcl_buffer=>orders.
  ENDMETHOD.

ENDCLASS.
```

There's no `COMMIT WORK` anywhere: RAP commits after `save`. An unmanaged saver implements `save`, not `save_modified`. `save_modified` belongs to the managed variants below.

## The Middle Option: Managed with Unmanaged Save

Often the only legacy part is the *write*. Buffering, draft and numbering can stay managed. For that case, SAP offers two saving options on a managed BO ([RAP BDL cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/36_RAP_Behavior_Definition_Language.md)):

- `managed with additional save`: RAP still saves to the persistent table, and your `save_modified` runs extra logic, such as change documents, an application log or business events.
- `managed with unmanaged save`: your `save_modified` replaces RAP's own database write. You can't specify `persistent table` in this case.

```
managed with unmanaged save with full data
  implementation in class zbp_i_tm_legacyorder_m unique;
strict ( 2 );

define behavior for ZI_TM_LegacyOrder alias LegacyOrder
lock master unmanaged
authorization master ( none )
{
  create;
  update;
  delete;
  field ( mandatory : create, readonly : update ) OrderId;

  mapping for ztm_legacy_ord corresponding
  {
    OrderId = order_id;  CustomerId = customer_id;  OrderDate = order_date;
    Status  = status;    Amount     = amount;       Currency  = currency;
  }
}
```

This BDEF is an **alternative** to the unmanaged one above, not an addition: a CDS root entity can have only one behavior definition. To try it, delete the unmanaged BDEF first, or build it on a copy of `ZI_TM_LegacyOrder`.

`lock master unmanaged` means you implement the `lock` handler yourself (the one above works unchanged). Without a persistent table, it's the safe choice.

```abap
CLASS lsc_zi_tm_legacyorder_m DEFINITION INHERITING FROM cl_abap_behavior_saver.
  PROTECTED SECTION.
    METHODS save_modified REDEFINITION.
ENDCLASS.

CLASS lsc_zi_tm_legacyorder_m IMPLEMENTATION.
  METHOD save_modified.
    DATA rows TYPE STANDARD TABLE OF ztm_legacy_ord WITH EMPTY KEY.

    " create, update and delete hold one table per entity alias
    IF create-legacyorder IS NOT INITIAL.
      rows = CORRESPONDING #( create-legacyorder MAPPING FROM ENTITY ).
      INSERT ztm_legacy_ord FROM TABLE @rows.
    ENDIF.
    IF update-legacyorder IS NOT INITIAL.
      rows = CORRESPONDING #( update-legacyorder MAPPING FROM ENTITY ).
      UPDATE ztm_legacy_ord FROM TABLE @rows.
    ENDIF.
    IF delete-legacyorder IS NOT INITIAL.
      rows = CORRESPONDING #( delete-legacyorder MAPPING FROM ENTITY ).
      DELETE ztm_legacy_ord FROM TABLE @rows.
    ENDIF.
  ENDMETHOD.
ENDCLASS.
```

`with full data` passes every field of each changed instance to `save_modified`. Without it you get only the keys and the changed fields, and a plain `UPDATE` would blank the rest. `MAPPING FROM ENTITY` uses the BDEF `mapping` block to turn `OrderId` into `order_id`.

This is the usual way to wrap legacy persistence. You keep RAP's buffer and draft, and replace only the final write.

## A Warning About BAPIs

Calling an existing order BAPI from the saver is tempting. Be careful with that. Many BAPIs and old function modules call `COMMIT WORK` themselves, or use update tasks in ways RAP can't control. RAP owns the transaction in handler and saver methods, so `COMMIT WORK` and `ROLLBACK WORK` aren't allowed there (same SAP cheat-sheet table). In ABAP Cloud you may also call only **released** APIs. So before you wrap anything, check two things: that it doesn't commit, and that it's released, or that you call it remotely through RFC.

## Managed vs Unmanaged: Decision Matrix

| Scenario | Choice |
|---|---|
| New application, own tables | Managed |
| Legacy code owns the write; everything else can be standard | Managed with unmanaged save |
| Standard save plus a log, change document or event | Managed with additional save |
| Legacy code owns buffering, locking and the write | Unmanaged |
| Draft needed | Managed (draft with unmanaged needs much more work) |

## Common Mistakes

- **Writing to the database in a handler method.** Handlers change only the buffer. Database changes belong in `save` (unmanaged) or `save_modified` (managed variants).
- **Forgetting `read` and `lock`.** An unmanaged BO has no generic read or lock. Without them, EML reads and Fiori edits fail.
- **Mixing up `save` and `save_modified`.** `save` is for unmanaged; `save_modified` is for managed with additional or unmanaged save.
- **Not clearing the buffer.** If `cleanup` doesn't clear your static table, the next transaction in the same session sees stale rows.

## Practice

1. Add an instance action `cancelOrder` that sets `Status` to `X` for the selected orders and returns them. Write the BDEF line and the handler method. It must work on the buffer only.

<details><summary>Show answer</summary>

BDEF, inside the `{ }` of `LegacyOrder`:

```
action cancelOrder result [1] $self;
```

Handler (the definition goes into `lhc_legacyorder`):

```abap
METHODS cancelOrder FOR MODIFY
  IMPORTING keys FOR ACTION LegacyOrder~cancelOrder RESULT result.

METHOD cancelOrder.
  lcl_buffer=>load( VALUE #( FOR k IN keys ( k-OrderId ) ) ).
  LOOP AT keys ASSIGNING FIELD-SYMBOL(<k>).
    READ TABLE lcl_buffer=>orders ASSIGNING FIELD-SYMBOL(<buf>)
      WITH TABLE KEY order_id = <k>-OrderId.
    IF sy-subrc <> 0 OR <buf>-flag = lcl_buffer=>delete.
      APPEND VALUE #( %tky = <k>-%tky  %fail-cause = if_abap_behv=>cause-not_found ) TO failed-legacyorder.
      CONTINUE.
    ENDIF.
    <buf>-status = 'X'.
    IF <buf>-flag <> lcl_buffer=>create.
      <buf>-flag = lcl_buffer=>update.
    ENDIF.
    APPEND VALUE #( %tky   = <k>-%tky
                    %param = VALUE #( OrderId    = <buf>-order_id
                                      CustomerId = <buf>-customer_id
                                      OrderDate  = <buf>-order_date
                                      Status     = <buf>-status
                                      Amount     = <buf>-amount
                                      Currency   = <buf>-currency ) ) TO result.
  ENDLOOP.
ENDMETHOD.
```

</details>

2. `save` currently rewrites rows that were only read. Change the buffer so that `load` marks rows as unchanged, and `save` writes only created or updated rows.

<details><summary>Show answer</summary>

Add a value to the enumeration and use it in `load`:

```abap
TYPES: BEGIN OF ENUM ty_operation,
         unchanged,
         create,
         update,
         delete,
       END OF ENUM ty_operation.

" in METHOD load:
INSERT VALUE #( data = <row> flag = lcl_buffer=>unchanged ) INTO TABLE orders.
```

`update` already sets the flag to `update` unless the row is `create`, so no other handler changes. `save` already filters on `create OR update`, so unchanged rows are now skipped.

</details>

3. Which saver method would you change, and how, so that an order without a customer is rejected while the user can still correct it?

<details><summary>Show answer</summary>

`check_before_save`. It runs in the early save phase, where a failure sends the transaction back to the interaction phase. Add this inside its loop:

```abap
IF <o>-customer_id IS INITIAL.
  APPEND VALUE #( OrderId = <o>-order_id ) TO failed-legacyorder.
  APPEND VALUE #( OrderId = <o>-order_id
                  %msg = new_message_with_text(
                           severity = if_abap_behv_message=>severity-error
                           text     = |Order { <o>-order_id }: customer is required| )
                  %element-CustomerId = if_abap_behv=>mk-on ) TO reported-legacyorder.
ENDIF.
```

An error found in `save` comes too late, because the late phase can't return to the user.

</details>

## Key Takeaways

- Unmanaged means you provide the transactional buffer and implement create, update, delete, read and lock yourself.
- Only the saver's `save` method writes to the database, and it never commits.
- For most legacy wrapping, **managed with unmanaged save** is simpler: RAP keeps the buffer and draft, and you replace the write in `save_modified`.
- Check that any legacy API you call is released and doesn't commit.

## Next Lesson

Not all data needs create, update and delete. In Lesson 18 we build a **custom query**: a read-only entity whose data comes from your own ABAP class.
