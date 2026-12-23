---
title: "Subroutines, Function Modules, and Methods"
description: "Learn ABAP's three modularization approaches: FORM/PERFORM, FUNCTION modules in SE37, and OOP with CLASS/METHOD. Understand when to use each."
order: 12
module: "abap-fundamentals"
module_title: "ABAP Language Fundamentals"
tags: ["abap", "function module", "class", "method", "modularization", "beginner"]
prev_slug: "field-symbols-and-references"
next_slug: "data-dictionary"
---

# Subroutines, Function Modules, and Methods

## What You'll Learn
- FORM/PERFORM, the legacy approach that's still everywhere in existing code
- Function modules (SE37), SAP's long-standing reusable building blocks
- Classes and methods, the modern way to structure ABAP
- When to use each, and what SAP recommends for new code

## Three Eras of ABAP Modularization

| Era | Technique | Where you meet it today |
|---|---|---|
| Oldest | FORM/PERFORM (subroutines) | Legacy reports and user exits |
| Middle | Function modules (SE37) | BAPIs, RFC, update tasks, SAP standard APIs |
| Current | Classes and methods (SE24, ADT) | All new development |

You'll meet all three in real systems, so you need to read all three. For new code, SAP's position is clear: classes and methods. SAP's own ABAP cheat sheets call subroutines "obsolete procedures" that are not usable at all in ABAP Cloud, and describe function modules as "the precursor technology of public methods in global classes" ([SAP ABAP cheat sheet: Program Flow Logic](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/13_Program_Flow_Logic.md)).

The running example is a bonus calculation: Alice earns 120000 with a 12 percent bonus, Bob earns 95000 with a 10 percent bonus.

## FORM/PERFORM: Subroutines (Legacy)

```abap
REPORT z_modularization.

START-OF-SELECTION.
  PERFORM calculate_bonus USING 120000 12.
  PERFORM calculate_bonus USING 95000 10.

FORM calculate_bonus USING pv_salary    TYPE i
                           pv_bonus_pct TYPE i.
  DATA lv_bonus TYPE i.
  lv_bonus = pv_salary * pv_bonus_pct / 100.
  WRITE: / |Salary: { pv_salary }, Bonus: { lv_bonus }|.
ENDFORM.
```

### Output (illustrative; not executed)
```
Salary: 120000, Bonus: 14400
Salary: 95000, Bonus: 9500
```

- Parameters are matched **by position**, not by name.
- `USING` and `CHANGING` parameters are passed by reference unless you write `VALUE( )`. `USING` signals "input", `CHANGING` signals "input and output". `TABLES` passes internal tables (obsolete).
- The FORM is written after the code that calls it. A FORM ends the event block before it, so put your `PERFORM` calls under `START-OF-SELECTION` and the FORMs at the end of the program.

**Coming from Python:** `FORM` is like `def`, `PERFORM` is the call. But arguments go by position only, and there are no return values.

**Don't write new FORMs.** You'll read thousands of them in existing programs, though.

## Function Modules (SE37)

Function modules are reusable procedures stored in the system, callable from any program and, if marked remote-enabled, from other systems via RFC (Lesson 25). You create them in transaction SE37 (Function Builder). They live in **function groups**, containers that hold related functions and their shared global data.

### Step 1: Create a function module

1. In SE37 choose **Goto → Function Groups → Create Group** and create `ZCW_HR` ("Codewise HR helpers"). Activate it.
2. Back in SE37, enter `Z_CALC_BONUS` and choose **Create**. Assign function group `ZCW_HR`.
3. Fill the interface tabs:

| Tab | Parameter | Typing | Notes |
|---|---|---|---|
| Import | `IV_SALARY` | `TYPE I` | tick "Pass Value" |
| Import | `IV_BONUS_PCT` | `TYPE I` | tick "Pass Value" |
| Export | `EV_BONUS` | `TYPE I` | |
| Exceptions | `INVALID_INPUT` | | "salary or percentage not valid" |

4. Write the body in the **Source code** tab and activate:

```abap
FUNCTION z_calc_bonus.
*"----------------------------------------------------------------------
*" SE37 generates the interface comment block here from the tabs above.
*"----------------------------------------------------------------------
  IF iv_salary <= 0 OR iv_bonus_pct < 0.
    RAISE invalid_input.
  ENDIF.

  ev_bonus = iv_salary * iv_bonus_pct / 100.
ENDFUNCTION.
```

