---
title: "Validations and Determinations — Business Rules in RAP"
description: "Implement RAP validations (reject bad data) and determinations (fill in values) for TechMart's Sales Order: trigger conditions, a number range for order IDs, a total recalculated from items, and messages in failed and reported."
order: 19
module: "rap-advanced"
module_title: "RAP Advanced Features"
tags: ["rap validation", "rap determination", "business rules", "on save", "on modify"]
prev_slug: "rap-query-implementation"
next_slug: "rap-actions"
---

# Validations and Determinations — Business Rules in RAP

## What You'll Learn
- Validations: check data during save and reject it with a message
- Determinations: fill in or recalculate fields, `on modify` or `on save`
- Trigger conditions (`create`, `update`, `delete`, `field ...`) and what they really mean
- A safe way to number orders (a number range, not `SELECT MAX`)
- Where the order-total determination belongs (on the item, not the header)

## The Two Kinds of Rule

| | Validation | Determination |
|---|---|---|
| Purpose | Check consistency, reject the save | Calculate or change data |
| Changes data? | No | Yes, via `MODIFY ENTITIES IN LOCAL MODE` |
| When | `on save` only | `on modify` or `on save` |
| Handler | `FOR VALIDATE ON SAVE` | `FOR DETERMINE ON MODIFY` / `ON SAVE` |

Both are declared in the behavior definition with **trigger conditions**. The framework calls your method only when at least one trigger is met, and passes only the keys of the affected instances. SAP's BDL cheat sheet adds two rules worth knowing ([RAP BDL cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/36_RAP_Behavior_Definition_Language.md)). First, `update` can be a trigger for `on save` only together with `create`. Second, a failed validation rejects the **whole** transactional buffer, including instances that were fine.

## Declaring the Rules

Add these lines to the BDEF from Lesson 14. `OrderId` was already read-only there; `TotalAmount` is now filled by the BO too, so add it to the read-only list. `OrderUUID` keeps its own `numbering : managed` line.

```
define behavior for ZI_TM_SalesOrder alias SalesOrder
...
{
  field ( numbering : managed, readonly ) OrderUUID;
  field ( readonly ) OrderId, TotalAmount, CreatedBy, CreatedAt,
                     LocalLastChangedBy, LocalLastChangedAt, LastChangedAt;
  ...
  validation validateCustomer on save { create; field CustomerId; }
  validation validateStatus   on save { create; field Status; }

  determination setInitialValues on modify { create; }
  determination determineOrderId on save   { create; }

  draft determine action Prepare
  {
    validation validateCustomer;
    validation validateStatus;
  }
  ...
}

define behavior for ZI_TM_SalesOrderItem alias SalesOrderItem
...
{
  ...
  determination calculateTotal on modify { create; field Quantity, Price; }
}
```

Because the BO is draft-enabled, list each validation under `draft determine action Prepare` too. Prepare runs only the validations and determinations you list there, and only those check the draft the user is editing. Lesson 21 covers this in detail.

Then use the ADT quick fix (Ctrl+1) on each new name to generate the handler method definitions in `zbp_i_tm_salesorder`. They look like this:

```abap
CLASS lhc_salesorder DEFINITION INHERITING FROM cl_abap_behavior_handler.
  PRIVATE SECTION.
    METHODS validateCustomer FOR VALIDATE ON SAVE
      IMPORTING keys FOR SalesOrder~validateCustomer.
    METHODS validateStatus FOR VALIDATE ON SAVE
      IMPORTING keys FOR SalesOrder~validateStatus.
    METHODS setInitialValues FOR DETERMINE ON MODIFY
      IMPORTING keys FOR SalesOrder~setInitialValues.
    METHODS determineOrderId FOR DETERMINE ON SAVE
      IMPORTING keys FOR SalesOrder~determineOrderId.
ENDCLASS.

CLASS lhc_salesorderitem DEFINITION INHERITING FROM cl_abap_behavior_handler.
  PRIVATE SECTION.
    METHODS calculateTotal FOR DETERMINE ON MODIFY
      IMPORTING keys FOR SalesOrderItem~calculateTotal.
ENDCLASS.
```

The handler class from Lesson 14 also holds `get_global_authorizations`; keep it.

## Validation: The Customer Must Exist

