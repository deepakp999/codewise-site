---
title: "Feature Control and Authorization — Dynamic UI Behavior in RAP"
description: "Enable or disable operations, actions and fields per order with RAP instance and global feature control, and protect them with global and instance authorization, using the syntax SAP's BDL documents."
order: 22
module: "rap-advanced"
module_title: "RAP Advanced Features"
tags: ["rap feature control", "dynamic ui", "authorization", "field control", "abap rap"]
prev_slug: "rap-draft"
next_slug: "rap-testing-and-clean-core"
---

# Feature Control and Authorization

## What You'll Learn
- How to declare feature control per operation, action and field
- Implementing `get_instance_features` and `get_global_features`
- Implementing global and instance authorization with `AUTHORITY-CHECK`
- How feature control, authorization and validations divide the work

## Why Feature Control?

Without it, every button is always offered. A user can press Delete on an approved order, the BO rejects it, and the user sees an error for something the screen invited them to do. Feature control tells the UI in advance which operations make sense for each order, so the button is disabled instead.

Feature control is about the **state of the data** (this order is approved). Authorization is about the **user** (this person may not delete orders). You usually need both.

## Declaring Feature Control

Feature control isn't switched on with a separate statement. You add `features : instance` or `features : global` to each operation, action or field that should be dynamic ([RAP BDL cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/36_RAP_Behavior_Definition_Language.md)). There is no separate `instance features;` or `static features;` statement.

Change the root entity of the BDEF from Lessons 14 to 21 like this:

```
define behavior for ZI_TM_SalesOrder alias SalesOrder
persistent table ztm_salesorder
draft table ztm_so_d
etag master LocalLastChangedAt
lock master total etag LastChangedAt
authorization master ( global, instance )
{
  field ( numbering : managed, readonly ) OrderUUID;
  field ( readonly ) OrderId, TotalAmount, Status, CreatedBy, CreatedAt,
                     LocalLastChangedBy, LocalLastChangedAt, LastChangedAt;
  field ( features : instance ) CustomerId, Currency;

  create ( features : global );
  update ( features : instance );
  delete ( features : instance );
  draft action ( features : instance ) Edit;   // replaces Lesson 14's draft action Edit;

  action ( features : instance ) approve result [1] $self;
  action ( features : instance ) rejectOrder parameter ZA_TM_RejectParams result [1] $self;
  factory action copyOrder [1];
  static action generateReport;
  ...   // associations, validations, determinations, other draft actions and mapping as in Lessons 14, 19 and 21
}
```

What changed:

- `Status` is now read-only for consumers. Only the actions and the initial-values determination change it, and they run `IN LOCAL MODE`. Consumers may no longer write the field ([BDL cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/36_RAP_Behavior_Definition_Language.md)), so Lesson 16's EML demo, which sets `Status` from outside the BO, now has to use the actions instead.
- `create ( features : global )`: whether *anyone* can create orders right now. Create can only have global feature control, because there is no instance yet.
- `update`, `delete`, the draft action `Edit` and the two actions get `features : instance`: allowed or not per order. In a draft app the user changes an active order through Edit, so Edit gets the same rule as Update; SAP's RAP100 workshop controls `update`, `delete` and `Edit` together in the same way ([RAP100 Exercise 7](https://github.com/SAP-samples/abap-platform-rap100/blob/main/exercises/ex07/README.md)).
- `field ( features : instance ) CustomerId, Currency`: read-only or editable per order.
- `authorization master ( global, instance )` replaces Lesson 14's `( global )`, so you implement both checks.

## The TechMart Rules

Write the rules down before the code. The prose and the code must agree.

| Status | Update / Edit | Delete | Approve | Reject | CustomerId / Currency |
|---|---|---|---|---|---|
| N New | yes | yes | yes | yes | editable |
| A Approved | yes | no | no | yes | read-only |
| P In Process | yes | no | no | no | read-only |
| C Completed | no | no | no | no | read-only |
| X Cancelled | no | yes | no | no | read-only |

## Instance Feature Control