`RAISE invalid_input` raises a **classic (non-class-based) exception** defined on the Exceptions tab. Function modules can instead declare class-based exceptions with RAISING. A call can't use both styles.

### Step 2: Call it

```abap
REPORT z_call_bonus_fm.

DATA lv_bonus TYPE i.

START-OF-SELECTION.
  CALL FUNCTION 'Z_CALC_BONUS'
    EXPORTING
      iv_salary     = 120000
      iv_bonus_pct  = 12
    IMPORTING
      ev_bonus      = lv_bonus
    EXCEPTIONS
      invalid_input = 1
      OTHERS        = 2.

  CASE sy-subrc.
    WHEN 0.
      WRITE: / |Bonus: { lv_bonus }|.
    WHEN 1.
      WRITE: / 'Invalid salary or bonus percentage'.
    WHEN OTHERS.
      WRITE: / 'Unexpected error in Z_CALC_BONUS'.
  ENDCASE.
```

### Output (illustrative; not executed)
```
Bonus: 14400
```

Read the call from the caller's side: you **EXPORT** values to the function's import parameters and **IMPORT** results from its export parameters. Three rules catch every beginner:

1. **No inline declarations in CALL FUNCTION.** `IMPORTING ev_bonus = DATA(lv_bonus)` is a syntax error. SAP's keyword documentation: "Unlike in method calls, no writable expressions and no inline declarations can be specified" ([ABAP Keyword Documentation, CALL FUNCTION parameter list](https://help.sap.com/doc/abapdocu_752_index_htm/latest/en-US/abapcall_function_parameter.htm)). Declare the target with `DATA` first, as above.
2. **Names and types are checked at runtime, not by the compiler.** A misspelled parameter name or a wrong type compiles fine and dumps when the call runs (SAP cheat sheet: "Incorrectly provided function module names or parameters are not checked until runtime"). Type your variables exactly like the interface. The **Pattern** button in the ABAP Editor inserts a correct call skeleton for you.
3. **Classic exceptions set sy-subrc; they are not caught by TRY/CATCH.** You handle them with the `EXCEPTIONS` list, where each one gets a number that lands in `sy-subrc`. `OTHERS` catches every exception you didn't list. `TRY ... CATCH` works only for class-based exceptions, which a function module declares with RAISING. Add `OTHERS` to every call of an FM with classic exceptions, so none goes unhandled.

### A standard function module: conversion exits

```abap
REPORT z_alpha_output.

DATA lv_formatted TYPE c LENGTH 10.

START-OF-SELECTION.
  CALL FUNCTION 'CONVERSION_EXIT_ALPHA_OUTPUT'
    EXPORTING
      input  = '0000001234'
    IMPORTING
      output = lv_formatted.

  WRITE: / |Formatted: { lv_formatted }|.
```

### Output (illustrative; not executed)
```
Formatted: 1234
```

The ALPHA conversion exit strips leading zeros for display (`..._OUTPUT`) and adds them back for storage (`..._INPUT`). You'll use it for customer, vendor and document numbers. In modern code a string template does the same job without a call: `|{ lv_id ALPHA = OUT }|`.

**Coming from Python:** Function modules are like library functions, but stored in the SAP database rather than in files, and called with a verbose keyword syntax instead of `result = f(args)`.

Function modules you'll meet often: `CONVERSION_EXIT_ALPHA_INPUT`/`_OUTPUT` (leading zeros), `POPUP_TO_CONFIRM` (yes/no dialog), `READ_TEXT` (long texts), and BAPIs such as `BAPI_TRANSACTION_COMMIT` (Lesson 24).

## Classes and Methods: Modern ABAP

```abap
REPORT z_employee_class.

CLASS lcl_employee DEFINITION.
  PUBLIC SECTION.
    METHODS: constructor IMPORTING iv_name   TYPE string
                                   iv_salary TYPE i,
             get_name    RETURNING VALUE(rv_name)   TYPE string,
             get_salary  RETURNING VALUE(rv_salary) TYPE i,
             give_raise  IMPORTING iv_percentage    TYPE i,
             display.
  PRIVATE SECTION.
    DATA: mv_name   TYPE string,
          mv_salary TYPE i.
ENDCLASS.

CLASS lcl_employee IMPLEMENTATION.
  METHOD constructor.
    mv_name   = iv_name.
    mv_salary = iv_salary.
  ENDMETHOD.

  METHOD get_name.
    rv_name = mv_name.
  ENDMETHOD.

  METHOD get_salary.
    rv_salary = mv_salary.
  ENDMETHOD.

  METHOD give_raise.
    mv_salary = mv_salary + mv_salary * iv_percentage / 100.
  ENDMETHOD.

  METHOD display.
    WRITE: / |{ mv_name }: { mv_salary }|.
  ENDMETHOD.
ENDCLASS.

START-OF-SELECTION.
  DATA(lo_alice) = NEW lcl_employee( iv_name = `Alice` iv_salary = 120000 ).
  lo_alice->display( ).

  lo_alice->give_raise( 10 ).
  lo_alice->display( ).

  WRITE: / |Name: { lo_alice->get_name( ) }|.
```

