---
title: "ALV Reports — The Modern Way to Display Data"
description: "Build ALV grid reports with REUSE_ALV_GRID_DISPLAY: a dictionary structure or a field catalog, layout, sorting with subtotals, and a double-click handler."
order: 21
module: "reports-ui"
module_title: "Reports & User Interfaces"
tags: ["abap", "alv", "grid", "report", "reuse_alv", "intermediate"]
prev_slug: "classical-reports"
next_slug: "alv-oo"
---

# ALV Reports — The Modern Way to Display Data

## What You'll Learn
- What ALV gives you over a WRITE list
- The two ways ALV learns your columns: a dictionary structure or a field catalog
- Layout, sorting and subtotals
- Reacting to a double-click

You need a classic SAP system with SAP GUI for this lesson (see Lesson 5). ALV is a SAP GUI technology: SAP's ABAP Cloud cheat sheet lists `cl_salv_table` among the [statements that are invalid in ABAP for Cloud Development](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/19_ABAP_for_Cloud_Development.md), and the function modules in this lesson aren't available there either.

## What Is ALV?

ALV (SAP List Viewer, originally "ABAP List Viewer") is SAP's standard framework for showing a table on screen. Instead of positioning every column with `WRITE`, you hand ALV an internal table and it draws a grid with sorting, filtering, totals, column layouts that users can save, and export to a spreadsheet.

There are two programming interfaces:

- the **function modules** `REUSE_ALV_*`, covered here because you'll meet them in almost every older system
- the **class** `CL_SALV_TABLE`, covered in Lesson 22, which SAP's cheat sheet uses for its own [ALV examples](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/20_Selection_Screens_Lists.md#excursion-sap-list-viewer-alv)

## The Running Example

We keep using the employee table `ZEMPLOYEES` from Lesson 13 (MANDT, EMPLOYEE_ID, NAME, DEPARTMENT, SALARY, CURRENCY, HIRE_DATE) and the same five employees, all paid in USD. To keep each program self-contained, the rows are built with `VALUE` instead of being read from the database; Practice exercise 3 swaps in a `SELECT`.

| Employee | Department | Salary | Hire date |
|---|---|---|---|
| 0000000001 Alice Johnson | Engineering | 120,000 USD | 15 Jan 2020 |
| 0000000002 Bob Smith | Marketing | 95,000 USD | 1 Jun 2019 |
| 0000000003 Charlie Brown | Engineering | 130,000 USD | 20 Mar 2021 |
| 0000000004 Diana Lopez | Sales | 88,000 USD | 10 Nov 2022 |
| 0000000005 Eve Davis | Marketing | 92,000 USD | 5 Aug 2020 |

## Quick ALV: Let a Dictionary Structure Describe the Columns

