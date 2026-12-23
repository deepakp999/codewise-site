---
title: "Function Modules and Function Groups — Deep Dive"
description: "Build SAP function modules in SE37: function groups, dictionary-typed interfaces, classic exceptions, RFC-enabled modules and shared global data."
order: 23
module: "integration"
module_title: "Integration & Communication"
tags: ["abap", "function module", "se37", "function group", "rfc", "intermediate"]
prev_slug: "alv-oo"
next_slug: "bapis"
---

# Function Modules and Function Groups — Deep Dive

## What You'll Learn
- How to create a function module with a dictionary-typed interface in SE37
- Why the interface should use dictionary types
- Classic exceptions, and why `TRY ... CATCH` doesn't catch them
- What changes when a function module is RFC-enabled
- How function modules in one group share global data

## What Are Function Modules?

Function modules are reusable procedures stored in the repository, callable from any program and testable on their own in SE37. Each one has a formal interface: importing, exporting and changing parameters, and exceptions. You've already called a few (`CONVERSION_EXIT_ALPHA_OUTPUT` in Lesson 12, `REUSE_ALV_GRID_DISPLAY` in Lesson 21).

For new reusable logic inside one system, classes are the modern choice (Lesson 12). Function modules still matter because three technologies in this module are built on them: BAPIs (Lesson 24), RFC (Lesson 25) and IDoc processing (Lesson 26). A class method can't be called remotely; a function module can.

Lesson 12 built a minimal `Z_CALC_BONUS` typed with `TYPE I`. This lesson builds its grown-up sibling, `Z_CALCULATE_BONUS`, with a dictionary-typed interface, a rating rule and RFC support. Later lessons reuse it.

## Step 1: Dictionary Types for the Interface

An interface typed with dictionary types can be called from anywhere, including remotely. Interfaces typed with built-in types such as `P DECIMALS 2` are a dead end as soon as you want RFC, so start with dictionary types.

For the amounts, refer to the table field you already have: `ZEMPLOYEES-SALARY` (CURR 13,2) from Lesson 13. A parameter typed with a table field gets that field's type and length. For the percentage, create one data element in SE11:

- **Data element** `ZBONUS_PCT`, short text "Bonus percentage"
- **Domain** `ZBONUS_PCT`, data type DEC, length 4, 1 decimal place (values up to 999.9)

The rating and years use SAP's standard data elements `CHAR1` (one character) and `INT4` (4-byte integer).

## Step 2: The Function Group

Function modules live in function groups, which are containers that also hold shared global data. Reuse the group `ZCW_HR` ("Codewise HR helpers") from Lesson 12, which already holds `Z_CALC_BONUS`. If you skipped that lesson, create it in SE37 with *Goto → Function Groups → Create Group*, in package `$TMP`, and activate it.

## Step 3: Create the Function Module

In SE37 enter `Z_CALCULATE_BONUS`, choose *Create*, assign group `ZCW_HR` and the short text "Calculate employee bonus". Fill the tabs:

**Import**

| Parameter | Typing | Associated type | Optional | Pass value |
|---|---|---|---|---|
| IV_SALARY | TYPE | ZEMPLOYEES-SALARY | | ✓ |
| IV_RATING | TYPE | CHAR1 | | ✓ |
| IV_YEARS | TYPE | INT4 | ✓ | ✓ |

**Export**

| Parameter | Typing | Associated type | Pass value |
|---|---|---|---|
| EV_BONUS | TYPE | ZEMPLOYEES-SALARY | ✓ |
| EV_BONUS_PCT | TYPE | ZBONUS_PCT | ✓ |

**Exceptions:** `INVALID_RATING` (rating must be A, B or C) and `SALARY_NOT_POSITIVE`.

## Step 4: Write the Code

SE37 generates the comment block at the top from the tabs; you write everything after it.

```abap
FUNCTION z_calculate_bonus.
*"----------------------------------------------------------------------
*"*"Local Interface:
*"  IMPORTING
*"     VALUE(IV_SALARY) TYPE  ZEMPLOYEES-SALARY
*"     VALUE(IV_RATING) TYPE  CHAR1
*"     VALUE(IV_YEARS) TYPE  INT4 OPTIONAL
*"  EXPORTING
*"     VALUE(EV_BONUS) TYPE  ZEMPLOYEES-SALARY
*"     VALUE(EV_BONUS_PCT) TYPE  ZBONUS_PCT
*"  EXCEPTIONS
*"      INVALID_RATING
*"      SALARY_NOT_POSITIVE
*"----------------------------------------------------------------------

  IF iv_salary <= 0.
    RAISE salary_not_positive.
  ENDIF.

  " Base percentage from the performance rating
  CASE iv_rating.
    WHEN 'A'.
      ev_bonus_pct = 20.
    WHEN 'B'.
      ev_bonus_pct = 12.
    WHEN 'C'.
      ev_bonus_pct = 5.
    WHEN OTHERS.
      RAISE invalid_rating.
  ENDCASE.

  " Loyalty: half a percentage point per year of service
  IF iv_years IS SUPPLIED AND iv_years > 0.
    ev_bonus_pct = ev_bonus_pct + iv_years / 2.
  ENDIF.

  ev_bonus = iv_salary * ev_bonus_pct / 100.

ENDFUNCTION.
```

