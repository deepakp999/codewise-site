---
title: "Events in ABAP Reports"
description: "Understand the ABAP report execution model: LOAD-OF-PROGRAM, INITIALIZATION, AT SELECTION-SCREEN OUTPUT, AT SELECTION-SCREEN, START-OF-SELECTION, END-OF-SELECTION, TOP-OF-PAGE and list events."
order: 19
module: "reports-ui"
module_title: "Reports & User Interfaces"
tags: ["abap", "events", "start-of-selection", "report", "execution model", "beginner"]
prev_slug: "selection-screens"
next_slug: "classical-reports"
---

# Events in ABAP Reports

## What You'll Learn
- The event-driven execution model of executable programs (reports)
- The events in the order the runtime raises them, including AT SELECTION-SCREEN OUTPUT
- Where TOP-OF-PAGE really fits
- What happens to code that isn't in any event block
- A clean structure for your reports

## The Report Execution Flow

An ABAP report doesn't simply run top to bottom like a Python script. The runtime raises **events** at fixed points, and runs the **event block** you wrote for each one. An event block starts with its keyword and ends where the next processing block starts; there's no closing statement. The order of the blocks in your source code doesn't matter.

```
Program is loaded
  LOAD-OF-PROGRAM             program constructor (rarely needed in reports)
  INITIALIZATION              set start values the DEFAULT addition can't express

Selection screen processing
  AT SELECTION-SCREEN OUTPUT  before the screen is displayed (PBO): change screen fields
      ... screen shown, user enters values, presses F8 ...
  AT SELECTION-SCREEN ON ...  per field / block / radio button group
  AT SELECTION-SCREEN         last: all input is in the program, cross-field checks
      ↳ an E message here shows the screen again (OUTPUT runs again first)

Main processing
  START-OF-SELECTION          read data, process it, write the list
      ↳ TOP-OF-PAGE           raised at the first output on each new page,
                              BEFORE that output is written
  END-OF-SELECTION            after START-OF-SELECTION (see below)

List display
  the list is shown to the user
  AT LINE-SELECTION / AT USER-COMMAND   user actions on the displayed list
```

This follows SAP's description of the event blocks: INITIALIZATION is called "directly after LOAD-OF-PROGRAM and before selection screen processing", AT SELECTION-SCREEN OUTPUT is called by "the dynpro event PBO of a selection screen after INITIALIZATION", plain AT SELECTION-SCREEN is "called as last event in the selection screen processing", and TOP-OF-PAGE is called "when a basic list is created and when a new page begins" ([SAP ABAP cheat sheet: Selection Screens and Classic Lists](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/20_Selection_Screens_Lists.md)).

The common misconception is a TOP-OF-PAGE box drawn *after* the list appears. It belongs inside list creation: your first `WRITE` in START-OF-SELECTION starts page 1, the runtime runs TOP-OF-PAGE first, and only then writes your line.

## A Complete Example

```abap
REPORT z_events_demo NO STANDARD PAGE HEADING.

DATA: gv_salary    TYPE zemployees-salary,      " reference field for s_sal
      gt_employees TYPE STANDARD TABLE OF zemployees WITH EMPTY KEY.

PARAMETERS p_dept TYPE zemployees-department LOWER CASE.
SELECT-OPTIONS s_sal FOR gv_salary.

INITIALIZATION.
  " Start values that DEFAULT can't express
  p_dept  = 'Engineering'.
  s_sal[] = VALUE #( ( sign = 'I' option = 'GE' low = '80000.00' ) ).

AT SELECTION-SCREEN OUTPUT.
  " Runs before each display of the screen: highlight the department field
  LOOP AT SCREEN INTO DATA(ls_screen).
    IF ls_screen-name = 'P_DEPT'.
      ls_screen-intensified = '1'.
      MODIFY SCREEN FROM ls_screen.
    ENDIF.
  ENDLOOP.

AT SELECTION-SCREEN.
  " Runs after F8, before START-OF-SELECTION
  IF p_dept IS INITIAL.
    MESSAGE 'Enter a department' TYPE 'E'.
  ENDIF.

START-OF-SELECTION.
  SELECT * FROM zemployees
    WHERE department = @p_dept
      AND salary IN @s_sal
    ORDER BY employee_id
    INTO TABLE @gt_employees.

  LOOP AT gt_employees INTO DATA(ls_emp).
    WRITE: / ls_emp-name(20), ls_emp-salary, ls_emp-currency.   " first WRITE triggers TOP-OF-PAGE
  ENDLOOP.

TOP-OF-PAGE.
  WRITE: / |Employees in { p_dept }|, 50 |Page { sy-pagno }|.
  ULINE.

END-OF-SELECTION.
  ULINE.
  WRITE: / |Employees listed: { lines( gt_employees ) }|.
```

