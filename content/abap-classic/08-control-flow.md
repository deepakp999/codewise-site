---
title: "Control Flow — IF, CASE, and Loops in ABAP"
description: "Master ABAP control flow: IF/ELSEIF/ENDIF, CASE, DO loops, WHILE loops, and LOOP AT — with Python and Java comparisons."
order: 8
module: "abap-fundamentals"
module_title: "ABAP Language Fundamentals"
tags: ["abap", "if", "case", "loop", "control flow", "beginner"]
prev_slug: "strings-and-string-operations"
next_slug: "internal-tables"
---

# Control Flow — IF, CASE, and Loops

## What You'll Learn
- IF/ELSEIF/ELSE/ENDIF — conditional branching
- CASE — pattern matching (like switch)
- DO — counted loops
- WHILE — conditional loops
- LOOP AT — iterating internal tables (ABAP's foreach)
- Comparison operators and logical operators

Each code block is a separate SE38 example; paste it after a `REPORT` line (Lesson 5 shows the console-class version for the BTP trial). The control statements themselves are the same in ABAP Cloud.

## IF / ELSEIF / ELSE / ENDIF

```abap
REPORT z_control_flow.

DATA: lv_score TYPE i VALUE 85.

IF lv_score >= 90.
  WRITE: / 'Grade: A'.
ELSEIF lv_score >= 80.
  WRITE: / 'Grade: B'.
ELSEIF lv_score >= 70.
  WRITE: / 'Grade: C'.
ELSE.
  WRITE: / 'Grade: F'.
ENDIF.
```

### Output (illustrative; not executed)
```
Grade: B
```

**Coming from Python:** Python uses `if/elif/else:` with indentation. ABAP uses `IF/ELSEIF/ELSE.` with explicit `ENDIF.` — no indentation required (but recommended for readability).

**Coming from Java:** Java uses `if/else if/else` with braces `{}`. ABAP replaces braces with `ENDIF.`

### Comparison Operators

```
ABAP     Python    Java      Meaning
=        ==        ==        Equal
<>       !=        !=        Not equal
>        >         >         Greater than
<        <         <         Less than
>=       >=        >=        Greater or equal
<=       <=        <=        Less or equal
```

**Important:** ABAP uses `=` for both assignment AND comparison. The context determines which it is:

```abap
DATA lv_x TYPE i.

lv_x = 10.                " Assignment: a statement of its own
IF lv_x = 10.             " Comparison: inside a logical expression
  WRITE / 'lv_x is 10'.
ENDIF.
```

### Logical Operators

```abap
DATA: lv_age TYPE i VALUE 25,
      lv_salary TYPE i VALUE 95000.

* AND
IF lv_age > 20 AND lv_salary > 90000.
  WRITE: / 'Young and well-paid'.
ENDIF.

* OR
IF lv_age < 20 OR lv_age > 60.
  WRITE: / 'Outside typical working age'.
ENDIF.

* NOT
IF NOT lv_age > 30.
  WRITE: / 'Age is 30 or below'.
ENDIF.
```

### Output (illustrative; not executed)
```
Young and well-paid
Age is 30 or below
```

### IS INITIAL — Checking for Default Values

```abap
DATA: lv_name  TYPE string,
      lv_count TYPE i.

IF lv_name IS INITIAL.    " Empty string
  WRITE: / 'Name is empty'.
ENDIF.

IF lv_count IS INITIAL.   " Zero
  WRITE: / 'Count is zero'.
ENDIF.
```

`IS INITIAL` checks if a variable has its type-specific default value (0 for numbers, empty for strings, '00000000' for dates). It's ABAP's way of checking "has this been set?"

## CASE — Pattern Matching

```abap
DATA: lv_day TYPE string VALUE 'Monday'.

CASE lv_day.
  WHEN 'Monday' OR 'Tuesday' OR 'Wednesday' OR 'Thursday' OR 'Friday'.
    WRITE: / 'Weekday'.
  WHEN 'Saturday' OR 'Sunday'.
    WRITE: / 'Weekend'.
  WHEN OTHERS.
    WRITE: / 'Unknown day'.
ENDCASE.
```

### Output (illustrative; not executed)
```
Weekday
```

**Coming from Python:** Python uses `match/case` (3.10+). ABAP's `CASE/WHEN` is closer to Java's `switch/case`, but without fall-through — each `WHEN` block is independent, no `break` needed.

### CASE with TYPE (checking object types)

```abap
* Used in OOP — check object type
* CASE TYPE OF lo_object.
*   WHEN TYPE zcl_customer.
*     " Handle customer
*   WHEN TYPE zcl_vendor.
*     " Handle vendor
* ENDCASE.
```

## DO — Counted Loops

```abap
* Loop exactly 5 times
DO 5 TIMES.
  WRITE: / |Iteration { sy-index }|.
ENDDO.
```

### Output (illustrative; not executed)
```
Iteration 1
Iteration 2
Iteration 3
Iteration 4
Iteration 5
```

`sy-index` is a system field that holds the number of the current loop pass, starting at 1 (Python's `range()` starts at 0). `DO` and `WHILE` both set it ([SAP's program flow cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/13_Program_Flow_Logic.md)).