`iv_years / 2` gives 2.5 for five years, not 2: the target `ev_bonus_pct` is a packed number with a decimal place, and ABAP picks the calculation type from all operands of the assignment, including the target.

## Step 5: Activate and Test

Activate (Ctrl+F3), then test (F8). SE37's test screen lets you type parameter values and shows the exports, or the exception raised. Try rating `D` to see `INVALID_RATING`.

## Calling the Function Module

```abap
REPORT z_call_bonus.

DATA: lv_salary    TYPE zemployees-salary VALUE 120000,
      lv_bonus     TYPE zemployees-salary,
      lv_bonus_pct TYPE zbonus_pct.

CALL FUNCTION 'Z_CALCULATE_BONUS'
  EXPORTING
    iv_salary           = lv_salary
    iv_rating           = 'A'
    iv_years            = 5
  IMPORTING
    ev_bonus            = lv_bonus
    ev_bonus_pct        = lv_bonus_pct
  EXCEPTIONS
    invalid_rating      = 1
    salary_not_positive = 2
    OTHERS              = 3.

CASE sy-subrc.
  WHEN 0.
    WRITE: / |Bonus: { lv_bonus } ({ lv_bonus_pct }%)|.
  WHEN 1.
    WRITE: / 'Error: invalid rating'.
  WHEN 2.
    WRITE: / 'Error: salary must be positive'.
  WHEN OTHERS.
    WRITE: / 'Unknown error'.
ENDCASE.
```

```
Output (illustrative; not executed)
Bonus: 27000.00 (22.5%)
```

Alice's 120,000 with rating A and five years gives 20 + 2.5 = 22.5 %, so 27,000. A string template without formatting options prints numbers without thousands separators, which is why it shows `27000.00`.

Two rules that differ from method calls:

