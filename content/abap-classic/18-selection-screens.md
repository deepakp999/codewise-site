---
title: "Selection Screens — PARAMETERS and SELECT-OPTIONS"
description: "Build user input screens for ABAP reports with PARAMETERS for single values, SELECT-OPTIONS for ranges, blocks and text symbols, input validation, and dynamic defaults."
order: 18
module: "reports-ui"
module_title: "Reports & User Interfaces"
tags: ["abap", "selection screen", "parameters", "select-options", "beginner"]
prev_slug: "table-types-structures-ranges"
next_slug: "events-in-reports"
---

# Selection Screens — PARAMETERS and SELECT-OPTIONS

## What You'll Learn
- PARAMETERS for single input values, checkboxes and radio buttons
- SELECT-OPTIONS for ranges, lists and exclusions
- Screen layout: blocks, text symbols, comments and lines
- Input validation with AT SELECTION-SCREEN
- Setting defaults at runtime with INITIALIZATION

## Why Selection Screens?

Every business report needs input: "show me Engineering employees hired since 2020". Selection screens are ABAP's built-in way to collect it. When you run a report that declares PARAMETERS or SELECT-OPTIONS, SAP generates the screen for you, shows it first, and runs your main logic after the user presses Execute (F8).

Selection screens are classic ABAP. They don't exist in ABAP Cloud ([SAP ABAP cheat sheet: Selection Screens and Classic Lists](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/20_Selection_Screens_Lists.md)), so you'll write them on a classic on-premise or private-cloud system, such as the S/4HANA trial on SAP CAL or a company sandbox (Lesson 5). The free BTP ABAP trial runs ABAP Cloud only and has no selection screens.

## PARAMETERS: Single Values

```abap
REPORT z_parameters_demo.

PARAMETERS: p_dept  TYPE zemployees-department DEFAULT 'Engineering' LOWER CASE,
            p_date  TYPE d DEFAULT sy-datum,
            p_max   TYPE i DEFAULT 100.

START-OF-SELECTION.
  WRITE: / |Department: { p_dept }|.
  WRITE: / |Key date:   { p_date DATE = ISO }|.
  WRITE: / |Max rows:   { p_max }|.
```

- A parameter name can be at most **eight characters** long.
- `TYPE zemployees-department` borrows the type, and the field label and F1 help, from the DDIC.
- **`LOWER CASE` matters.** Without it, character input is converted to uppercase when it reaches your program, so `Engineering` would arrive as `ENGINEERING` and match nothing in ZEMPLOYEES (SAP cheat sheet: "without the LOWER CASE addition, inserted character-like values are transformed to uppercase").

### Parameter Options

```abap
PARAMETERS: p_name   TYPE zemployees-name OBLIGATORY LOWER CASE,   " required field
            p_test   AS CHECKBOX DEFAULT 'X',                       " checkbox
            p_screen RADIOBUTTON GROUP out DEFAULT 'X',             " radio button, selected
            p_file   RADIOBUTTON GROUP out.                         " radio button
```

- `OBLIGATORY`: the user can't execute without filling the field.
- `AS CHECKBOX`: type `c` length 1 is used. Don't specify a length yourself; SAP doesn't allow it here.
- `RADIOBUTTON GROUP grp`: only one parameter of the group can be selected. Same type rule as checkboxes.

## SELECT-OPTIONS: Ranges

SELECT-OPTIONS accept single values, intervals, lists, patterns and exclusions:

```abap
REPORT z_employee_selection.

DATA gs_employee TYPE zemployees.     " gives SELECT-OPTIONS fields to refer to

SELECT-OPTIONS: s_empid FOR gs_employee-employee_id,
                s_hire  FOR gs_employee-hire_date.

START-OF-SELECTION.
  " s_empid and s_hire are range tables (Lesson 17)
  SELECT employee_id, name, department, hire_date
    FROM zemployees
    WHERE employee_id IN @s_empid
      AND hire_date   IN @s_hire
    ORDER BY employee_id
    INTO TABLE @DATA(lt_employees).

  WRITE: / |Found { lines( lt_employees ) } employees|.
  LOOP AT lt_employees INTO DATA(ls_emp).
    WRITE: / ls_emp-employee_id, ls_emp-name, ls_emp-hire_date.
  ENDLOOP.
```

### Output, with s_hire = 01.01.2021 to 31.12.2022 (illustrative; not executed)
```
Found 2 employees
0000000003 Charlie Brown   ...   20.03.2021
0000000004 Diana Lopez     ...   10.11.2022
```

`FOR` names a **data object** whose type the selection criterion copies (SAP: "a statically defined data object from the program", or a DDIC type name given dynamically in parentheses). That's why the program declares `gs_employee` first. The user can then enter:

- a single value (`0000000003`),
- an interval (`0000000001` to `0000000004`),
- several values or intervals (the multiple selection button),
- exclusions (the Exclude tab),
- patterns (`*Smith*` on character fields).

Each SELECT-OPTION is a range table with `SIGN`, `OPTION`, `LOW` and `HIGH`, exactly as in Lesson 17. If the user leaves it empty, `IN` matches every row. For historical reasons it's a table **with a header line**: `s_hire` alone can mean the header line, so write `s_hire[]` when you mean the table contents outside a SELECT.

Useful additions: `NO INTERVALS` removes the "to" field, `NO-EXTENSION` removes multiple selection, and `OBLIGATORY` makes the first field required.

## Screen Layout

### Blocks and Text Symbols