### Infinite Loop with EXIT

```abap
DATA: lv_total TYPE i.

DO.
  lv_total = lv_total + 1.
  IF lv_total > 3.
    EXIT.  " Break out of the loop
  ENDIF.
  WRITE: / |Count: { lv_total }|.
ENDDO.

WRITE: / |Final total: { lv_total }|.
```

### Output (illustrative; not executed)
```
Count: 1
Count: 2
Count: 3
Final total: 4
```

`EXIT` is ABAP's `break`. `CONTINUE` is ABAP's `continue` — skip to the next iteration.

## WHILE — Conditional Loops

```abap
DATA: lv_counter TYPE i VALUE 1.

WHILE lv_counter <= 5.
  WRITE: / |Counter: { lv_counter }|.
  lv_counter = lv_counter + 1.
ENDWHILE.
```

### Output (illustrative; not executed)
```
Counter: 1
Counter: 2
Counter: 3
Counter: 4
Counter: 5
```

Same as Python's `while` and Java's `while` — just with `ENDWHILE` instead of braces or indentation.

## LOOP AT — Iterating Internal Tables

This is ABAP's most distinctive loop and the one you'll use most. Internal tables (covered in depth in Lesson 9) are ABAP's equivalent of Python lists or Java ArrayLists.

```abap
* Create a simple internal table
DATA: lt_names TYPE TABLE OF string.

APPEND 'Alice' TO lt_names.
APPEND 'Bob' TO lt_names.
APPEND 'Charlie' TO lt_names.

* Loop through the table
LOOP AT lt_names INTO DATA(lv_name).
  WRITE: / |Name: { lv_name }, Row: { sy-tabix }|.
ENDLOOP.
```

### Output (illustrative; not executed)
```
Name: Alice, Row: 1
Name: Bob, Row: 2
Name: Charlie, Row: 3
```

`sy-tabix` is the current row index (1-based) within a `LOOP AT`, a bit like the counter from Python's `enumerate()`. `LOOP AT` sets `sy-tabix`, not `sy-index`.

### LOOP with WHERE condition

Here is the course's employee list, which Lessons 9–11 build on (Lesson 9 explains `TYPES` and tables properly):

```abap
TYPES: BEGIN OF ty_employee,
         name       TYPE string,
         department TYPE string,
         salary     TYPE i,
       END OF ty_employee.

DATA: lt_employees TYPE TABLE OF ty_employee,
      ls_employee  TYPE ty_employee.

lt_employees = VALUE #(
  ( name = `Alice`   department = `Engineering` salary = 120000 )
  ( name = `Bob`     department = `Marketing`   salary = 95000 )
  ( name = `Charlie` department = `Engineering` salary = 130000 )
  ( name = `Diana`   department = `Sales`       salary = 88000 )
  ( name = `Eve`     department = `Marketing`   salary = 92000 ) ).

* Loop only over engineers
LOOP AT lt_employees INTO ls_employee WHERE department = 'Engineering'.
  WRITE: / |{ ls_employee-name } earns { ls_employee-salary }|.
ENDLOOP.
```

### Output (illustrative; not executed)
```
Alice earns 120000
Charlie earns 130000
```

**Coming from Python:** This is like `for emp in employees if emp.department == 'Engineering':` — but the filtering happens at the loop level, not as a separate filter step.

## Control Statements Summary

| ABAP | Python | Java |
|---|---|---|
| `IF ... ENDIF` | `if:` | `if { }` |
| `ELSEIF` | `elif:` | `else if { }` |
| `CASE ... ENDCASE` | `match/case:` | `switch { }` |
| `DO n TIMES` | `for i in range(n)` | `for (i=0; i<n; i++)` |
| `WHILE ... ENDWHILE` | `while:` | `while { }` |
| `LOOP AT ... ENDLOOP` | `for x in list:` | `for (x : list)` |
| `EXIT` | `break` | `break` |
| `CONTINUE` | `continue` | `continue` |
| `CHECK cond` | `if not cond: continue` | `if (!cond) continue;` |

### CHECK — ABAP's Unique Control Statement

```abap
DO 10 TIMES.
  CHECK sy-index MOD 2 = 0.  " Only continue if index is even
  WRITE: / |Even: { sy-index }|.
ENDDO.
```

