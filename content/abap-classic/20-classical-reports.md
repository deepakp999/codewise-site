---
title: "Classical Reports — WRITE Statement Formatting"
description: "Format ABAP list output with WRITE: column positions, headers, colors, page layout, and group totals with control-level processing (AT NEW, AT END OF, AT LAST)."
order: 20
module: "reports-ui"
module_title: "Reports & User Interfaces"
tags: ["abap", "write", "classical report", "formatting", "at new", "control level", "beginner"]
prev_slug: "events-in-reports"
next_slug: "alv-reports"
---

# Classical Reports — WRITE Statement Formatting

## What You'll Learn
- Column positions, lines, blank lines and colors
- Formatting additions such as alignment and decimals
- Page layout: LINE-SIZE, LINE-COUNT, page headers and page breaks
- Group headers and subtotals with AT NEW, AT END OF and AT LAST
- The modern alternative: LOOP AT ... GROUP BY

A classical report writes its output line by line into a **list** with `WRITE`. The list is shown when the report's events have finished (Lesson 19). Lists are classic ABAP only; ABAP Cloud has no WRITE lists.

## Column-Aligned Output

```abap
REPORT z_classical_columns LINE-SIZE 100.

START-OF-SELECTION.
  WRITE: / 'Emp ID'     COLOR COL_HEADING,
        20 'Name'       COLOR COL_HEADING,
        50 'Department' COLOR COL_HEADING,
        75 'Salary'     COLOR COL_HEADING.
  ULINE.

  WRITE: / '0000000001', 20 'Alice Johnson', 50 'Engineering', 75 '120,000.00'.
  WRITE: / '0000000002', 20 'Bob Smith',     50 'Marketing',   75 '95,000.00'.
  WRITE: / '0000000003', 20 'Charlie Brown', 50 'Engineering', 75 '130,000.00'.

  ULINE.
  WRITE: / 'Total:' COLOR COL_TOTAL, 75 '345,000.00' COLOR COL_TOTAL.
```

### Output (illustrative; not executed)
```
Emp ID             Name                          Department               Salary
----------------------------------------------------------------------------------------------------
0000000001         Alice Johnson                 Engineering              120,000.00
0000000002         Bob Smith                     Marketing                95,000.00
0000000003         Charlie Brown                 Engineering              130,000.00
----------------------------------------------------------------------------------------------------
Total:                                                                    345,000.00
```

- `/` starts a new line. Without it, output continues on the current line, separated by a blank.
- A number before a field (`20 'Name'`) is the **column position**. `/5(10)` means new line, column 5, output length 10.
- `ULINE` draws a horizontal line across the list. `SKIP n` writes n blank lines.
- `LINE-SIZE 100` in the REPORT statement sets the list width.

These literals are hard-coded to show positioning only. The complete report below reads the real data.

## Formatting Additions

```abap
  DATA: lv_id     TYPE n LENGTH 10 VALUE '123',
        lv_amount TYPE p LENGTH 8 DECIMALS 4 VALUE '9876.5432'.

  WRITE: /(10) 'X' RIGHT-JUSTIFIED.     " '         X'
  WRITE: /(10) 'X' CENTERED.            " '    X     '
  WRITE: /(10) 'X' LEFT-JUSTIFIED.      " 'X         '
  WRITE: /(10) lv_id NO-ZERO.           " leading zeros shown as blanks
  WRITE: /(*)  lv_amount DECIMALS 2.    " 9876.54, (*) = just as long as needed
  WRITE: / |Report date: { sy-datum DATE = USER }|.   " date in the user's format
```

The alignment and decimal examples follow SAP's own snippets ([SAP ABAP cheat sheet: Selection Screens and Classic Lists](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/20_Selection_Screens_Lists.md)). Number and date formats (`9,876.54` or `9.876,54`) follow the user's settings. For amounts with currencies, `WRITE amount CURRENCY currency_key` uses the right number of decimals for that currency.

### Colors

```abap
  WRITE: / 'COL_HEADING'  COLOR COL_HEADING.    " 1, gray-blue: headers
  WRITE: / 'COL_NORMAL'   COLOR COL_NORMAL.     " 2, light gray: body
  WRITE: / 'COL_TOTAL'    COLOR COL_TOTAL.      " 3, yellow: totals
  WRITE: / 'COL_KEY'      COLOR COL_KEY.        " 4, blue-green: key columns
  WRITE: / 'COL_POSITIVE' COLOR COL_POSITIVE.   " 5, green: good values
  WRITE: / 'COL_NEGATIVE' COLOR COL_NEGATIVE.   " 6, red: bad values
  WRITE: / 'COL_GROUP'    COLOR COL_GROUP.      " 7, orange: group headers
```

Exact shades depend on the SAP GUI theme. `FORMAT COLOR ... ` sets a color for all following output until `FORMAT COLOR OFF`.

## Page Layout

