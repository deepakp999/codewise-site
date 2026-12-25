---
title: "ALV with OO — CL_SALV_TABLE"
description: "Build ALV reports with CL_SALV_TABLE: the factory method, columns, sorting with subtotals, aggregations, filters and a double-click event handler."
order: 22
module: "reports-ui"
module_title: "Reports & User Interfaces"
tags: ["abap", "cl_salv_table", "alv", "oop", "modern", "intermediate"]
prev_slug: "alv-reports"
next_slug: "function-modules-deep-dive"
---

# ALV with OO — CL_SALV_TABLE

## What You'll Learn
- Creating an ALV grid with `CL_SALV_TABLE=>factory`
- Switching on the toolbar functions
- Changing columns, sorting, subtotals and filters through methods
- Handling a double-click with an event handler class
- When `REUSE_ALV_GRID_DISPLAY` is still the right call

`CL_SALV_TABLE` belongs to SAP's "ALV object model". Like the function module in Lesson 21, it needs a classic system with SAP GUI; in ABAP Cloud the class is [not released](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/19_ABAP_for_Cloud_Development.md). SAP's own [ABAP cheat sheet on lists and ALV](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/20_Selection_Screens_Lists.md#excursion-sap-list-viewer-alv) uses this class for its examples and notes that the older `CL_GUI_ALV_GRID` should no longer be used directly in new development. The code in this lesson follows the structure of those examples.

## The Smallest Working Grid

Same table, same five employees as Lesson 21:

```abap
REPORT z_salv_demo.

DATA gt_employees TYPE STANDARD TABLE OF zemployees WITH EMPTY KEY.

START-OF-SELECTION.
  gt_employees = VALUE #(
    ( employee_id = '0000000001' name = 'Alice Johnson' department = 'Engineering' salary = 120000 currency = 'USD' hire_date = '20200115' )
    ( employee_id = '0000000002' name = 'Bob Smith'     department = 'Marketing'   salary = 95000  currency = 'USD' hire_date = '20190601' )
    ( employee_id = '0000000003' name = 'Charlie Brown' department = 'Engineering' salary = 130000 currency = 'USD' hire_date = '20210320' )
    ( employee_id = '0000000004' name = 'Diana Lopez'  department = 'Sales'       salary = 88000  currency = 'USD' hire_date = '20221110' )
    ( employee_id = '0000000005' name = 'Eve Davis'    department = 'Marketing'   salary = 92000  currency = 'USD' hire_date = '20200805' ) ).

  TRY.
      cl_salv_table=>factory(
        IMPORTING r_salv_table = DATA(go_alv)
        CHANGING  t_table      = gt_employees ).

      go_alv->get_functions( )->set_all( abap_true ).   " Sort, filter, export ... buttons
      go_alv->display( ).

    CATCH cx_salv_msg INTO DATA(gx_salv).
      MESSAGE gx_salv->get_text( ) TYPE 'I' DISPLAY LIKE 'E'.
  ENDTRY.
```

Three differences from the function module:

- **No field catalog.** `factory` reads the column types from the internal table itself, so a local `TYPES` structure works as well as a dictionary table. With `ZEMPLOYEES`, the headers come from the dictionary; override any you don't like, as shown below.
- **The table is passed by reference** (`CHANGING t_table`). ALV shows the data in `gt_employees`, not a copy, which matters when you change rows later and call `go_alv->refresh( )`.
- **Toolbar functions are off by default.** SAP's cheat sheet points out that generic ALV functions such as sorting and filtering [must be enabled explicitly](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/20_Selection_Screens_Lists.md#excursion-sap-list-viewer-alv). `set_all( )` switches on all of them; `set_default( )` gives a smaller standard set.

## Customising Columns

Put these lines between `factory` and `display( )`:

```abap
DATA(lo_columns) = go_alv->get_columns( ).
lo_columns->set_optimize( abap_true ).                  " Fit widths to content

" The client column means nothing to a user
CAST cl_salv_column_table( lo_columns->get_column( 'MANDT' ) )->set_visible( abap_false ).

" Key column: stays at the left, with key colouring
CAST cl_salv_column_table( lo_columns->get_column( 'EMPLOYEE_ID' ) )->set_key( abap_true ).

" Override the dictionary headers for one column
DATA(lo_name) = lo_columns->get_column( 'NAME' ).
lo_name->set_short_text( 'Employee' ).
lo_name->set_medium_text( 'Employee' ).
lo_name->set_long_text( 'Employee name' ).
```

`get_column` raises `cx_salv_not_found` if the name doesn't exist, so add it to the `CATCH` (the complete example below does). The short, medium and long texts are limited to 10, 20 and 40 characters; ALV picks whichever fits the column width. `set_visible( abap_false )` hides a column that users can show again through the layout; for a column users should never see, the column object also has a technical flag.

## Sorting, Subtotals and Filters

```abap
" Group by department, with a subtotal line per department
go_alv->get_sorts( )->add_sort( columnname = 'DEPARTMENT' subtotal = abap_true ).

" The subtotal needs something to add up
go_alv->get_aggregations( )->add_aggregation(
  columnname  = 'SALARY'
  aggregation = if_salv_c_aggregation=>total ).

" Title above the grid and alternating row colours
go_alv->get_display_settings( )->set_list_header( 'Employees by department' ).
go_alv->get_display_settings( )->set_striped_pattern( abap_true ).
```

`add_sort` can raise `cx_salv_not_found`, `cx_salv_existing` (that column is already sorted) and `cx_salv_data_error`; `add_aggregation` raises the same three. The expected grid has the same groups and totals as Lesson 21: Engineering 250,000.00, Marketing 187,000.00, Sales 88,000.00, total 525,000.00 (illustrative; not executed).

Filters work like a selection-screen range: sign, option, low value. SAP's cheat sheet [chains the calls](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/20_Selection_Screens_Lists.md#optional-layout-settings-and-functionality) the same way:

```abap
" Start with Sales hidden; the user can remove the filter in the toolbar
go_alv->get_filters( )->add_filter( 'DEPARTMENT' )->add_selopt(
  sign   = 'E'
  option = 'EQ'
  low    = 'Sales' ).
```

## Handling a Double-Click

`CL_SALV_TABLE` raises ordinary ABAP Objects events. You write a handler method with `FOR EVENT ... OF cl_salv_events_table`, then register it with `SET HANDLER` for the event object that `get_event( )` returns.

```abap
REPORT z_salv_events.

DATA gt_employees TYPE STANDARD TABLE OF zemployees WITH EMPTY KEY.

CLASS lcl_handler DEFINITION.
  PUBLIC SECTION.
    CLASS-METHODS on_double_click
      FOR EVENT double_click OF cl_salv_events_table
      IMPORTING row column.
ENDCLASS.

CLASS lcl_handler IMPLEMENTATION.
  METHOD on_double_click.
    READ TABLE gt_employees INDEX row INTO DATA(ls_employee).
    IF sy-subrc = 0.
      MESSAGE |{ ls_employee-name } ({ ls_employee-department }), column { column }| TYPE 'I'.
    ENDIF.
  ENDMETHOD.
ENDCLASS.

START-OF-SELECTION.
  gt_employees = VALUE #(
    ( employee_id = '0000000001' name = 'Alice Johnson' department = 'Engineering' salary = 120000 currency = 'USD' hire_date = '20200115' )
    ( employee_id = '0000000002' name = 'Bob Smith'     department = 'Marketing'   salary = 95000  currency = 'USD' hire_date = '20190601' ) ).

  TRY.
      cl_salv_table=>factory(
        IMPORTING r_salv_table = DATA(go_alv)
        CHANGING  t_table      = gt_employees ).

      SET HANDLER lcl_handler=>on_double_click FOR go_alv->get_event( ).
      go_alv->display( ).

    CATCH cx_salv_msg INTO DATA(gx_salv).
      MESSAGE gx_salv->get_text( ) TYPE 'I' DISPLAY LIKE 'E'.
  ENDTRY.
```

`row` is the index of the clicked row in `gt_employees`, and `column` is the column name. Compare that with Lesson 21: no subroutine names in quotes, no `sy-repid`, and the compiler checks the handler's signature.

## Complete Example

A selection-screen parameter, column settings, grouping and the toolbar together:

```abap
REPORT z_salv_complete.

DATA: gt_employees TYPE STANDARD TABLE OF zemployees WITH EMPTY KEY,
      go_alv       TYPE REF TO cl_salv_table,
      gx_error     TYPE REF TO cx_root.

PARAMETERS p_dept TYPE zemployees-department LOWER CASE.   " keeps "Sales" as typed (Lesson 18)

START-OF-SELECTION.
  gt_employees = VALUE #(
    ( employee_id = '0000000001' name = 'Alice Johnson' department = 'Engineering' salary = 120000 currency = 'USD' hire_date = '20200115' )
    ( employee_id = '0000000002' name = 'Bob Smith'     department = 'Marketing'   salary = 95000  currency = 'USD' hire_date = '20190601' )
    ( employee_id = '0000000003' name = 'Charlie Brown' department = 'Engineering' salary = 130000 currency = 'USD' hire_date = '20210320' )
    ( employee_id = '0000000004' name = 'Diana Lopez'  department = 'Sales'       salary = 88000  currency = 'USD' hire_date = '20221110' )
    ( employee_id = '0000000005' name = 'Eve Davis'    department = 'Marketing'   salary = 92000  currency = 'USD' hire_date = '20200805' ) ).

  " Keep only the chosen department; an empty parameter keeps everyone
  IF p_dept IS NOT INITIAL.
    DELETE gt_employees WHERE department <> p_dept.
  ENDIF.

  DATA(gv_title) = COND lvc_title( WHEN p_dept IS INITIAL THEN 'All departments'
                                   ELSE |Department { p_dept }| ).

  TRY.
      cl_salv_table=>factory(
        IMPORTING r_salv_table = go_alv
        CHANGING  t_table      = gt_employees ).

      go_alv->get_functions( )->set_all( abap_true ).
      go_alv->get_columns( )->set_optimize( abap_true ).
      CAST cl_salv_column_table( go_alv->get_columns( )->get_column( 'MANDT' ) )->set_visible( abap_false ).
      go_alv->get_display_settings( )->set_list_header( gv_title ).
      go_alv->get_display_settings( )->set_striped_pattern( abap_true ).
      go_alv->get_sorts( )->add_sort( columnname = 'DEPARTMENT' subtotal = abap_true ).
      go_alv->get_aggregations( )->add_aggregation(
        columnname  = 'SALARY'
        aggregation = if_salv_c_aggregation=>total ).

      go_alv->display( ).

    CATCH cx_salv_msg cx_salv_not_found cx_salv_existing cx_salv_data_error INTO gx_error.
      MESSAGE gx_error->get_text( ) TYPE 'I' DISPLAY LIKE 'E'.
  ENDTRY.
```

`gx_error` is typed `REF TO cx_root` because one `CATCH` lists four exception classes, and the target must be able to hold any of them. `lvc_title` is the dictionary type that `set_list_header` expects, so the `COND` result fits without conversion.

## REUSE vs CL_SALV: When to Use Which

| | `REUSE_ALV_GRID_DISPLAY` | `CL_SALV_TABLE` |
|---|---|---|
| Column description | Dictionary structure or field catalog | Read from the internal table |
| Settings | Catalog, layout and sort tables | Methods on objects |
| Events | Subroutine names passed as text | Event handler methods |
| Editing cells | Not the purpose of either | Display only |
| You'll use it for | Maintaining existing reports | New SAP GUI reports |

Neither is meant for editable grids. Existing programs use `CL_GUI_ALV_GRID` for that, which needs a screen and a container; for new editable applications SAP's direction is Fiori apps built with RAP (see the [ABAP Modern course](/abap-modern)).

## Common Mistakes

- **Forgetting the toolbar.** Without `get_functions( )->set_all( )` or `set_default( )`, users get a grid they can't sort, filter or export.
- **Catching only `cx_salv_msg`.** That covers `factory`. Column, sort and aggregation methods raise other classes; list them, as in the complete example.
- **Changing `gt_employees` without refreshing.** The grid shows your table by reference, but after you change rows in an event handler you still call `go_alv->refresh( )` to redraw it.

## Practice

Start from `z_salv_complete`.

**1.** Colour the salary column green.

<details><summary>Show answer</summary>

`set_color` is a method of `cl_salv_column_table` and takes an `lvc_s_colo` structure. `col_positive` is the predefined green. Add this line before `display( )`:

```abap
      CAST cl_salv_column_table( go_alv->get_columns( )->get_column( 'SALARY' )
        )->set_color( VALUE lvc_s_colo( col = col_positive ) ).
```

</details>

**2.** Instead of deleting rows when `p_dept` is filled, keep all five employees in the table and apply an ALV filter, so users can remove it.

<details><summary>Show answer</summary>

Remove the `DELETE` block and add a filter after `factory`. `add_filter` and `add_selopt` follow SAP's cheat sheet pattern; `sign = 'I'` keeps the matching rows.

```abap
      IF p_dept IS NOT INITIAL.
        go_alv->get_filters( )->add_filter( 'DEPARTMENT' )->add_selopt(
          sign   = 'I'
          option = 'EQ'
          low    = CONV #( p_dept ) ).
      ENDIF.
```

`add_filter` can raise `cx_salv_not_found`, `cx_salv_existing` and `cx_salv_data_error`, which the existing `CATCH` already handles.

</details>

**3.** Make the employee name a hotspot and show the hire date in a popup when it's clicked.

<details><summary>Show answer</summary>

A hotspot raises `link_click`, not `double_click`. Add a handler class above `START-OF-SELECTION`, set the cell type, and register the handler.

```abap
CLASS lcl_handler DEFINITION.
  PUBLIC SECTION.
    CLASS-METHODS on_link_click
      FOR EVENT link_click OF cl_salv_events_table
      IMPORTING row column.
ENDCLASS.

CLASS lcl_handler IMPLEMENTATION.
  METHOD on_link_click.
    READ TABLE gt_employees INDEX row INTO DATA(ls_employee).
    IF sy-subrc = 0 AND column = 'NAME'.
      MESSAGE |{ ls_employee-name } joined on { ls_employee-hire_date DATE = USER }| TYPE 'I'.
    ENDIF.
  ENDMETHOD.
ENDCLASS.
```

Inside the `TRY`, before `display( )`:

```abap
      CAST cl_salv_column_table( go_alv->get_columns( )->get_column( 'NAME' )
        )->set_cell_type( if_salv_c_cell_type=>hotspot ).
      SET HANDLER lcl_handler=>on_link_click FOR go_alv->get_event( ).
```

</details>

## Key Takeaways

- `cl_salv_table=>factory` builds the columns from your internal table; no field catalog needed.
- Toolbar functions are off until you call `set_all( )` or `set_default( )`.
- Columns, sorts, aggregations, filters and display settings each have their own object, reached through a `get_...( )` method.
- Events are handled by methods registered with `SET HANDLER`, so the compiler checks them.

## Next Lesson

Module 4 is complete: selection screens, events, classical lists and both kinds of ALV. In **Module 5: Integration & Communication**, we start with **Lesson 23: Function Modules and Function Groups**, the reusable building blocks behind BAPIs, RFC and IDocs.