```abap
METHOD validateCustomer.
  READ ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder
      FIELDS ( CustomerId ) WITH CORRESPONDING #( keys )
    RESULT DATA(orders).

  " One database round trip for all orders, not one per order
  DATA known TYPE SORTED TABLE OF ztm_customer-customer_id WITH UNIQUE KEY table_line.
  DATA(with_customer) = orders.
  DELETE with_customer WHERE CustomerId IS INITIAL.
  IF with_customer IS NOT INITIAL.
    SELECT customer_id FROM ztm_customer
      FOR ALL ENTRIES IN @with_customer
      WHERE customer_id = @with_customer-CustomerId
      INTO TABLE @known.
  ENDIF.

  LOOP AT orders INTO DATA(order).
    " Clear old messages of this check for the instance (state area)
    APPEND VALUE #( %tky = order-%tky  %state_area = 'VALIDATE_CUSTOMER' ) TO reported-salesorder.

    IF order-CustomerId IS INITIAL OR NOT line_exists( known[ table_line = order-CustomerId ] ).
      APPEND VALUE #( %tky = order-%tky ) TO failed-salesorder.
      APPEND VALUE #( %tky        = order-%tky
                      %state_area = 'VALIDATE_CUSTOMER'
                      %msg        = new_message_with_text(
                                      severity = if_abap_behv_message=>severity-error
                                      text     = COND string( WHEN order-CustomerId IS INITIAL
                                                         THEN |Customer is required|
                                                         ELSE |Customer { order-CustomerId } does not exist| ) )
                      %element-CustomerId = if_abap_behv=>mk-on ) TO reported-salesorder.
    ENDIF.
  ENDLOOP.
ENDMETHOD.
```

Three details matter here.

- **`%tky`, not `%key`.** In a draft BO the transactional key includes `%is_draft`, so the message lands on the draft the user is editing. SAP recommends `%tky` wherever possible ([EML cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/08_EML_ABAP_for_RAP.md)).
- **State area.** In a draft app, messages stay on screen until something removes them. The first `APPEND` with only `%tky` and `%state_area` clears the old messages of this check; the second adds a new one if the check still fails. SAP's RAP630 workshop uses the same pattern ([exercise 2](https://github.com/SAP-samples/abap-platform-rap630/blob/main/exercises/ex2/README.md)).
- **No flag reused across loop passes.** A common bug is a local `lv_exists` set inside the loop and never cleared, so after one valid customer every later order passes. Building the lookup table once avoids that bug and saves database calls.

`%element-CustomerId` marks the field, so Fiori shows the error next to it.

## Validation: Only Known Status Codes

TechMart's status codes are N (New), A (Approved), P (In Process), C (Completed) and X (Cancelled). This check needs no database access, which makes it the easiest one to unit-test in Lesson 23.

```abap
METHOD validateStatus.
  READ ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder
      FIELDS ( Status ) WITH CORRESPONDING #( keys )
    RESULT DATA(orders).

  LOOP AT orders INTO DATA(order).
    APPEND VALUE #( %tky = order-%tky  %state_area = 'VALIDATE_STATUS' ) TO reported-salesorder.

    IF order-Status <> 'N' AND order-Status <> 'A' AND order-Status <> 'P'
       AND order-Status <> 'C' AND order-Status <> 'X'.
      APPEND VALUE #( %tky = order-%tky ) TO failed-salesorder.
      APPEND VALUE #( %tky        = order-%tky
                      %state_area = 'VALIDATE_STATUS'
                      %msg        = new_message_with_text(
                                      severity = if_abap_behv_message=>severity-error
                                      text     = |Status '{ order-Status }' is not valid| )
                      %element-Status = if_abap_behv=>mk-on ) TO reported-salesorder.
    ENDIF.
  ENDLOOP.
ENDMETHOD.
```

## Determination: Initial Values on Create

```abap
METHOD setInitialValues.
  READ ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder
      FIELDS ( Status OrderDate ) WITH CORRESPONDING #( keys )
    RESULT DATA(orders).

  DELETE orders WHERE Status IS NOT INITIAL AND OrderDate IS NOT INITIAL.
  CHECK orders IS NOT INITIAL.

  MODIFY ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder
      UPDATE FIELDS ( Status OrderDate )
      WITH VALUE #( FOR o IN orders
                    ( %tky      = o-%tky
                      Status    = COND #( WHEN o-Status IS INITIAL THEN 'N' ELSE o-Status )
                      OrderDate = COND #( WHEN o-OrderDate IS INITIAL
                                          THEN cl_abap_context_info=>get_system_date( )
                                          ELSE o-OrderDate ) ) )
    REPORTED DATA(update_reported).

  reported = CORRESPONDING #( DEEP update_reported ).
ENDMETHOD.
```

