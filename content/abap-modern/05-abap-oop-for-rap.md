---
title: "OOP Refresher — Interfaces, Abstract Classes, and the RAP Connection"
description: "Bridge your Classic ABAP OOP knowledge to RAP patterns. Learn how interfaces, abstract classes, and handler methods connect to RAP behavior implementations."
order: 5
module: "modern-abap-landscape"
module_title: "The Modern ABAP Landscape"
tags: ["abap oop", "interfaces", "abstract classes", "rap behavior", "handler methods"]
prev_slug: "modern-abap-syntax"
next_slug: "what-are-cds-views"
---

# OOP Refresher — Interfaces, Abstract Classes, and the RAP Connection

## What You'll Learn
- Why OOP is the foundation of RAP
- Interfaces — the contract pattern
- Abstract classes and the template method pattern
- How RAP behavior implementations use these patterns
- A preview of a RAP handler class

## Why This Lesson Exists

In the Classic course, OOP was one approach among several. You could write a report without classes, or put reusable logic in a function module.

In ABAP Cloud, **classes are where your code lives**. There are no executable programs, and no subroutines (`FORM`/`PERFORM`). You can still *call* function modules that SAP has released, and remote-enabled ones in other systems through RFC (Lesson 2), but you write your own logic in classes and interfaces.

RAP takes this further. When you define a business object's behavior — validations, determinations, actions — ADT generates a class skeleton, and you fill in the methods. The pattern is always the same: a framework-defined contract, your class, your method bodies.

All objects in this lesson are global classes and interfaces you can create in your package (with your two-character code instead of `TM` on the trial).

## Interfaces — The Contract

An interface defines **what** a class can do, not **how**. It can also carry the types its methods need:

```abap
INTERFACE zif_tm_calculator PUBLIC.
  TYPES: BEGIN OF ty_item,
           product_id TYPE c LENGTH 10,
           quantity   TYPE i,
           price      TYPE p LENGTH 8 DECIMALS 2,
         END OF ty_item,
         tt_items  TYPE STANDARD TABLE OF ty_item WITH EMPTY KEY,
         ty_amount TYPE p LENGTH 15 DECIMALS 2.

  METHODS calculate_total
    IMPORTING it_items        TYPE tt_items
    RETURNING VALUE(rv_total) TYPE ty_amount.

  METHODS apply_discount
    IMPORTING iv_percentage TYPE decfloat34
    CHANGING  cv_amount     TYPE ty_amount.
ENDINTERFACE.
```

Any class that implements the interface must implement both methods:

```abap
CLASS zcl_tm_standard_calc DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES zif_tm_calculator.
ENDCLASS.

CLASS zcl_tm_standard_calc IMPLEMENTATION.
  METHOD zif_tm_calculator~calculate_total.
    rv_total = REDUCE zif_tm_calculator=>ty_amount(
      INIT total = CONV zif_tm_calculator=>ty_amount( 0 )
      FOR ls_item IN it_items
      NEXT total = total + ls_item-quantity * ls_item-price ).
  ENDMETHOD.

  METHOD zif_tm_calculator~apply_discount.
    cv_amount = cv_amount * ( 1 - iv_percentage / 100 ).
  ENDMETHOD.
ENDCLASS.
```

Callers depend only on the interface, so you can swap the implementation without touching them:

```abap
DATA lo_calc TYPE REF TO zif_tm_calculator.
lo_calc = NEW zcl_tm_standard_calc( ).

DATA(lv_total) = lo_calc->calculate_total( VALUE #(
  ( product_id = 'WIDGET-A' quantity = 5 price = '49.99' )
  ( product_id = 'WIDGET-B' quantity = 3 price = '29.99' )
  ( product_id = 'GADGET-X' quantity = 1 price = '199.99' ) ) ).

lo_calc->apply_discount( EXPORTING iv_percentage = 10
                         CHANGING  cv_amount     = lv_total ).
```

**Why this matters for RAP:** RAP works the same way. The framework fixes the method signatures (the contract); you supply the logic.