### Output, with the course data and the defaults (illustrative; not executed)
```
Employees in Engineering                         Page 1
-----------------------------------------------------------------
Alice Johnson           120,000.00  USD
Charlie Brown           130,000.00  USD
-----------------------------------------------------------------
Employees listed: 2
```

The amount format (`120,000.00` or `120.000,00`) depends on the user's settings. `NO STANDARD PAGE HEADING` suppresses SAP's default page header, so only your TOP-OF-PAGE header appears.

Two details worth noticing:
- **Declarations are global.** `gt_employees` is declared at the top, not inside START-OF-SELECTION. Data declared inside an event block is global anyway (except in AT SELECTION-SCREEN blocks), so SAP recommends putting declarations in the global declaration part.
- **`s_sal` needs a data object.** `SELECT-OPTIONS ... FOR` refers to `gv_salary`. An expression like `FOR ( CONV i( 0 ) )` is not valid: inside the parentheses only the *name* of a DDIC type can be given, and literals and expressions are not evaluated (Lesson 18).

## The Events One by One

### LOAD-OF-PROGRAM
Runs once when the program is loaded. For reports, SAP recommends INITIALIZATION for start values instead, "since the start values for parameters and selection criteria are set after LOAD-OF-PROGRAM". Anything you set here could be overwritten by a DEFAULT.

### INITIALIZATION
Runs once, before the selection screen is first shown. Use it for computed defaults such as "last 30 days" or "the user's own department". Don't read large amounts of data here: the user may never press Execute.

### AT SELECTION-SCREEN OUTPUT
Runs before **every** display of the selection screen, including after an error message. Use it to change screen elements with `LOOP AT SCREEN` / `MODIFY SCREEN`: hide fields, make them read-only, highlight them.

### AT SELECTION-SCREEN (ON field | ON BLOCK | ON RADIOBUTTON GROUP)
Validation. The `ON` variants run when that field, block or group is passed to the program. Plain `AT SELECTION-SCREEN` runs last. A type `E` message returns the user to the screen.

### START-OF-SELECTION
The main event: read data, process it, write output. Every statement that isn't inside another event block also belongs here (SAP: "All statements are implicitly assigned to this block unless they are explicitly assigned to another block").

### TOP-OF-PAGE
Raised during list creation, at the first output on each new page (and once for the first page). Use it for column headers and page numbers. `END-OF-PAGE` is its counterpart for page footers; it needs a footer area reserved with `LINE-COUNT` (Lesson 20).

### END-OF-SELECTION
Raised after START-OF-SELECTION. SAP's keyword documentation says this statement "is only intended for use in executable programs that are associated with a logical database" ([ABAP Keyword Documentation](https://help.sap.com/doc/abapdocu_750_index_htm/7.50/en-US/abapend-of-selection.htm)), the old mechanism in which a separate program fed records into GET events. You'll see END-OF-SELECTION in many existing reports for totals. In new reports without a logical database, write the summary at the end of START-OF-SELECTION, or better, in a method you call from there.

## When You Don't Write Any Events

```abap
REPORT z_simple.

PARAMETERS p_name TYPE string DEFAULT `World` LOWER CASE.

WRITE: / |Hello, { p_name }|.
```

This works: the WRITE isn't in an event block, so it's implicitly part of START-OF-SELECTION and runs after the user presses Execute. That's true whether the statement stands before or after the PARAMETERS line. Being explicit with `START-OF-SELECTION.` makes it obvious to the next reader, and SAP recommends it "to improve readability".

## A Recommended Structure