ALV has to know each column's name, type, length and header. The quickest way to tell it is the name of an **ABAP Dictionary** structure or table, with internal-table rows of exactly that structure. SAP's ALV grid documentation calls this [generating the field catalog automatically from a DDIC structure](https://help.sap.com/saphelp_470/helpdata/EN/52/5f060ae02d11d2b47d006094192fe3/content.htm).

```abap
REPORT z_alv_basic.

DATA gt_employees TYPE STANDARD TABLE OF zemployees WITH EMPTY KEY.

START-OF-SELECTION.
  gt_employees = VALUE #(
    ( employee_id = '0000000001' name = 'Alice Johnson' department = 'Engineering' salary = 120000 currency = 'USD' hire_date = '20200115' )
    ( employee_id = '0000000002' name = 'Bob Smith'     department = 'Marketing'   salary = 95000  currency = 'USD' hire_date = '20190601' )
    ( employee_id = '0000000003' name = 'Charlie Brown' department = 'Engineering' salary = 130000 currency = 'USD' hire_date = '20210320' )
    ( employee_id = '0000000004' name = 'Diana Lopez'  department = 'Sales'       salary = 88000  currency = 'USD' hire_date = '20221110' )
    ( employee_id = '0000000005' name = 'Eve Davis'    department = 'Marketing'   salary = 92000  currency = 'USD' hire_date = '20200805' ) ).

  " ZEMPLOYEES exists in SE11, so ALV reads the columns from the dictionary
  CALL FUNCTION 'REUSE_ALV_GRID_DISPLAY'
    EXPORTING
      i_structure_name = 'ZEMPLOYEES'
    TABLES
      t_outtab         = gt_employees
    EXCEPTIONS
      program_error    = 1
      OTHERS           = 2.

  IF sy-subrc <> 0.
    MESSAGE 'ALV display failed' TYPE 'I' DISPLAY LIKE 'E'.
  ENDIF.
```

Two rules make this work:

- `i_structure_name` must name a **dictionary** object. A type declared with `TYPES` inside the program isn't in the dictionary, so ALV can't look it up.
- The `TABLES` parameter of a function module accepts [only standard tables](https://help.sap.com/doc/abapdocu_752_index_htm/latest/en-US/abapcall_function_parameter.htm), so `gt_employees` is a `STANDARD TABLE`.

The column headers come from the dictionary too. Fields typed with data elements get the data elements' field labels, which is one reason real projects create data elements; if a header looks wrong, override it with a field catalog (next section).

## Field Catalog: When You Want Control

The field catalog is an internal table with one row per column: name, header, width, position, and flags such as "total this column". You need it when there's no dictionary structure, or when you want to change what the dictionary gives you. There are two ways to build one.

### Semi-automatic: start from the dictionary, then adjust

`REUSE_ALV_FIELDCATALOG_MERGE` builds the catalog from the dictionary; you then change the rows you care about.

```abap
DATA gt_fieldcat TYPE slis_t_fieldcat_alv.

CALL FUNCTION 'REUSE_ALV_FIELDCATALOG_MERGE'
  EXPORTING
    i_structure_name       = 'ZEMPLOYEES'
  CHANGING
    ct_fieldcat            = gt_fieldcat
  EXCEPTIONS
    inconsistent_interface = 1
    program_error          = 2
    OTHERS                 = 3.

LOOP AT gt_fieldcat ASSIGNING FIELD-SYMBOL(<ls_fieldcat>).
  CASE <ls_fieldcat>-fieldname.
    WHEN 'MANDT'.
      <ls_fieldcat>-tech = 'X'.          " Technical field: never shown
    WHEN 'EMPLOYEE_ID'.
      <ls_fieldcat>-key = 'X'.           " Key column, stays on the left
    WHEN 'SALARY'.
      <ls_fieldcat>-do_sum = 'X'.        " Total at the bottom
    WHEN 'NAME'.
      <ls_fieldcat>-seltext_m = 'Employee'.
      <ls_fieldcat>-ddictxt   = 'M'.     " Show the medium text set above
  ENDCASE.
ENDLOOP.
```

Pass `gt_fieldcat` as `it_fieldcat` in the display call, together with `t_outtab`.

### Manual: no dictionary structure at all

For a local type you describe every column yourself. SAP's ALV documentation lists what a column without a dictionary reference needs: [the field name, the ABAP type, the output length and a header](https://help.sap.com/SAPHELP_NWPI71/helpdata/en/52/5f060de02d11d2b47d006094192fe3/content.htm). Alternatively, a column can point at a dictionary field with `ref_tabname` and `ref_fieldname`, which brings its type, length and decimals along. The example does that for salary, currency and hire date, and `cfieldname` names the column that holds each amount's currency, so ALV formats and totals amounts per currency.

```abap
REPORT z_alv_fieldcat.

TYPES: BEGIN OF ty_employee,
         employee_id TYPE n LENGTH 10,
         name        TYPE c LENGTH 50,
         department  TYPE c LENGTH 30,
         salary      TYPE zemployees-salary,
         currency    TYPE zemployees-currency,
         hire_date   TYPE d,
       END OF ty_employee.

DATA: gt_employees TYPE STANDARD TABLE OF ty_employee WITH EMPTY KEY,
      gt_fieldcat  TYPE slis_t_fieldcat_alv.

START-OF-SELECTION.
  gt_employees = VALUE #(
    ( employee_id = '0000000001' name = 'Alice Johnson' department = 'Engineering' salary = 120000 currency = 'USD' hire_date = '20200115' )
    ( employee_id = '0000000002' name = 'Bob Smith'     department = 'Marketing'   salary = 95000  currency = 'USD' hire_date = '20190601' )
    ( employee_id = '0000000003' name = 'Charlie Brown' department = 'Engineering' salary = 130000 currency = 'USD' hire_date = '20210320' )
    ( employee_id = '0000000004' name = 'Diana Lopez'  department = 'Sales'       salary = 88000  currency = 'USD' hire_date = '20221110' )
    ( employee_id = '0000000005' name = 'Eve Davis'    department = 'Marketing'   salary = 92000  currency = 'USD' hire_date = '20200805' ) ).

  gt_fieldcat = VALUE #(
    ( col_pos = 1 fieldname = 'EMPLOYEE_ID' inttype = 'N' outputlen = 10 seltext_m = 'Employee ID' key = 'X' )
    ( col_pos = 2 fieldname = 'NAME'        inttype = 'C' outputlen = 25 seltext_m = 'Employee' )
    ( col_pos = 3 fieldname = 'DEPARTMENT'  inttype = 'C' outputlen = 15 seltext_m = 'Department' )
    ( col_pos = 4 fieldname = 'SALARY'      ref_tabname = 'ZEMPLOYEES' ref_fieldname = 'SALARY'
      cfieldname = 'CURRENCY' seltext_m = 'Salary' do_sum = 'X' )
    ( col_pos = 5 fieldname = 'CURRENCY'    ref_tabname = 'ZEMPLOYEES' ref_fieldname = 'CURRENCY'
      seltext_m = 'Currency' )
    ( col_pos = 6 fieldname = 'HIRE_DATE'   ref_tabname = 'ZEMPLOYEES' ref_fieldname = 'HIRE_DATE'
      seltext_m = 'Hire date' ) ).

  CALL FUNCTION 'REUSE_ALV_GRID_DISPLAY'
    EXPORTING
      it_fieldcat   = gt_fieldcat
    TABLES
      t_outtab      = gt_employees
    EXCEPTIONS
      program_error = 1
      OTHERS        = 2.
```

`fieldname` must be the component name in upper case, spelled exactly as in the type. A misspelt name gives you a missing or empty column, with no error.

### Field catalog options you'll use most

| Component | Effect |
|---|---|
| `fieldname` | Column of the internal table (upper case) |
| `seltext_s` / `seltext_m` / `seltext_l` | Short, medium and long header |
| `col_pos`, `outputlen` | Position and width |
| `key` | Key column, kept at the left |
| `do_sum` | Total for a numeric column |
| `no_out` | Hidden at start; the user can show it via the layout |
| `tech` | Technical: never shown |
| `hotspot` | Single click works like a link |
| `emphasize` | Column colour code such as `'C510'` |

## Layout, Sorting and Subtotals

In `z_alv_fieldcat`, add these lines after the field catalog and replace the display call with this one:

```abap
DATA: gs_layout TYPE slis_layout_alv,
      gt_sort   TYPE slis_t_sortinfo_alv.

gs_layout-zebra             = 'X'.   " Alternating row colours
gs_layout-colwidth_optimize = 'X'.   " Widths fit the content

" Department ascending with a subtotal per department, then salary descending
gt_sort = VALUE #(
  ( spos = 1 fieldname = 'DEPARTMENT' up = 'X' subtot = 'X' )
  ( spos = 2 fieldname = 'SALARY'     down = 'X' ) ).

CALL FUNCTION 'REUSE_ALV_GRID_DISPLAY'
  EXPORTING
    i_grid_title  = 'Employees by department'
    is_layout     = gs_layout
    it_fieldcat   = gt_fieldcat
    it_sort       = gt_sort
  TABLES
    t_outtab      = gt_employees
  EXCEPTIONS
    program_error = 1
    OTHERS        = 2.
```

A subtotal only appears for columns that have `do_sum = 'X'`. With the five employees you'd expect three groups:

```
Output (illustrative; not executed)
Engineering   Charlie Brown   130,000.00  USD
Engineering   Alice Johnson   120,000.00  USD
              Subtotal        250,000.00  USD
Marketing     Bob Smith        95,000.00  USD
Marketing     Eve Davis        92,000.00  USD
              Subtotal        187,000.00  USD
Sales         Diana Lopez      88,000.00  USD
              Subtotal         88,000.00  USD
              Total           525,000.00  USD
```

Separators follow the user's settings in SU01, so your grid may show `250.000,00`.

## Reacting to a Double-Click

ALV calls back into your program by name. You pass the program that holds the callback (`i_callback_program`) and the name of a subroutine (`i_callback_user_command`). A double-click arrives with the function code `&IC1`.

```abap
REPORT z_alv_events.

DATA: gt_employees TYPE STANDARD TABLE OF zemployees WITH EMPTY KEY,
      gv_repid     TYPE sy-repid.

START-OF-SELECTION.
  gt_employees = VALUE #(
    ( employee_id = '0000000001' name = 'Alice Johnson' department = 'Engineering' salary = 120000 currency = 'USD' hire_date = '20200115' )
    ( employee_id = '0000000002' name = 'Bob Smith'     department = 'Marketing'   salary = 95000  currency = 'USD' hire_date = '20190601' ) ).

  gv_repid = sy-repid.   " Copy it: inside the function module, sy-repid is the FM's own program

  CALL FUNCTION 'REUSE_ALV_GRID_DISPLAY'
    EXPORTING
      i_callback_program      = gv_repid
      i_callback_user_command = 'HANDLE_USER_COMMAND'
      i_structure_name        = 'ZEMPLOYEES'
    TABLES
      t_outtab                = gt_employees
    EXCEPTIONS
      program_error           = 1
      OTHERS                  = 2.

FORM handle_user_command USING pv_ucomm    TYPE sy-ucomm
                               ps_selfield TYPE slis_selfield.
  IF pv_ucomm = '&IC1'.   " Double-click
    READ TABLE gt_employees INTO DATA(ls_employee) INDEX ps_selfield-tabindex.
    IF sy-subrc = 0.
      MESSAGE |{ ls_employee-name } joined on { ls_employee-hire_date DATE = USER }| TYPE 'I'.
    ENDIF.
  ENDIF.
ENDFORM.
```

The subroutine name is a literal in upper case, and the subroutine must exist in the program named by `i_callback_program`. Without `i_callback_program`, ALV has nowhere to call back to and the double-click does nothing. Subroutines are obsolete for new code (Lesson 12), but this interface was built around them, which is one reason Lesson 22 prefers the class-based ALV.

## Common Mistakes

- **Passing a local type to `i_structure_name`.** It must be a dictionary structure or table. For a local type, build a field catalog.
- **Reusing a work area without clearing it.** If you fill a sort or field catalog row field by field and `APPEND` it twice, flags from the first row (such as `up`) stay set in the second. Building the table with `VALUE`, as above, avoids this.
- **Expecting subtotals without totals.** `subtot` only shows something for columns with `do_sum`.

## Practice

Use `z_alv_fieldcat`, with the layout and sort additions, as your starting point.

**1.** Hide the hire date when the grid opens, but let users show it again through the layout menu.

<details><summary>Show answer</summary>

Set `no_out` in that column's catalog row. `tech` would hide it for good.

```abap
    ( col_pos = 6 fieldname = 'HIRE_DATE'   ref_tabname = 'ZEMPLOYEES' ref_fieldname = 'HIRE_DATE'
      seltext_m = 'Hire date' no_out = 'X' ) ).
```

</details>

**2.** Make the name a hotspot, and on a single click show the employee's department in a popup.

<details><summary>Show answer</summary>

A hotspot click arrives in the same user-command callback with `&IC1`, and `ps_selfield-fieldname` tells you which column was clicked. Add `hotspot = 'X'` to the NAME row, pass the callback parameters, and add the subroutine at the end of the program.

```abap
    ( col_pos = 2 fieldname = 'NAME'        inttype = 'C' outputlen = 25 seltext_m = 'Employee' hotspot = 'X' )
```

```abap
  DATA gv_repid TYPE sy-repid.
  gv_repid = sy-repid.

  CALL FUNCTION 'REUSE_ALV_GRID_DISPLAY'
    EXPORTING
      i_callback_program      = gv_repid
      i_callback_user_command = 'ON_CLICK'
      is_layout               = gs_layout
      it_fieldcat             = gt_fieldcat
      it_sort                 = gt_sort
    TABLES
      t_outtab                = gt_employees
    EXCEPTIONS
      program_error           = 1
      OTHERS                  = 2.

FORM on_click USING pv_ucomm    TYPE sy-ucomm
                    ps_selfield TYPE slis_selfield.
  IF pv_ucomm = '&IC1' AND ps_selfield-fieldname = 'NAME'.
    READ TABLE gt_employees INTO DATA(ls_employee) INDEX ps_selfield-tabindex.
    IF sy-subrc = 0.
      MESSAGE |{ ls_employee-name } works in { ls_employee-department }| TYPE 'I'.
    ENDIF.
  ENDIF.
ENDFORM.
```

</details>

**3.** Replace the hard-coded rows in `z_alv_basic` with a database read restricted by a department parameter. Show an information message if nothing is found.

<details><summary>Show answer</summary>

```abap
REPORT z_alv_basic_db.

DATA gt_employees TYPE STANDARD TABLE OF zemployees WITH EMPTY KEY.

PARAMETERS p_dept TYPE zemployees-department LOWER CASE.   " else "Sales" arrives as "SALES"

START-OF-SELECTION.
  SELECT * FROM zemployees
    WHERE department = @p_dept
    ORDER BY employee_id
    INTO TABLE @gt_employees.

  IF sy-subrc <> 0.
    MESSAGE |No employees in department { p_dept }| TYPE 'I'.
    RETURN.
  ENDIF.

  CALL FUNCTION 'REUSE_ALV_GRID_DISPLAY'
    EXPORTING
      i_structure_name = 'ZEMPLOYEES'
    TABLES
      t_outtab         = gt_employees
    EXCEPTIONS
      program_error    = 1
      OTHERS           = 2.
```

`RETURN` in `START-OF-SELECTION` leaves the event block, so the program ends after the message.

</details>

## Key Takeaways

- ALV needs a description of every column: a dictionary structure (`i_structure_name`) or a field catalog (`it_fieldcat`).
- `REUSE_ALV_FIELDCATALOG_MERGE` plus a few changes is usually less work than a manual catalog.
- Sorting with `subtot` gives grouped subtotals, but only for columns flagged `do_sum`.
- Callbacks need `i_callback_program` and the name of a subroutine that exists in that program.

## Next Lesson

The function-module ALV works, but its callbacks and catalog tables get clumsy. In **Lesson 22: ALV with OO — CL_SALV_TABLE**, you'll build the same grid with SAP's class-based ALV.