## Abstract Classes — Templates for Behavior

An abstract class implements part of the logic and leaves the rest to subclasses. First, a small exception class for order errors:

```abap
CLASS zcx_tm_order_error DEFINITION PUBLIC INHERITING FROM cx_static_check FINAL CREATE PUBLIC.
  PUBLIC SECTION.
ENDCLASS.

CLASS zcx_tm_order_error IMPLEMENTATION.
ENDCLASS.
```

(ADT's exception class wizard generates more — a constructor with `textid` and `previous` — but the minimal form is enough here.)

Now the template:

```abap
CLASS zcl_tm_order_processor DEFINITION PUBLIC ABSTRACT CREATE PUBLIC.
  PUBLIC SECTION.
    TYPES: BEGIN OF ty_order,
             order_id    TYPE n LENGTH 10,
             customer_id TYPE c LENGTH 10,
             amount      TYPE p LENGTH 15 DECIMALS 2,
           END OF ty_order,
           ty_amount TYPE p LENGTH 15 DECIMALS 2.

    METHODS process_order FINAL
      IMPORTING is_order           TYPE ty_order
      RETURNING VALUE(rv_shipping) TYPE ty_amount
      RAISING   zcx_tm_order_error.

  PROTECTED SECTION.
    " Subclasses must implement these
    METHODS validate_order ABSTRACT
      IMPORTING is_order TYPE ty_order
      RAISING   zcx_tm_order_error.

    METHODS calculate_shipping ABSTRACT
      IMPORTING is_order       TYPE ty_order
      RETURNING VALUE(rv_cost) TYPE ty_amount.

  PRIVATE SECTION.
ENDCLASS.

CLASS zcl_tm_order_processor IMPLEMENTATION.
  METHOD process_order.
    " The fixed sequence lives here; the steps are the subclass's business
    validate_order( is_order ).
    rv_shipping = calculate_shipping( is_order ).
  ENDMETHOD.
ENDCLASS.
```

A concrete processor fills in the steps:

```abap
CLASS zcl_tm_domestic_processor DEFINITION PUBLIC FINAL
  INHERITING FROM zcl_tm_order_processor CREATE PUBLIC.
  PROTECTED SECTION.
    METHODS validate_order REDEFINITION.
    METHODS calculate_shipping REDEFINITION.
  PRIVATE SECTION.
ENDCLASS.

CLASS zcl_tm_domestic_processor IMPLEMENTATION.
  METHOD validate_order.
    IF is_order-customer_id IS INITIAL.
      RAISE EXCEPTION NEW zcx_tm_order_error( ).
    ENDIF.
  ENDMETHOD.

  METHOD calculate_shipping.
    " Free shipping above 1,000 USD
    rv_cost = COND #( WHEN is_order-amount > 1000 THEN 0 ELSE '9.90' ).
  ENDMETHOD.
ENDCLASS.
```

`process_order` is `FINAL`, so no subclass can change the sequence — only the steps. That's the **template method** pattern.

**Why this matters for RAP:** the RAP runtime is the "template". It decides when your validation, determination or action method runs (on modify, on save, when an action is triggered); you implement the steps.

## Try It: One Console Class

```abap
CLASS zcl_tm_oop_demo DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
ENDCLASS.

CLASS zcl_tm_oop_demo IMPLEMENTATION.
  METHOD if_oo_adt_classrun~main.
    DATA lo_calc TYPE REF TO zif_tm_calculator.
    lo_calc = NEW zcl_tm_standard_calc( ).

    DATA(lv_total) = lo_calc->calculate_total( VALUE #(
      ( product_id = 'WIDGET-A' quantity = 5 price = '49.99' )
      ( product_id = 'WIDGET-B' quantity = 3 price = '29.99' )
      ( product_id = 'GADGET-X' quantity = 1 price = '199.99' ) ) ).
    out->write( |Order total: { lv_total }| ).

    lo_calc->apply_discount( EXPORTING iv_percentage = 10
                             CHANGING  cv_amount     = lv_total ).
    out->write( |After 10% discount: { lv_total }| ).

    DATA(lo_processor) = NEW zcl_tm_domestic_processor( ).
    TRY.
        DATA(lv_shipping) = lo_processor->process_order(
          VALUE #( order_id = '0000001001' customer_id = 'C001' amount = lv_total ) ).
        out->write( |Shipping: { lv_shipping }| ).

        lo_processor->process_order( VALUE #( order_id = '0000001002' amount = '50.00' ) ).
      CATCH zcx_tm_order_error.
        out->write( `Order 1002 rejected: customer missing` ).
    ENDTRY.
  ENDMETHOD.
ENDCLASS.
```

### Output (illustrative; not executed)

Worked out by hand: 5 × 49.99 + 3 × 29.99 + 199.99 = 539.91; minus the 10 percent discount = 485.919, rounded to two decimals.

```text
Order total: 539.91
After 10% discount: 485.92
Shipping: 9.90
Order 1002 rejected: customer missing
```

## The RAP Connection — A Preview

Here's the shape of a RAP behavior handler. It won't activate yet — it needs the business object `ZI_TM_SalesOrder` and its behavior definition from Lessons 14, 19 and 20 — but look at the pattern:

```abap
" Local handler class inside the behavior pool of ZI_TM_SalesOrder.
" ADT generates the definition from the behavior definition; you write the bodies.
CLASS lhc_salesorder DEFINITION INHERITING FROM cl_abap_behavior_handler.
  PRIVATE SECTION.
    METHODS validateCustomer FOR VALIDATE ON SAVE
      IMPORTING keys FOR SalesOrder~validateCustomer.

    METHODS setInitialValues FOR DETERMINE ON MODIFY
      IMPORTING keys FOR SalesOrder~setInitialValues.

    METHODS approve FOR MODIFY
      IMPORTING keys FOR ACTION SalesOrder~approve RESULT result.
ENDCLASS.

CLASS lhc_salesorder IMPLEMENTATION.
  METHOD validateCustomer.
    READ ENTITIES OF ZI_TM_SalesOrder IN LOCAL MODE
      ENTITY SalesOrder
        FIELDS ( CustomerId )
        WITH CORRESPONDING #( keys )
      RESULT DATA(lt_orders).

    LOOP AT lt_orders INTO DATA(ls_order) WHERE CustomerId IS INITIAL.
      APPEND VALUE #( %tky = ls_order-%tky ) TO failed-salesorder.
      APPEND VALUE #( %tky = ls_order-%tky
                      %msg = new_message_with_text(
                               severity = if_abap_behv_message=>severity-error
                               text     = 'Customer ID is required' ) )
        TO reported-salesorder.
    ENDLOOP.
  ENDMETHOD.

  METHOD setInitialValues.
    " Lesson 19
  ENDMETHOD.

  METHOD approve.
    " Lesson 20
  ENDMETHOD.
ENDCLASS.
```

The generated class also has an authorization method; Lesson 14 shows the full skeleton. See the pattern:

1. The class **inherits** from `cl_abap_behavior_handler`, a framework class.
2. The method **signatures come from the behavior definition**: `FOR VALIDATE ON SAVE`, `FOR DETERMINE ON MODIFY`, `FOR ACTION`.
3. You **implement the bodies**.
4. The framework **calls your methods** at the right moment.

`IN LOCAL MODE` matters here: a handler reading or changing its *own* business object skips the authorization and feature-control checks that apply to outside callers. That's how a determination can set a read-only field.

## Key OOP Patterns You'll Use in RAP

| OOP pattern | Where it appears in RAP |
|---|---|
| Interface / contract | Handler method signatures are fixed by the behavior definition |
| Template method | The RAP runtime decides when validations, determinations and actions run |
| Dependency injection | Test doubles replace the database and the transactional buffer in unit tests (Lesson 23) |
| Factory method | Factory actions create new instances (Lesson 20) |
| Event reaction | Determinations react to field changes (`on modify`) |

## Common Mistakes

- **"I'll skip OOP and learn RAP directly."** Every behavior implementation is a class, and every validation is a method. If interfaces and inheritance are shaky, revisit the Classic OOP lessons first.
- **Reaching for procedural habits in handlers.** `PERFORM` doesn't exist in ABAP Cloud. Put shared logic in private methods or a helper class.
- **Deep class hierarchies.** RAP keeps it flat: one handler class per entity, one method per behavior feature.
- **Forgetting `IN LOCAL MODE`** when a handler reads or changes its own BO — without it, the same checks as for an external caller apply.

## Practice

**1. Write `ZCL_TM_BULK_CALC`, another implementation of `ZIF_TM_CALCULATOR`, where items with a quantity of 5 or more get 10 percent off their line value. `apply_discount` works as in the standard calculator.**

<details><summary>Show answer</summary>

```abap
CLASS zcl_tm_bulk_calc DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES zif_tm_calculator.
ENDCLASS.

CLASS zcl_tm_bulk_calc IMPLEMENTATION.
  METHOD zif_tm_calculator~calculate_total.
    rv_total = REDUCE zif_tm_calculator=>ty_amount(
      INIT total = CONV zif_tm_calculator=>ty_amount( 0 )
      FOR ls_item IN it_items
      NEXT total = total + COND zif_tm_calculator=>ty_amount(
                             WHEN ls_item-quantity >= 5
                             THEN ls_item-quantity * ls_item-price * 9 / 10
                             ELSE ls_item-quantity * ls_item-price ) ).
  ENDMETHOD.

  METHOD zif_tm_calculator~apply_discount.
    cv_amount = cv_amount * ( 1 - iv_percentage / 100 ).
  ENDMETHOD.
ENDCLASS.
```

For the demo order, WIDGET-A becomes 5 × 49.99 × 0.9 = 224.955, stored as 224.96, so the total is 514.92 (illustrative; not executed). Swap `NEW zcl_tm_standard_calc( )` for `NEW zcl_tm_bulk_calc( )` in the demo class — nothing else changes, which is the point of the interface.

</details>

**2. Add `ZCL_TM_EXPRESS_PROCESSOR`: it rejects orders with an amount of zero or less and always charges 19.90 shipping.**

<details><summary>Show answer</summary>

```abap
CLASS zcl_tm_express_processor DEFINITION PUBLIC FINAL
  INHERITING FROM zcl_tm_order_processor CREATE PUBLIC.
  PROTECTED SECTION.
    METHODS validate_order REDEFINITION.
    METHODS calculate_shipping REDEFINITION.
  PRIVATE SECTION.
ENDCLASS.

CLASS zcl_tm_express_processor IMPLEMENTATION.
  METHOD validate_order.
    IF is_order-amount <= 0.
      RAISE EXCEPTION NEW zcx_tm_order_error( ).
    ENDIF.
  ENDMETHOD.

  METHOD calculate_shipping.
    rv_cost = '19.90'.
  ENDMETHOD.
ENDCLASS.
```

</details>

**3. A behavior definition contains `validation validateStatus on save { field Status; }` for the entity alias `SalesOrder`. Write the method declaration ADT will generate in the handler class.**

<details><summary>Show answer</summary>

```abap
METHODS validateStatus FOR VALIDATE ON SAVE
  IMPORTING keys FOR SalesOrder~validateStatus.
```

The keyword pair `FOR VALIDATE ON SAVE` and the `IMPORTING keys FOR <alias>~<name>` form follow directly from the BDEF line.

</details>

## Key Takeaways

- In ABAP Cloud you write your logic in classes; you can call released and remote function modules, but you don't build programs or subroutines.
- Interfaces fix contracts, abstract classes fix sequences. RAP handlers combine both: the framework owns the signatures and the timing, you own the bodies.
- `IN LOCAL MODE` lets a BO's own handlers bypass the checks meant for outside callers.

## Next Lesson

With your environment set up, modern syntax in hand and OOP refreshed, it's time for **CDS** — the data modeling layer of modern ABAP. In Lesson 6, we'll create TechMart's product table and our first CDS view entity.