`on modify { create; }` runs straight after the create reaches the buffer, so a new draft already shows status N and today's date. The system date comes from `cl_abap_context_info`, as Lesson 3 recommends for ABAP Cloud.

## Determination: A Readable Order Number

A tempting shortcut is to read `SELECT MAX( order_id )`, add 1 and give that number to the new orders. Done once per call, it gives **every** order in the batch the same number, and two users saving at the same moment can get the same number too. Use a **number range object** instead. Create one in ADT (for example `ZTM_SO_NR`, interval `01`), then draw from it with the released class `cl_numberrange_runtime`. SAP's own demo BOs do the same ([cheat-sheet `rap` branch, example 99](https://github.com/SAP-samples/abap-cheat-sheets/blob/rap/README.md)).

```abap
METHOD determineOrderId.
  READ ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder
      FIELDS ( OrderId ) WITH CORRESPONDING #( keys )
    RESULT DATA(orders).

  DELETE orders WHERE OrderId IS NOT INITIAL.
  CHECK orders IS NOT INITIAL.

  DATA updates TYPE TABLE FOR UPDATE ZI_TM_SalesOrder\\SalesOrder.

  LOOP AT orders INTO DATA(order).
    TRY.
        cl_numberrange_runtime=>number_get(
          EXPORTING nr_range_nr = '01'
                    object      = 'ZTM_SO_NR'
          IMPORTING number      = DATA(number) ).
      CATCH cx_nr_object_not_found cx_number_ranges.
        APPEND VALUE #( %tky = order-%tky
                        %msg = new_message_with_text(
                                 severity = if_abap_behv_message=>severity-error
                                 text     = |No order number available| ) ) TO reported-salesorder.
        CONTINUE.
    ENDTRY.
    APPEND VALUE #( %tky = order-%tky  OrderId = number ) TO updates.
  ENDLOOP.

  MODIFY ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrder
      UPDATE FIELDS ( OrderId ) WITH updates
    REPORTED DATA(update_reported).

  reported = CORRESPONDING #( DEEP update_reported ).
ENDMETHOD.
```

Each call returns the next number, so every order gets its own. Because it's `on save`, a draft has no order number until it's activated; Fiori shows the field empty until then. The key is still the UUID, so nothing else depends on the number.

## Determination: Total From the Items

It's tempting to put this determination on the **header**, triggered by a header field such as `Currency`. Then changing an item's quantity never fires it, and the total goes stale. The total depends on the items, so the trigger belongs on the item entity.

```abap
CLASS lhc_salesorderitem IMPLEMENTATION.
  METHOD calculateTotal.
    " Parents of the changed items
    READ ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
      ENTITY SalesOrderItem BY \_SalesOrder
        FIELDS ( OrderUUID ) WITH CORRESPONDING #( keys )
      RESULT DATA(orders).
    SORT orders BY OrderUUID %is_draft.
    DELETE ADJACENT DUPLICATES FROM orders COMPARING OrderUUID %is_draft.

    " All items of those parents, not only the changed ones
    READ ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
      ENTITY SalesOrder BY \_Items
        FIELDS ( OrderUUID Quantity Price ) WITH CORRESPONDING #( orders )
      RESULT DATA(items).

    DATA updates TYPE TABLE FOR UPDATE ZI_TM_SalesOrder\\SalesOrder.
    DATA total   TYPE ztm_salesorder-amount.

    LOOP AT orders INTO DATA(order).
      CLEAR total.
      LOOP AT items INTO DATA(item)
           WHERE OrderUUID = order-OrderUUID AND %is_draft = order-%is_draft.
        total = total + item-Quantity * item-Price.
      ENDLOOP.
      APPEND VALUE #( %tky = order-%tky  TotalAmount = total ) TO updates.
    ENDLOOP.

    MODIFY ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
      ENTITY SalesOrder
        UPDATE FIELDS ( TotalAmount ) WITH updates
      REPORTED DATA(update_reported).

    reported = CORRESPONDING #( DEEP update_reported ).
  ENDMETHOD.
ENDCLASS.
```