### Output (illustrative; not executed)
```
Even: 2
Even: 4
Even: 6
Even: 8
Even: 10
```

Inside a loop, `CHECK` evaluates a condition: if it's true, processing continues; if it's false, the current loop pass ends and the next one starts (like `CONTINUE` with a built-in `IF`). It's compact but easy to misread, and **outside** a loop it does something different (it can end a whole procedure or event block), so many teams prefer an explicit `IF ... CONTINUE`.

## Common Mistakes

- **Forgetting ENDIF, ENDDO, ENDWHILE, ENDCASE.** Every block opener needs its closer. The ABAP editor's syntax check (Ctrl+F2) catches these immediately, but they are still among the most common syntax errors for newcomers.
- **Using `=` for comparison in ambiguous contexts.** `IF lv_x = lv_y.` is a comparison. `lv_x = lv_y.` outside an IF is an assignment. This is clear to ABAP developers but confuses Python developers who use `==` for comparison.
- **Forgetting that DO/WHILE loops without EXIT can run forever.** Unlike Python which has no `DO` loop, ABAP's `DO.` without `TIMES` runs indefinitely. Always have an `EXIT` condition.
- **Using `sy-index` in a `LOOP AT`.** `sy-index` counts `DO` and `WHILE` passes. Inside `LOOP AT`, use `sy-tabix`. Mixing them up is a common source of bugs.
- **Trusting a system field later.** `sy-tabix` and `sy-subrc` change with almost every statement. If you need the value later, copy it into your own variable straight away.

## Practice

All three build on the employee table from the `LOOP ... WHERE` example (`ty_employee`, `lt_employees`, `ls_employee` with the five employees).

**1. Loop over all employees and print each one with a band: `High` from 120000, `Medium` from 92000, otherwise `Low`.**

<details><summary>Show answer</summary>

```abap
DATA lv_band TYPE string.

LOOP AT lt_employees INTO ls_employee.
  IF ls_employee-salary >= 120000.
    lv_band = `High`.
  ELSEIF ls_employee-salary >= 92000.
    lv_band = `Medium`.
  ELSE.
    lv_band = `Low`.
  ENDIF.
  WRITE / |{ ls_employee-name }: { lv_band }|.
ENDLOOP.
```

Output (illustrative; not executed): Alice High, Bob Medium, Charlie High, Diana Low, Eve Medium.

</details>

**2. Print the department's floor with CASE: Engineering is floor 3, Marketing and Sales share floor 2, anything else prints `unknown`.**

<details><summary>Show answer</summary>

```abap
LOOP AT lt_employees INTO ls_employee.
  CASE ls_employee-department.
    WHEN `Engineering`.
      WRITE / |{ ls_employee-name }: floor 3|.
    WHEN `Marketing` OR `Sales`.
      WRITE / |{ ls_employee-name }: floor 2|.
    WHEN OTHERS.
      WRITE / |{ ls_employee-name }: unknown|.
  ENDCASE.
ENDLOOP.
```

</details>

**3. Add up salaries in table order and stop as soon as the running total passes 300000. Print how many employees were counted and the total.**

<details><summary>Show answer</summary>

```abap
DATA: lv_total TYPE i,
      lv_count TYPE i.

LOOP AT lt_employees INTO ls_employee.
  lv_total = lv_total + ls_employee-salary.
  lv_count = sy-tabix.
  IF lv_total > 300000.
    EXIT.
  ENDIF.
ENDLOOP.

WRITE / |{ lv_count } employees, total { lv_total }|.
```

Output (illustrative; not executed): `3 employees, total 345000` (120000 + 95000 = 215000, then + 130000 = 345000). The value of `sy-tabix` is copied into `lv_count` inside the loop, before anything else can change it.

</details>

## Key Takeaways

- `IF/ELSEIF/ELSE/ENDIF` and `CASE/WHEN/ENDCASE` handle branching.
- `DO n TIMES` for counted loops, `WHILE` for conditional loops, `LOOP AT` for iterating tables.
- `sy-index` = current `DO`/`WHILE` pass. `sy-tabix` = current `LOOP AT` row index. Both are 1-based.
- `EXIT` = break, `CONTINUE` = skip to next iteration, `CHECK` = conditional continue.
- `IS INITIAL` checks for default values — ABAP's way of checking "empty" or "unset."
- Every block ends with `END*` — ENDIF, ENDDO, ENDWHILE, ENDCASE, ENDLOOP.

## Next Lesson

You've seen `LOOP AT` and internal tables briefly. In **Lesson 9: Internal Tables — ABAP's Most Important Concept**, we'll dive deep into the data structure that makes ABAP unique — and the one you'll use in every single program you write.