- **Declare variables first.** The [keyword documentation](https://help.sap.com/doc/abapdocu_752_index_htm/latest/en-US/abapcall_function_parameter.htm) says that after `IMPORTING` in `CALL FUNCTION` no inline declarations are possible. `ev_bonus = DATA(lv_bonus)` is a syntax error.
- **Classic exceptions aren't exception classes.** `RAISE invalid_rating` sets `sy-subrc` through the `EXCEPTIONS` list. A `TRY ... CATCH` block around the call doesn't catch it. If the caller omits the `EXCEPTIONS` list and the exception is raised, the program ends with a short dump.

Parameter directions read from the function module's side: the caller **exports** to its `IMPORTING` parameters and **imports** from its `EXPORTING` parameters.

## RFC-Enabled Function Modules

To call a function module from another system, or from a non-ABAP program, set *Processing Type → Remote-Enabled Module* on the Attributes tab. RFC-enabled modules have extra rules: every parameter is passed by value, and parameters must be typed with dictionary types. That's why Step 1 mattered.

```abap
DATA lv_rfc_message TYPE c LENGTH 255.

CALL FUNCTION 'Z_CALCULATE_BONUS'
  DESTINATION 'Z_HR_REMOTE'          " RFC destination maintained in SM59
  EXPORTING
    iv_salary             = lv_salary
    iv_rating             = 'A'
  IMPORTING
    ev_bonus              = lv_bonus
  EXCEPTIONS
    communication_failure = 1 MESSAGE lv_rfc_message
    system_failure        = 2 MESSAGE lv_rfc_message
    invalid_rating        = 3
    salary_not_positive   = 4
    OTHERS                = 5.
```

`communication_failure` (network, logon) and `system_failure` (a dump in the remote system) exist only for remote calls. The `MESSAGE` field must be [a flat character-like field](https://eduardocopat.github.io/abap-docs/7.54/abapcall_function_destination_para) (keyword documentation, 7.54 mirror), so it's declared up front. Lesson 25 covers destinations and the RFC variants.

### Calling ABAP from other languages

SAP's supported connectors for external programs are the [SAP NetWeaver RFC SDK](https://support.sap.com/en/product/connectors) for C/C++, the SAP Java Connector (JCo) and the SAP Connector for Microsoft .NET (NCo). The open-source Python wrapper **PyRFC**, which many older tutorials use, [was archived by SAP on 28 May 2026](https://github.com/SAP/PyRFC) and is no longer maintained; the Node.js wrapper [node-rfc](https://github.com/SAP/node-rfc) was archived the same day. For a new Python or JavaScript integration, plan on one of the supported connectors or on an HTTP-based API (OData or REST) instead.

## Function Group Global Data

Function modules in the same group share the data declared in the group's TOP include (`LZCW_HRTOP`):

```abap
FUNCTION-POOL zcw_hr.

DATA gv_bonus_calls TYPE i.   " Visible to every function module in ZCW_HR
```

If `Z_CALCULATE_BONUS` adds 1 to `gv_bonus_calls`, another module in the group can read the count. The data lives as long as the group is loaded in the caller's internal session, so it works as a cache within one program run. It's also a trap: a value left over from an earlier call can change the result of a later one.

## Finding Standard Function Modules

- **SE37 with wildcards:** `*ALPHA*`, `BAPI_SALESORDER*`
- **Function groups:** browse the group of a module you know; related modules sit together
- **Documentation:** SE37 → *Function Module Documentation*

Before you build on a standard function module, check that it's documented and meant for customer use. BAPIs (next lesson) are; many internal modules aren't, and they can change in an upgrade.

## Common Mistakes

- **No `EXCEPTIONS` list.** An unhandled classic exception is a short dump. Always map the exceptions you know, plus `OTHERS`.
- **Built-in types in the interface.** They block RFC and make the interface harder to read. Use data elements.
- **`TABLES` parameters in new modules.** They are obsolete and only accept standard tables. Use `EXPORTING` or `CHANGING` with a dictionary table type.
- **Huge RFC interfaces.** Everything is serialised over the network. Send what the receiver needs, not whole master-data tables.

## Practice

**1.** Add an exception `YEARS_NEGATIVE` to `Z_CALCULATE_BONUS` and raise it when `iv_years` is supplied and below zero. Update the call in `z_call_bonus`.

<details><summary>Show answer</summary>

Add `YEARS_NEGATIVE` on the Exceptions tab, then at the start of the code:

```abap
  IF iv_years IS SUPPLIED AND iv_years < 0.
    RAISE years_negative.
  ENDIF.
```

In the caller, list it before `OTHERS` and give it its own return code:

```abap
  EXCEPTIONS
    invalid_rating      = 1
    salary_not_positive = 2
    years_negative      = 3
    OTHERS              = 4.
```

</details>

**2.** You only have one system. Make `Z_CALCULATE_BONUS` remote-enabled and call it through RFC anyway.

<details><summary>Show answer</summary>

Set the processing type to *Remote-Enabled Module* and activate. Then call it with the predefined destination `NONE`, which runs the call through the RFC interface in a new session of your own system:

```abap
REPORT z_call_bonus_rfc.

DATA: lv_salary      TYPE zemployees-salary VALUE 95000,
      lv_bonus       TYPE zemployees-salary,
      lv_rfc_message TYPE c LENGTH 255.

CALL FUNCTION 'Z_CALCULATE_BONUS'
  DESTINATION 'NONE'
  EXPORTING
    iv_salary             = lv_salary
    iv_rating             = 'B'
  IMPORTING
    ev_bonus              = lv_bonus
  EXCEPTIONS
    communication_failure = 1 MESSAGE lv_rfc_message
    system_failure        = 2 MESSAGE lv_rfc_message
    OTHERS                = 3.

IF sy-subrc = 0.
  WRITE: / |Bonus via RFC: { lv_bonus }|.
ELSE.
  WRITE: / |RFC failed: { lv_rfc_message }|.
ENDIF.
```

Bob's 95,000 at rating B (12 %) gives `Bonus via RFC: 11400.00` (illustrative; not executed).

</details>

**3.** Compute the bonus for every employee in `ZEMPLOYEES`, using rating B for everyone, and print the total.

<details><summary>Show answer</summary>

```abap
REPORT z_bonus_all.

DATA: lv_bonus TYPE zemployees-salary,
      lv_total TYPE zemployees-salary.

SELECT employee_id, name, salary FROM zemployees
  ORDER BY employee_id
  INTO TABLE @DATA(lt_employees).

LOOP AT lt_employees INTO DATA(ls_employee).
  CALL FUNCTION 'Z_CALCULATE_BONUS'
    EXPORTING
      iv_salary           = ls_employee-salary
      iv_rating           = 'B'
    IMPORTING
      ev_bonus            = lv_bonus
    EXCEPTIONS
      invalid_rating      = 1
      salary_not_positive = 2
      OTHERS              = 3.
  IF sy-subrc = 0.
    lv_total = lv_total + lv_bonus.
    WRITE: / ls_employee-name, lv_bonus.
  ENDIF.
ENDLOOP.

WRITE: / |Total bonus: { lv_total }|.
```

With the five course employees (525,000 in salaries) the total is 63,000.00 (illustrative; not executed). A local call in a loop is fine; the same loop over RFC would cross the network once per employee (see Lesson 25).

</details>

## Key Takeaways

- Function modules live in function groups and share the group's global data.
- Type the interface with data elements; it's required for RFC and clearer for everyone else.
- Classic exceptions come back through `sy-subrc` and the `EXCEPTIONS` list, not through `TRY ... CATCH`.
- Declare actual parameters before `CALL FUNCTION`: inline declarations aren't allowed there.
- PyRFC and node-rfc are archived; external programs should use SAP's supported connectors or HTTP APIs.

## Next Lesson

SAP ships thousands of function modules. The ones designed as stable business interfaces are **BAPIs**. In **Lesson 24: BAPIs — SAP's Standard APIs**, you'll call them to read and create business documents.