| Setting | Effect |
|---|---|
| `REPORT ... LINE-SIZE 120` | List width in characters |
| `REPORT ... LINE-COUNT 60(3)` | 60 lines per page, of which 3 are reserved for the END-OF-PAGE footer |
| `REPORT ... NO STANDARD PAGE HEADING` | Suppress SAP's default header, use your own TOP-OF-PAGE |
| `TOP-OF-PAGE.` / `END-OF-PAGE.` | Page header and footer events (Lesson 19) |
| `RESERVE n LINES.` | Start a new page now if fewer than n lines are left, so a block isn't split |
| `NEW-PAGE.` | Start a new page unconditionally |

The page number is in `sy-pagno`. SAP's example of `RESERVE` with a footer:

```abap
REPORT z_page_demo NO STANDARD PAGE HEADING LINE-COUNT 7(2).

START-OF-SELECTION.
  DO 5 TIMES.
    RESERVE 4 LINES.
    WRITE: / 'text a', / 'text b', / 'text c', / 'text d'.
  ENDDO.

END-OF-PAGE.
  WRITE |--- { sy-pagno } ---|.
```

Each four-line block stays on one page, and every page ends with its number.

## Group Totals with Control-Level Processing

Real reports group rows: one header per department, the employees, then a subtotal. Classic ABAP does this inside a LOOP with **control-level statements**:

| Statement | Block runs |
|---|---|
| `AT FIRST ... ENDAT` | Before the first row |
| `AT NEW comp ... ENDAT` | At the first row of each new value of `comp` |
| `AT END OF comp ... ENDAT` | At the last row of each value of `comp` |
| `AT LAST ... ENDAT` | After the last row |

Two rules decide whether it works, both from SAP's keyword documentation for AT ([ABAP Keyword Documentation](https://help.sap.com/doc/abapdocu_752_index_htm/7.52/en-US/abapat_itab.htm)):

1. **The group key is `comp` plus every component to its left.** A new group starts when "the content of the component compi or another component on the left of compi changes". So put the grouping field **first** in the row type.
2. **Groups follow the row order of the loop.** Sort the table by the group fields first, or rows of one department end up in several groups.

A third detail: in a loop `INTO wa`, the work area is changed when an AT block starts (SAP: character-like components are filled with `*` in AT FIRST and AT LAST). With `ASSIGNING`, the table rows aren't touched, so the example uses a field symbol.

### The Complete Report

```abap
REPORT z_employee_report LINE-SIZE 100 NO STANDARD PAGE HEADING.

TYPES: BEGIN OF ty_line,
         department  TYPE zemployees-department,   " group field FIRST
         name        TYPE zemployees-name,
         employee_id TYPE zemployees-employee_id,
         salary      TYPE zemployees-salary,
         currency    TYPE zemployees-currency,
       END OF ty_line.

DATA: gt_lines       TYPE STANDARD TABLE OF ty_line WITH EMPTY KEY,
      gv_dept_total  TYPE zemployees-salary,
      gv_grand_total TYPE zemployees-salary.

START-OF-SELECTION.
  " Columns in the order of ty_line, sorted by the group field
  SELECT department, name, employee_id, salary, currency
    FROM zemployees
    ORDER BY department, name
    INTO TABLE @gt_lines.

  LOOP AT gt_lines ASSIGNING FIELD-SYMBOL(<ls_line>).
    AT NEW department.
      SKIP.
      WRITE: / <ls_line>-department COLOR COL_GROUP.
      CLEAR gv_dept_total.
    ENDAT.

    WRITE: /5 <ls_line>-employee_id,
           20 <ls_line>-name(25),
           50 <ls_line>-salary,
              <ls_line>-currency.
    gv_dept_total  = gv_dept_total  + <ls_line>-salary.
    gv_grand_total = gv_grand_total + <ls_line>-salary.

    AT END OF department.
      WRITE: /20 'Department total' COLOR COL_TOTAL,
              50 gv_dept_total      COLOR COL_TOTAL.
    ENDAT.

    AT LAST.
      ULINE.
      WRITE: /20 'Grand total' COLOR COL_TOTAL,
              50 gv_grand_total COLOR COL_TOTAL.
    ENDAT.
  ENDLOOP.

TOP-OF-PAGE.
  WRITE: / 'EMPLOYEES BY DEPARTMENT' COLOR COL_HEADING,
        50 |{ sy-datum DATE = USER }|,
        80 |Page { sy-pagno }|.
  ULINE.
  WRITE: /5 'ID', 20 'Name', 50 'Salary'.
```

### Output, with the five course employees (illustrative; not executed)
```
EMPLOYEES BY DEPARTMENT                          23.12.2026                    Page 1
----------------------------------------------------------------------------------------------------
    ID             Name                          Salary

Engineering
    0000000001     Alice Johnson                     120,000.00  USD
    0000000003     Charlie Brown                     130,000.00  USD
                   Department total                  250,000.00
Marketing
    0000000002     Bob Smith                          95,000.00  USD
    0000000005     Eve Davis                          92,000.00  USD
                   Department total                  187,000.00
Sales
    0000000004     Diana Lopez                        88,000.00  USD
                   Department total                   88,000.00
----------------------------------------------------------------------------------------------------
                   Grand total                       525,000.00
```