With the Lesson 16 order (2 × 49.99 and 3 × 29.99) the total becomes 189.95. All items are assumed to be in the order's currency; Practice 2 adds a check for that. This version doesn't react to an item being **deleted**. Handling that needs a trigger on the header as well, and it's left out to keep the example readable.

## On Save vs On Modify

| Timing | Runs | Use for |
|---|---|---|
| `on modify` | Right after the change reaches the buffer (with draft: on every field change) | Values the user should see while editing |
| `on save` | In the save sequence; for draft, when the draft is activated | Values needed only when data becomes final, such as numbers |

Keep `on modify` logic light, because it runs often.

## Common Mistakes

- **Validations that change data**, or determinations that reject. Keep the roles apart.
- **Forgetting the Prepare list.** In a draft BO, a validation that isn't listed under `draft determine action Prepare` isn't run on the draft, so the user gets no message on the draft they're editing.
- **`%key` in a draft BO.** Use `%tky`.
- **Numbering with `SELECT MAX`.** It gives duplicate numbers in batches and under load. Use a number range.

## Practice

1. Add a validation `validateItemQuantity` on the item entity that rejects a quantity of zero or less. Give the BDEF line and the method.

<details><summary>Show answer</summary>

```
define behavior for ZI_TM_SalesOrderItem alias SalesOrderItem
...
{
  validation validateItemQuantity on save { create; field Quantity; }
}
```

Also list it in the root's Prepare: `validation SalesOrderItem~validateItemQuantity;`.

```abap
METHODS validateItemQuantity FOR VALIDATE ON SAVE
  IMPORTING keys FOR SalesOrderItem~validateItemQuantity.

METHOD validateItemQuantity.
  READ ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
    ENTITY SalesOrderItem
      FIELDS ( Quantity ) WITH CORRESPONDING #( keys )
    RESULT DATA(items).

  LOOP AT items INTO DATA(item).
    APPEND VALUE #( %tky = item-%tky  %state_area = 'VALIDATE_QUANTITY' ) TO reported-salesorderitem.
    IF item-Quantity <= 0.
      APPEND VALUE #( %tky = item-%tky ) TO failed-salesorderitem.
      APPEND VALUE #( %tky        = item-%tky
                      %state_area = 'VALIDATE_QUANTITY'
                      %msg        = new_message_with_text(
                                      severity = if_abap_behv_message=>severity-error
                                      text     = |Quantity must be greater than zero| )
                      %element-Quantity = if_abap_behv=>mk-on ) TO reported-salesorderitem.
    ENDIF.
  ENDLOOP.
ENDMETHOD.
```

</details>

2. Items may only be in the order's currency. Which kind of rule is that, where do you declare it, and what does the check compare?

<details><summary>Show answer</summary>

It's a validation, because it rejects data instead of changing it. Declare it on the item entity: `validation validateItemCurrency on save { create; field Currency; }`, and list it in Prepare. In the method, read the items (`FIELDS ( Currency )`), read their parents with `ENTITY SalesOrderItem BY \_SalesOrder FIELDS ( Currency )`, and add a `failed`/`reported` entry for each item whose `Currency` differs from its parent's. Match an item to its parent with `LINK DATA(links)` on the read-by-association, or by `OrderUUID` and `%is_draft`.

</details>

3. Three new orders are activated in one request. With the number range, what values do they get, assuming the interval's current level is 1000041?

<details><summary>Show answer</summary>

Each `number_get` call returns the next free number, so the three orders get 1000042, 1000043 and 1000044 (in the order in which `orders` is processed). With a `SELECT MAX` read once for the batch, all three would have received the same number.

</details>

## Key Takeaways

- Validations check and report through `failed` and `reported`; determinations change data with `MODIFY ENTITIES IN LOCAL MODE`.
- Put a rule on the entity whose change should trigger it: the order total is triggered by items.
- In draft BOs, use `%tky`, state areas, and list validations under Prepare.
- Number with a number range object, not `SELECT MAX`.

## Next Lesson

Users also need operations beyond create, update and delete: "Approve this order", "Copy this order". In Lesson 20 we build **actions**.