```abap
REPORT z_well_structured NO STANDARD PAGE HEADING.

*----------------------------------------------------------------------*
* Declarations
*----------------------------------------------------------------------*
DATA gt_result TYPE STANDARD TABLE OF zemployees WITH EMPTY KEY.

*----------------------------------------------------------------------*
* Selection screen
*----------------------------------------------------------------------*
SELECTION-SCREEN BEGIN OF BLOCK b1 WITH FRAME TITLE TEXT-001.
  PARAMETERS p_dept TYPE zemployees-department OBLIGATORY LOWER CASE.
SELECTION-SCREEN END OF BLOCK b1.

*----------------------------------------------------------------------*
* Events
*----------------------------------------------------------------------*
INITIALIZATION.
  p_dept = 'Engineering'.

AT SELECTION-SCREEN.
  " cross-field checks go here

START-OF-SELECTION.
  SELECT * FROM zemployees WHERE department = @p_dept INTO TABLE @gt_result.
  LOOP AT gt_result INTO DATA(ls_result).
    WRITE: / ls_result-name.
  ENDLOOP.
  WRITE: / |Total: { lines( gt_result ) }|.
```

The section banners start with `*` in column 1. Comments inside the indented event blocks use `"`, because a `*` comment must start at the beginning of the line (Lesson 18).

As your reports grow, move the logic out of the event blocks into a local class (Lesson 12) and keep each event block to one or two method calls.

## Common Mistakes

- **Reading the database in INITIALIZATION.** It runs before the user enters anything, possibly for nothing. Read in START-OF-SELECTION.
- **Expecting code outside events to run "during initialization".** It runs in START-OF-SELECTION.
- **Drawing TOP-OF-PAGE after the list.** It's raised while the list is being written, before the first line of each page.
- **Setting screen attributes in AT SELECTION-SCREEN.** Screen changes belong in AT SELECTION-SCREEN OUTPUT, which runs before each display.
- **Using TOP-OF-PAGE with ALV.** TOP-OF-PAGE serves classical WRITE lists. ALV reports (Lessons 21–22) build headers differently.

## Key Takeaways

- The runtime raises events; you write event blocks. Source order doesn't matter.
- Order: LOAD-OF-PROGRAM → INITIALIZATION → AT SELECTION-SCREEN OUTPUT → (user input) → AT SELECTION-SCREEN ON … → AT SELECTION-SCREEN → START-OF-SELECTION (with TOP-OF-PAGE at each new page) → END-OF-SELECTION → list display.
- Statements outside any event block belong to START-OF-SELECTION.
- END-OF-SELECTION is meant for logical-database programs. Put totals at the end of START-OF-SELECTION in new code.

## Practice

**1. In `z_events_demo`, reject the input if the salary criterion is empty, with an error that keeps only `s_sal` open for correction.**

<details><summary>Show answer</summary>

```abap
AT SELECTION-SCREEN ON s_sal.
  IF s_sal[] IS INITIAL.
    MESSAGE 'Enter at least one salary condition' TYPE 'E'.
  ENDIF.
```

`s_sal[]` addresses the table contents, not the header line. The `ON s_sal` variant reopens only that field.

</details>

**2. Make `p_dept` read-only on the screen when the user is not you (compare `sy-uname` with your user name).**

<details><summary>Show answer</summary>

```abap
AT SELECTION-SCREEN OUTPUT.
  LOOP AT SCREEN INTO DATA(ls_scr).
    IF ls_scr-name = 'P_DEPT' AND sy-uname <> 'DEVELOPER'.   " your user name here
      ls_scr-input = '0'.
      MODIFY SCREEN FROM ls_scr.
    ENDIF.
  ENDLOOP.
```

This belongs in AT SELECTION-SCREEN OUTPUT because it changes how the screen is displayed. Combine it with the existing loop in that block: each event block should appear only once per program.

</details>

**3. Rewrite the END-OF-SELECTION part of `z_events_demo` so the report no longer uses END-OF-SELECTION.**

<details><summary>Show answer</summary>

Delete the END-OF-SELECTION block and append its statements to START-OF-SELECTION, after the loop:

```abap
  ULINE.
  WRITE: / |Employees listed: { lines( gt_employees ) }|.
```

The output is the same, and the report no longer depends on an event meant for logical databases.

</details>

## Next Lesson

You have input from the selection screen and processing in events. In **Lesson 20: Classical Reports**, we'll format the output with WRITE: column positions, headers, colors, page breaks and group totals with AT NEW.