The totals add up salaries without checking currencies, which is fine here because every course employee is paid in USD. A real report would group by currency too. Inside an AT block you can also use `SUM`, which totals the numeric components of the group level. The explicit totals above are easier to follow and to debug.

## The Modern Alternative: GROUP BY

Since ABAP 7.40 SP08, `LOOP AT ... GROUP BY` groups rows by any field, needs no sorting and doesn't depend on component order. SAP's cheat sheet calls it the replacement for "the clumsy group level processing with statements AT NEW" ([SAP ABAP cheat sheet: Internal Tables: Grouping](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/11_Internal_Tables_Grouping.md)). You'll still meet AT NEW in nearly every older report, so you need to read both. Practice 3 rewrites the report with GROUP BY.

## When to Use Classical Reports

Use WRITE lists for quick checks, simple utility output, and maintaining the many existing reports built this way. **For user-facing reports, use ALV** (next lesson): sorting, filtering, totals, layouts and export come built in, while a classical list needs all of it coded by hand.

## Common Mistakes

- **Grouping field not first in the row.** `AT NEW department` on a ZEMPLOYEES row fires on every row, because MANDT, EMPLOYEE_ID and NAME are to its left and change constantly. Use a row type that starts with the group field.
- **Unsorted table with AT NEW.** Sort by the group fields first.
- **Reading work-area fields inside AT blocks.** In a loop `INTO wa` they don't hold the row's values there. Use `ASSIGNING`, or remember the values before the block.
- **Overlapping column positions.** A 50-character name at column 20 runs into column 50. Shorten with `field(25)` or move the columns.
- **Default list width.** Set `LINE-SIZE` to what your columns need.
- **Forgetting NO STANDARD PAGE HEADING** when you write your own TOP-OF-PAGE, which gives you two headers.

## Key Takeaways

- WRITE with `/` and column positions builds the list. ULINE, SKIP and COLOR structure it.
- LINE-SIZE, LINE-COUNT, NO STANDARD PAGE HEADING, TOP-OF-PAGE, END-OF-PAGE and RESERVE control the pages.
- AT FIRST / AT NEW / AT END OF / AT LAST give group headers and subtotals, if the group field comes first and the table is sorted.
- LOOP AT ... GROUP BY is the modern way to group. Read AT NEW, write GROUP BY.

## Practice

**1. Extend `z_employee_report` so each department total line also shows the department's headcount, like `Department total (2 employees)`.**

<details><summary>Show answer</summary>

Declare a counter next to the totals:

```abap
DATA gv_dept_count TYPE i.
```

Clear it in AT NEW, count each row, and print it in AT END OF:

```abap
    AT NEW department.
      SKIP.
      WRITE: / <ls_line>-department COLOR COL_GROUP.
      CLEAR: gv_dept_total, gv_dept_count.
    ENDAT.

    " ... row output as before ...
    gv_dept_count = gv_dept_count + 1.

    AT END OF department.
      WRITE: /20 |Department total ({ gv_dept_count } employees)| COLOR COL_TOTAL,
              50 gv_dept_total COLOR COL_TOTAL.
    ENDAT.
```

Engineering and Marketing show 2 employees, Sales shows 1.

</details>

**2. Make sure a department header is never left alone at the bottom of a page: if fewer than 4 lines are left, the department should start on a new page.**

<details><summary>Show answer</summary>

```abap
    AT NEW department.
      RESERVE 4 LINES.
      SKIP.
      WRITE: / <ls_line>-department COLOR COL_GROUP.
      CLEAR gv_dept_total.
    ENDAT.
```

`RESERVE 4 LINES` starts a new page (and so runs TOP-OF-PAGE) when fewer than 4 lines remain. To see it work with the small course data, add `LINE-COUNT 12` to the REPORT statement.

</details>

**3. Produce the same department totals with `LOOP AT ... GROUP BY` instead of AT NEW. The table doesn't need to be sorted.**

<details><summary>Show answer</summary>

```abap
  DATA lv_total TYPE zemployees-salary.

  LOOP AT gt_lines INTO DATA(ls_group) GROUP BY ls_group-department.
    CLEAR lv_total.
    SKIP.
    WRITE: / ls_group-department COLOR COL_GROUP.

    LOOP AT GROUP ls_group INTO DATA(ls_member).
      WRITE: /5 ls_member-employee_id, 20 ls_member-name(25), 50 ls_member-salary.
      lv_total = lv_total + ls_member-salary.
    ENDLOOP.

    WRITE: /20 'Department total' COLOR COL_TOTAL, 50 lv_total COLOR COL_TOTAL.
  ENDLOOP.
```

`ls_group` holds the first row of each group (SAP calls this representative binding), and `LOOP AT GROUP` visits the group's members.

</details>

## Next Lesson

Classical reports need manual formatting for everything. In **Lesson 21: ALV Reports**, we'll learn the standard way to display data, with built-in sorting, filtering, totals and Excel export.