```abap
METHODS get_instance_features FOR INSTANCE FEATURES
  IMPORTING keys REQUEST requested_features FOR SalesOrder RESULT result.

METHOD get_instance_features.
  READ ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder
      FIELDS ( Status ) WITH CORRESPONDING #( keys )
    RESULT DATA(orders)
    FAILED failed.

  result = VALUE #( FOR o IN orders
    LET is_new  = xsdbool( o-Status = 'N' )
        enabled  = if_abap_behv=>fc-o-enabled
        disabled = if_abap_behv=>fc-o-disabled
    IN
    ( %tky = o-%tky
      %features-%update = COND #( WHEN o-Status = 'C' OR o-Status = 'X' THEN disabled ELSE enabled )
      %features-%action-Edit = COND #( WHEN o-Status = 'C' OR o-Status = 'X' THEN disabled ELSE enabled )
      %features-%delete = COND #( WHEN is_new = abap_true OR o-Status = 'X' THEN enabled ELSE disabled )
      %features-%action-approve     = COND #( WHEN is_new = abap_true THEN enabled ELSE disabled )
      %features-%action-rejectOrder = COND #( WHEN is_new = abap_true OR o-Status = 'A' THEN enabled ELSE disabled )
      %features-%field-CustomerId   = COND #( WHEN is_new = abap_true THEN if_abap_behv=>fc-f-unrestricted
                                                                      ELSE if_abap_behv=>fc-f-read_only )
      %features-%field-Currency     = COND #( WHEN is_new = abap_true THEN if_abap_behv=>fc-f-unrestricted
                                                                      ELSE if_abap_behv=>fc-f-read_only ) ) ).
ENDMETHOD.
```

One `VALUE` builds one result row per order. Two separate `result = VALUE #( ... )` statements, one for operations and one for fields, wouldn't work: the second would overwrite the first. The `%features-%action-...` form follows SAP's demo BO `ZR_DEMO_ABAP98`.

Two constant families are in use:

- Operations and actions: `if_abap_behv=>fc-o-enabled` and `fc-o-disabled`.
- Fields: `fc-f-unrestricted` (editable), `fc-f-read_only`, and `fc-f-mandatory` (must be filled; Fiori marks it with an asterisk).

`requested_features` tells you what the consumer asked about. For a few cheap rules like these you can compute everything; for expensive ones, check the request first.

## Global Feature Control

Global features don't depend on an instance. A typical use is closing order entry during a stock-taking window.

```abap
METHODS get_global_features FOR GLOBAL FEATURES
  IMPORTING REQUEST requested_features FOR SalesOrder RESULT result.

METHOD get_global_features.
  " Replace this with a read from your own configuration table
  DATA(order_entry_open) = abap_true.

  result-%create = COND #( WHEN order_entry_open = abap_true
                           THEN if_abap_behv=>fc-o-enabled
                           ELSE if_abap_behv=>fc-o-disabled ).

  IF order_entry_open = abap_false.
    APPEND VALUE #( %global = if_abap_behv=>mk-on
                    %msg    = new_message_with_text(
                                severity = if_abap_behv_message=>severity-error
                                text     = |Order entry is closed during stock-taking| ) ) TO reported-salesorder.
  ENDIF.
ENDMETHOD.
```

`result` is a structure here, not a table, because there's exactly one answer for the whole entity. SAP's demo sets the result the same way and adds a `%global` message.

## Authorization

Authorization answers "may **this user** do this?" In ABAP Cloud you create your own authorization fields and an authorization object in ADT, and grant them to users through an IAM app, a business catalog and a business role. SAP's demo BO 96 walks through those steps ([cheat-sheet `rap` branch README](https://github.com/SAP-samples/abap-cheat-sheets/blob/rap/README.md)).

TechMart already has one: `Z_TM_ORD` from Lesson 12, with the fields `ZTM_REGION` (a country) and `ACTVT`. Lesson 12 used it with activity 03 to filter what a user may **read**. Here the same object decides who may **create (01), change (02) and delete (06)**, so one role grants a sales rep both for their region, for example "display and change orders of customers in DE". SAP's demo BO 96 checks a country field with `ACTVT` in the same way.