### Output (illustrative; not executed)
```
Alice: 120000
Alice: 132000
Name: Alice
```

Note the backquotes in `` `Alice` ``: that's a string literal, matching the `TYPE string` parameter. Method parameters are checked by the compiler, so a wrong name or type is a syntax error, not a runtime dump.

**Coming from Java:** `DEFINITION` = class declaration, `IMPLEMENTATION` = method bodies, `PUBLIC SECTION` / `PRIVATE SECTION` = access modifiers, `->` = member access. The main differences are the parameter keywords and the split between definition and implementation.

**Coming from Python:** ABAP has no explicit `self`. Attributes are just names, which is why the `mv_` ("member variable") prefix convention exists.

### Naming Conventions

| Prefix | Meaning |
|---|---|
| `lcl_` / `zcl_` | Local class (in a program) / global class (SE24 or ADT) |
| `lif_` / `zif_` | Local / global interface |
| `lo_` | Local object reference |
| `mv_` | Member variable (instance attribute) |
| `iv_` / `ev_` / `cv_` / `rv_` | Importing / exporting / changing / returning parameter |

These are conventions, not syntax rules.

## Static Methods

Returning parameters must be passed by value and must be **completely typed** (SAP cheat sheet: "the parameter must be completely typed"). `TYPE p` alone is generic (no length or decimals), so `RETURNING VALUE(rv_tax) TYPE p` is a syntax error. Define a complete type first:

```abap
REPORT z_static_method.

CLASS lcl_math DEFINITION.
  PUBLIC SECTION.
    TYPES ty_amount TYPE p LENGTH 8 DECIMALS 2.
    CLASS-METHODS calculate_tax IMPORTING iv_amount     TYPE ty_amount
                                RETURNING VALUE(rv_tax) TYPE ty_amount.
ENDCLASS.

CLASS lcl_math IMPLEMENTATION.
  METHOD calculate_tax.
    rv_tax = iv_amount * 30 / 100.
  ENDMETHOD.
ENDCLASS.

START-OF-SELECTION.
  DATA lv_amount TYPE lcl_math=>ty_amount VALUE '100000.00'.

  DATA(lv_tax) = lcl_math=>calculate_tax( lv_amount ).
  WRITE: / |Tax: { lv_tax }|.
```

### Output (illustrative; not executed)
```
Tax: 30000.00
```