```abap
REPORT z_employee_screen.

DATA gs_employee TYPE zemployees.

SELECTION-SCREEN BEGIN OF BLOCK b1 WITH FRAME TITLE TEXT-001.
  PARAMETERS p_dept TYPE zemployees-department OBLIGATORY LOWER CASE.
  SELECT-OPTIONS s_hire FOR gs_employee-hire_date.
SELECTION-SCREEN END OF BLOCK b1.

SELECTION-SCREEN BEGIN OF BLOCK b2 WITH FRAME TITLE TEXT-002.
  PARAMETERS: p_max  TYPE i DEFAULT 100,
              p_test AS CHECKBOX DEFAULT 'X'.
SELECTION-SCREEN END OF BLOCK b2.
```

`TEXT-001` and `TEXT-002` are **text symbols**. Define them in the ABAP Editor via **Goto → Text Elements → Text Symbols**: 001 = "Selection", 002 = "Output options". The field labels on the left come from **Selection Texts** on the same screen; tick "Dictionary Ref." to use the DDIC label.

### Comments, Blank Lines and Lines

```abap
SELECTION-SCREEN SKIP 1.                     " blank line
SELECTION-SCREEN COMMENT /1(60) TEXT-003.    " a line of text, 60 characters wide
SELECTION-SCREEN ULINE.                      " horizontal line
```

## Input Validation

Validate in `AT SELECTION-SCREEN`, not in your main logic. A type `E` message there sends the user back to the screen with the field ready for correction:

```abap
AT SELECTION-SCREEN ON p_dept.
  " Does the department have any employees?
  SELECT SINGLE department FROM zemployees
    WHERE department = @p_dept
    INTO @DATA(lv_dept_found).
  IF sy-subrc <> 0.
    DATA(lv_msg) = |Department { p_dept } has no employees|.
    MESSAGE lv_msg TYPE 'E'.
  ENDIF.

AT SELECTION-SCREEN ON s_hire.
  " No hire dates in the future
  LOOP AT s_hire INTO DATA(ls_hire).
    IF ls_hire-low > sy-datum.
      MESSAGE 'Hire date cannot be in the future' TYPE 'E'.
    ENDIF.
  ENDLOOP.
```

`AT SELECTION-SCREEN ON field` runs when that field's value is passed to the program, and an error there keeps only that field open for input. Plain `AT SELECTION-SCREEN` runs last, after all fields are passed, and is the place for checks that involve several fields. Lesson 19 shows the whole event sequence.

## Setting Defaults at Runtime

`DEFAULT` takes fixed values. For computed defaults, use the `INITIALIZATION` event, which runs before the screen is first shown:

```abap
INITIALIZATION.
  " Default: hired in the last 365 days
  s_hire[] = VALUE #( ( sign = 'I' option = 'BT' low = sy-datum - 365 high = sy-datum ) ).
```

## Common Mistakes

- **Forgetting LOWER CASE on text parameters.** Mixed-case input arrives in uppercase and your WHERE condition finds nothing.
- **Indented `*` comments.** A `*` starts a comment only in the first column of a line. Inside an indented block, use `"` ("comments are distinguished by the preceding signs * (at the beginning of a line) and " (at any position in a line)", [SAP Help](https://help.sap.com/saphelp_nw73/helpdata/en/fc/eb2ed0358411d1829f0000e829fbfe/content.htm)).
- **`WHERE field = s_option`.** A SELECT-OPTION is a range table. Use `IN`.
- **`FOR` with a DDIC name that isn't a data object.** Declare a variable (or work area) first and refer to its component.
- **Validating in START-OF-SELECTION.** By then the screen is gone. Validate in AT SELECTION-SCREEN so the user can correct the input.
- **PARAMETERS where users need ranges.** If anyone will ever want two values or an interval, use SELECT-OPTIONS.

## Key Takeaways

- PARAMETERS give single values (max eight-character names). SELECT-OPTIONS give range tables for `WHERE ... IN`.
- Type fields from the DDIC, and add LOWER CASE to text fields.
- Group fields in blocks with text symbols as titles.
- Validate in `AT SELECTION-SCREEN [ON field]` with type `E` messages. Compute defaults in `INITIALIZATION`.

## Practice

**1. Add a SELECT-OPTION for the employee name to `z_employee_selection`, so a user can enter `*Smith*`. Make sure mixed case works.**

<details><summary>Show answer</summary>

```abap
SELECT-OPTIONS s_name FOR gs_employee-name LOWER CASE.
```

and add `AND name IN @s_name` to the WHERE clause. With `*Smith*` entered, the report finds Bob Smith. Without LOWER CASE, the pattern would arrive as `*SMITH*` and match nothing.

</details>

**2. Add a check that rejects a hire-date interval whose start is after its end, with an error on that field. (If your program already has an `AT SELECTION-SCREEN ON s_hire` block, add the loop to it: each event block should appear only once.)**

<details><summary>Show answer</summary>

```abap
AT SELECTION-SCREEN ON s_hire.
  LOOP AT s_hire INTO DATA(ls_interval) WHERE option = 'BT'.
    IF ls_interval-low > ls_interval-high.
      MESSAGE 'Hire date interval: start is after end' TYPE 'E'.
    ENDIF.
  ENDLOOP.
```

</details>

**3. Default `s_empid` to employees 1 to 5, but exclude employee 2.**

<details><summary>Show answer</summary>

```abap
INITIALIZATION.
  s_empid[] = VALUE #(
    ( sign = 'I' option = 'BT' low = '0000000001' high = '0000000005' )
    ( sign = 'E' option = 'EQ' low = '0000000002' ) ).
```

</details>

## Next Lesson

Selection screens collect input. But when exactly does each piece of code run? In **Lesson 19: Events in ABAP Reports**, we'll walk through the event model that controls every ABAP report.