> **On the shared trial** you may not be able to grant yourself `Z_TM_ORD` (Lesson 12, "Working on a trial"). With these checks active, every create, change and delete is then refused. Keep Lesson 14's allow-all `get_global_authorizations` and leave out the instance check there; switch to the code below on a system where the authorization can be assigned.

### Global authorization

This is the method Lesson 14's `authorization master ( global )` already required. It checks the activity without looking at any order:

```abap
METHODS get_global_authorizations FOR GLOBAL AUTHORIZATION
  IMPORTING REQUEST requested_authorizations FOR SalesOrder RESULT result.

METHOD get_global_authorizations.
  IF requested_authorizations-%create = if_abap_behv=>mk-on.
    AUTHORITY-CHECK OBJECT 'Z_TM_ORD'
      ID 'ZTM_REGION' DUMMY
      ID 'ACTVT'      FIELD '01'.
    result-%create = COND #( WHEN sy-subrc = 0 THEN if_abap_behv=>auth-allowed
                                               ELSE if_abap_behv=>auth-unauthorized ).
  ENDIF.
ENDMETHOD.
```

`DUMMY` means "any value of this field". `sy-subrc` after `AUTHORITY-CHECK` is the normal way to read the result. Only the create branch is shown. Replace the allow-all `%update`, `%delete` and `%action-Edit` branches of Lesson 14's version the same way, with activity 02 (06 for delete) and `ZTM_REGION` `DUMMY`, as SAP's demo BO 96 does in its global check.

### Instance authorization

This one depends on the order: on the country of its customer. The order has no `Country` element; the country belongs to the customer (`ztm_customer`, Lesson 7), so the method reads the orders' `CustomerId` with EML (drafts included) and looks the countries up in one `SELECT` on the table, as `validateCustomer` does in Lesson 19. Reading the table rather than `ZI_TM_Customer` keeps a CDS role on that view (Lesson 12, Practice 1) from hiding the country:

```abap
METHODS get_instance_authorizations FOR INSTANCE AUTHORIZATION
  IMPORTING keys REQUEST requested_authorizations FOR SalesOrder RESULT result.

METHOD get_instance_authorizations.
  READ ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder
      FIELDS ( CustomerId ) WITH CORRESPONDING #( keys )
    RESULT DATA(orders)
    FAILED failed.

  CHECK orders IS NOT INITIAL.

  SELECT FROM ztm_customer
    FIELDS customer_id, country
    FOR ALL ENTRIES IN @orders
    WHERE customer_id = @orders-CustomerId
    INTO TABLE @DATA(countries).

  LOOP AT orders INTO DATA(order).
    DATA(may_change) = abap_false.
    DATA(may_delete) = abap_false.
    " Initial if the customer doesn't exist; validateCustomer (Lesson 19) reports that on save
    DATA(customer) = VALUE #( countries[ customer_id = order-CustomerId ] OPTIONAL ).

    " In draft apps, Edit counts as a change
    IF requested_authorizations-%update = if_abap_behv=>mk-on
       OR requested_authorizations-%action-Edit = if_abap_behv=>mk-on
       OR requested_authorizations-%action-approve = if_abap_behv=>mk-on.
      AUTHORITY-CHECK OBJECT 'Z_TM_ORD'
        ID 'ZTM_REGION' FIELD customer-country
        ID 'ACTVT'      FIELD '02'.
      may_change = xsdbool( sy-subrc = 0 ).
    ENDIF.

    IF requested_authorizations-%delete = if_abap_behv=>mk-on.
      AUTHORITY-CHECK OBJECT 'Z_TM_ORD'
        ID 'ZTM_REGION' FIELD customer-country
        ID 'ACTVT'      FIELD '06'.
      may_delete = xsdbool( sy-subrc = 0 ).
    ENDIF.

    APPEND VALUE #( %tky            = order-%tky
                    %update         = COND #( WHEN may_change = abap_true THEN if_abap_behv=>auth-allowed
                                                                          ELSE if_abap_behv=>auth-unauthorized )
                    %action-Edit    = COND #( WHEN may_change = abap_true THEN if_abap_behv=>auth-allowed
                                                                          ELSE if_abap_behv=>auth-unauthorized )
                    %action-approve = COND #( WHEN may_change = abap_true THEN if_abap_behv=>auth-allowed
                                                                          ELSE if_abap_behv=>auth-unauthorized )
                    %delete         = COND #( WHEN may_delete = abap_true THEN if_abap_behv=>auth-allowed
                                                                          ELSE if_abap_behv=>auth-unauthorized ) )
           TO result.
  ENDLOOP.
ENDMETHOD.
```