`=>` calls a static method (like Java's `ClassName.method()`). `->` calls an instance method (`object.method()`).

## Interfaces

```abap
REPORT z_interface_demo.

INTERFACE lif_displayable.
  METHODS display.
ENDINTERFACE.

CLASS lcl_product DEFINITION.
  PUBLIC SECTION.
    INTERFACES lif_displayable.
    METHODS constructor IMPORTING iv_name TYPE string.
  PRIVATE SECTION.
    DATA mv_name TYPE string.
ENDCLASS.

CLASS lcl_product IMPLEMENTATION.
  METHOD constructor.
    mv_name = iv_name.
  ENDMETHOD.

  METHOD lif_displayable~display.
    WRITE: / |Product: { mv_name }|.
  ENDMETHOD.
ENDCLASS.

START-OF-SELECTION.
  DATA lo_display TYPE REF TO lif_displayable.

  lo_display = NEW lcl_product( `Laptop` ).
  lo_display->display( ).
```

### Output (illustrative; not executed)
```
Product: Laptop
```

`lif_displayable~display` means "the display method from interface lif_displayable". Through an interface reference (`lo_display`) you call it simply as `display( )`.

## Which Approach for Which Situation?

| Situation | Use |
|---|---|
| New code | Classes and methods |
| Code that must be called via RFC | RFC-enabled function module, with the logic in a class it calls |
| Calling SAP BAPIs | `CALL FUNCTION` (BAPIs are function modules) |
| Changing legacy code | Match the existing style for small fixes; put new logic in a class |
| Reusable across programs | Global class in SE24 or ADT |

## Common Mistakes

- **Writing new FORMs.** They're obsolete. A local class with one static method is just as short.
- **Inline declarations in CALL FUNCTION.** Not allowed. Declare the target first.
- **Leaving out EXCEPTIONS (and OTHERS) on a function module with classic exceptions.** A classic exception that your call doesn't handle ends the program with a runtime error. TRY/CATCH won't help.
- **Generic return types.** `RETURNING VALUE(r) TYPE p` (or `TYPE c`) doesn't compile. Use a complete type.
- **Putting everything in PUBLIC SECTION.** Keep state and helpers private.
- **Confusing `->` and `=>`.** `->` for instance members, `=>` for static members.

## Key Takeaways

- FORM/PERFORM is legacy: read it, don't write it.
- Function modules are SAP's classic API layer. Call them with EXPORTING/IMPORTING/CHANGING/TABLES/EXCEPTIONS, declared variables, and `sy-subrc` checks.
- Classes and methods are the modern standard. The compiler checks their parameters.
- Method parameters use IMPORTING/EXPORTING/CHANGING/RETURNING/RAISING. RETURNING must be by value and completely typed.

## Practice

**1. Rewrite the `calculate_bonus` FORM as a static method `lcl_bonus=>calculate( )` that returns the bonus. Print Alice's and Bob's bonuses.**

<details><summary>Show answer</summary>

```abap
REPORT z_bonus_class.

CLASS lcl_bonus DEFINITION.
  PUBLIC SECTION.
    CLASS-METHODS calculate IMPORTING iv_salary       TYPE i
                                      iv_bonus_pct    TYPE i
                            RETURNING VALUE(rv_bonus) TYPE i.
ENDCLASS.

CLASS lcl_bonus IMPLEMENTATION.
  METHOD calculate.
    rv_bonus = iv_salary * iv_bonus_pct / 100.
  ENDMETHOD.
ENDCLASS.

START-OF-SELECTION.
  WRITE: / |Alice: { lcl_bonus=>calculate( iv_salary = 120000 iv_bonus_pct = 12 ) }|.
  WRITE: / |Bob: { lcl_bonus=>calculate( iv_salary = 95000 iv_bonus_pct = 10 ) }|.
```

Expected result: 14400 and 9500, the same as the FORM.

</details>

**2. This call doesn't compile. Fix it.**

```abap
CALL FUNCTION 'Z_CALC_BONUS'
  EXPORTING iv_salary = 95000 iv_bonus_pct = 10
  IMPORTING ev_bonus  = DATA(lv_bob_bonus).
```

<details><summary>Show answer</summary>

```abap
DATA lv_bob_bonus TYPE i.

CALL FUNCTION 'Z_CALC_BONUS'
  EXPORTING
    iv_salary     = 95000
    iv_bonus_pct  = 10
  IMPORTING
    ev_bonus      = lv_bob_bonus
  EXCEPTIONS
    invalid_input = 1
    OTHERS        = 2.

IF sy-subrc <> 0.
  WRITE: / 'Bonus could not be calculated'.
ENDIF.
```

Inline declarations aren't allowed in CALL FUNCTION, so the target is declared first. The EXCEPTIONS list handles `INVALID_INPUT`.

</details>

**3. Call `Z_CALC_BONUS` with a salary of 0 and print which `sy-subrc` you get and why.**

<details><summary>Show answer</summary>

```abap
DATA lv_zero_bonus TYPE i.

CALL FUNCTION 'Z_CALC_BONUS'
  EXPORTING
    iv_salary     = 0
    iv_bonus_pct  = 12
  IMPORTING
    ev_bonus      = lv_zero_bonus
  EXCEPTIONS
    invalid_input = 1
    OTHERS        = 2.

WRITE: / |sy-subrc = { sy-subrc }|.
```

The FM raises `INVALID_INPUT` because the salary isn't above 0, and the EXCEPTIONS list maps it to 1, so the program prints `sy-subrc = 1`.

</details>

## Next Lesson

Module 2 is complete. You now know ABAP's core language: variables, strings, control flow, internal tables, field symbols and modularization. In **Module 3**, we go to where the data lives, starting with **Lesson 13: The ABAP Data Dictionary (SE11)**.