The comment about Edit comes from SAP's own demo implementation: in a draft BO, pressing Edit is treated like an update, so it should be authorized the same way. Read access isn't handled here at all. Who may *see* orders is decided by CDS access control (Lesson 12).

## Three Mechanisms, Three Jobs

| Mechanism | Question | Based on | Effect |
|---|---|---|---|
| Feature control | Does this operation make sense for this data now? | Instance state, global settings | Button or field disabled |
| Authorization | May this user do it? | Authorization objects in the user's roles | Operation refused |
| Validation | Is the data consistent when saved? | The data | Save rejected with a message |

They overlap on purpose. Feature control hides Approve for a Completed order. Authorization stops a user without the role, even if they call the OData service directly. The approve action's own status check (Lesson 20) is the last line of defence.

## Common Mistakes

- **A separate `instance features;` line.** It doesn't exist. Use `( features : instance )` on each operation, action or field.
- **Feature control on `create` per instance.** Create can only be global.
- **Several `result = VALUE ...` statements.** Each one replaces the previous. Build one row per key.
- **Treating feature control as security.** It shapes the UI. Real protection needs authorization, which also applies to EML and direct OData calls.
- **Forgetting Edit in draft apps.** Authorize Edit like update.

## Practice

1. TechMart adds the rule "Approved orders can't be rejected anymore." Which lines change, in the table and in the code?

<details><summary>Show answer</summary>

In the rules table, the Reject column for A becomes "no". In `get_instance_features`, Reject is then allowed only for New orders:

```abap
%features-%action-rejectOrder = COND #( WHEN is_new = abap_true THEN enabled ELSE disabled )
```

Nothing changes in the BDEF, because `rejectOrder` already has `features : instance`.

</details>

2. Make `Currency` mandatory for New orders instead of merely editable. What's the change?

<details><summary>Show answer</summary>

Use the mandatory constant for New orders:

```abap
%features-%field-Currency = COND #( WHEN is_new = abap_true THEN if_abap_behv=>fc-f-mandatory
                                                            ELSE if_abap_behv=>fc-f-read_only )
```

Fiori then marks the field as required. If the rule must also hold for EML consumers, add a validation as well, because feature control on its own shapes the UI.

</details>

3. Extend `get_instance_authorizations` so that `rejectOrder` needs the change activity (02), like `approve`.

<details><summary>Show answer</summary>

Add the action to the request check and to the result:

```abap
IF requested_authorizations-%update = if_abap_behv=>mk-on
   OR requested_authorizations-%action-Edit = if_abap_behv=>mk-on
   OR requested_authorizations-%action-approve = if_abap_behv=>mk-on
   OR requested_authorizations-%action-rejectOrder = if_abap_behv=>mk-on.
  ...
ENDIF.

" in the APPEND VALUE #( ... ):
%action-rejectOrder = COND #( WHEN may_change = abap_true THEN if_abap_behv=>auth-allowed
                                                          ELSE if_abap_behv=>auth-unauthorized )
```

</details>

## Key Takeaways

- Declare feature control per item: `update ( features : instance )`, `action ( features : instance ) ...`, `field ( features : instance ) ...`, `create ( features : global )`.
- Return one result row per key, combining operations, actions and fields.
- Authorization checks the user with `AUTHORITY-CHECK`; in draft apps, treat Edit like update.
- Feature control shapes the UI; authorization and validations protect the data.

## Next Lesson

The Sales Order app is feature-complete. In Lesson 23 we make it **production-ready**: a real ABAP Unit test with test doubles, and ATC checks for ABAP Cloud and clean core.
