---
title: "Work Areas, Field Symbols, and Data References"
description: "Learn the three ways to access internal table data in ABAP: work areas (copy), field symbols (pointer), and data references. Understand when to use each."
order: 11
module: "abap-fundamentals"
module_title: "ABAP Language Fundamentals"
tags: ["abap", "field symbols", "data references", "work area", "intermediate"]
prev_slug: "working-with-internal-tables"
next_slug: "subroutines-functions-methods"
---

# Work Areas, Field Symbols, and Data References

## What You'll Learn
- Three ways to access table rows: work areas, field symbols, data references
- Why a field symbol changes the table and a work area doesn't
- How to check whether READ TABLE found a row (and the trap with field symbols)
- When to use each one

## Setup

All snippets in this lesson belong to one program. Paste this first, then add each snippet below it. The data is the employee table from Lessons 9 and 10.

```abap
REPORT z_access_methods.

TYPES: BEGIN OF ty_employee,
         name       TYPE string,
         department TYPE string,
         salary     TYPE i,
       END OF ty_employee,
       ty_employee_tab TYPE STANDARD TABLE OF ty_employee WITH EMPTY KEY.

DATA: lt_employees TYPE ty_employee_tab,
      ls_employee  TYPE ty_employee.

START-OF-SELECTION.
  lt_employees = VALUE #(
    ( name = 'Alice' department = 'Engineering' salary = 120000 )
    ( name = 'Bob'   department = 'Marketing'   salary = 95000 )
  ).
```

## 1. Work Area (INTO): Makes a Copy

```abap
  LOOP AT lt_employees INTO ls_employee.
    ls_employee-salary = ls_employee-salary + 10000.   " changes the COPY only
    WRITE: / |{ ls_employee-name }: { ls_employee-salary }|.
  ENDLOOP.

  WRITE: / '--- Original table ---'.
  LOOP AT lt_employees INTO ls_employee.
    WRITE: / |{ ls_employee-name }: { ls_employee-salary }|.
  ENDLOOP.
```

### Output (illustrative; not executed)
```
Alice: 130000
Bob: 105000
--- Original table ---
Alice: 120000
Bob: 95000
```

The work area is a copy. Changing it doesn't touch the table. To write the change back you need `MODIFY lt_employees FROM ls_employee` (Lesson 10).

**Coming from Python:** It's like looping over `copy.deepcopy(employees)`: you work on copies, not the originals.

## 2. Field Symbol (ASSIGNING): Direct Access, No Copy

```abap
  FIELD-SYMBOLS <ls_employee> TYPE ty_employee.

  LOOP AT lt_employees ASSIGNING <ls_employee>.
    <ls_employee>-salary = <ls_employee>-salary + 10000.   " changes the table row
  ENDLOOP.

  WRITE: / '--- After ASSIGNING loop ---'.
  LOOP AT lt_employees INTO ls_employee.
    WRITE: / |{ ls_employee-name }: { ls_employee-salary }|.
  ENDLOOP.
```

### Output (illustrative; not executed)
```
--- After ASSIGNING loop ---
Alice: 130000
Bob: 105000
```

A field symbol is a name for memory that already exists, here the table row itself. Changing `<ls_employee>` changes the row, so no MODIFY is needed.

**Coming from Java:** Like `for (Employee emp : employees)` where `emp` refers to the real object. ABAP makes the difference explicit: `INTO` = copy, `ASSIGNING` = the row itself.

**Coming from C:** Like a pointer that's dereferenced automatically. You write `<fs>-name`, not `fs->name`.

## 3. Data Reference (REFERENCE INTO): A Typed Pointer

```abap
  DATA lr_employee TYPE REF TO ty_employee.

  LOOP AT lt_employees REFERENCE INTO lr_employee.
    lr_employee->salary = lr_employee->salary + 5000.   " also changes the table row
    WRITE: / |{ lr_employee->name }: { lr_employee->salary }|.
  ENDLOOP.
```

### Output (illustrative; not executed)
```
Alice: 135000
Bob: 110000
```

The values continue from the previous snippet (130000 + 5000). A data reference is a variable that holds the address of the row, and you reach the fields with `->`. Unlike a field symbol, a reference is an ordinary variable: you can store it in a table, pass it to a method and keep it for later.

## When to Use Each

| Method | Copies the row? | Changes the table? | Best for |
|---|---|---|---|
| `INTO wa` | Yes | No (needs MODIFY) | Read-only access, small rows |
| `ASSIGNING <fs>` | No | Yes, directly | Changing rows in a loop, wide rows |
| `REFERENCE INTO ref` | No | Yes, directly | Keeping a pointer for later, passing to methods |

**Rule of thumb:** reading only, use `INTO`. Changing rows, use `ASSIGNING`. Need to keep or pass the pointer, use `REFERENCE INTO`.

## Field Symbol Syntax

### Declaration

```abap
  " Typed field symbol (preferred)
  FIELD-SYMBOLS <ls_emp_typed> TYPE ty_employee.

  " Generic field symbol: accepts any data object, but no compile-time checks
  FIELD-SYMBOLS <lv_any> TYPE any.

  " Inline declaration (ABAP 7.40+): declared where it's first used
  LOOP AT lt_employees ASSIGNING FIELD-SYMBOL(<ls_emp>).
    WRITE: / <ls_emp>-name.
  ENDLOOP.
```

### ASSIGN: Pointing a Field Symbol at a Variable

```abap
  DATA lv_value TYPE i VALUE 42.
  FIELD-SYMBOLS <lv_ref> TYPE i.

  ASSIGN lv_value TO <lv_ref>.
  WRITE: / <lv_ref>.      " 42

  <lv_ref> = 100.         " changes lv_value
  WRITE: / lv_value.      " 100
```

## Did READ TABLE Find the Row? Check sy-subrc

This is the trap. When `READ TABLE ... ASSIGNING` finds nothing, it sets `sy-subrc` to 4 but leaves the field symbol **as it was**. If the field symbol already pointed at a row, it still points there. SAP's release notes for ABAP 7.57 say it directly: without the new addition `ELSE UNASSIGN`, "the field symbol keeps its previous state" ([SAP ABAP cheat sheets, release news](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/33_ABAP_Release_News.md)).

```abap
  FIELD-SYMBOLS <ls_found> TYPE ty_employee.

  READ TABLE lt_employees ASSIGNING <ls_found> WITH KEY name = 'Alice'.   " found
  READ TABLE lt_employees ASSIGNING <ls_found> WITH KEY name = 'Nobody'.  " not found
  DATA(lv_subrc) = sy-subrc.        " save it before any other statement runs

  IF <ls_found> IS ASSIGNED.
    WRITE: / |IS ASSIGNED says yes: { <ls_found>-name }|.   " still Alice!
  ENDIF.

  IF lv_subrc = 0.
    WRITE: / 'Found'.
  ELSE.
    WRITE: / 'Not found'.                                  " the correct answer
  ENDIF.
```

### Output (illustrative; not executed)
```
IS ASSIGNED says yes: Alice
Not found
```

So:
- **Check `sy-subrc` right after READ TABLE**, whether you used INTO, ASSIGNING or REFERENCE INTO. Copy it to a variable if other statements run before you test it, because many statements overwrite `sy-subrc`.
- On ABAP release 7.57 or later you can write `READ TABLE ... ASSIGNING <fs> ELSE UNASSIGN ...`, so a miss leaves the field symbol unassigned.
- `IS ASSIGNED` answers a different question: has this field symbol been given any memory yet, for example before the first loop pass?

## Performance: Copy vs. In Place

```abap
  DATA: lt_big_table TYPE ty_employee_tab,
        ls_row       TYPE ty_employee.

  lt_big_table = VALUE #( FOR i = 1 UNTIL i > 100000
                          ( name = |Emp { i }| department = 'Sales' salary = 50000 ) ).

  " Copy + write back: two moves per row
  LOOP AT lt_big_table INTO ls_row.
    ls_row-department = 'Marketing'.
    MODIFY lt_big_table FROM ls_row.
  ENDLOOP.

  " In place: no copy, no write back
  LOOP AT lt_big_table ASSIGNING FIELD-SYMBOL(<ls_row>).
    <ls_row>-department = 'Engineering'.
  ENDLOOP.
```

The field symbol version skips copying each row into the work area and back again. The wider the row, the bigger the saving. Measure it on your own system with the runtime analysis (transaction SAT, Lesson 28) instead of trusting a fixed figure.

## Common Mistakes

- **Changing a work area and forgetting MODIFY.** `LOOP AT ... INTO ls_work. ls_work-field = 'X'.` doesn't change the table. Field symbols don't have this problem.
- **Testing IS ASSIGNED after READ TABLE.** A failed read can leave the old assignment in place. Test `sy-subrc`.
- **Keeping a pointer after its row is gone.** After `DELETE` or `CLEAR` on the table, don't keep using a field symbol or reference that pointed into it. Read the row again first.
- **Mixing up `-` and `->`.** Field symbols use a dash: `<ls_emp>-name`. Data references use an arrow: `lr_emp->name`.
- **Using `TYPE any` when you know the type.** Generic field symbols lose compile-time checks. Type them.

## Key Takeaways

- `INTO` copies the row. `ASSIGNING` gives you the row itself. `REFERENCE INTO` gives you a pointer to it.
- Use field symbols in loops that change data. Use work areas when you only read.
- After READ TABLE, always check `sy-subrc`. On 7.57+ add `ELSE UNASSIGN` if you also rely on the field symbol's state.
- Inline `FIELD-SYMBOL(<fs>)` in loops is the cleanest modern syntax.

## Practice

Add each answer to the end of the setup program.

**1. Give everyone in Engineering a 5 percent raise in place, without a work area or MODIFY.**

<details><summary>Show answer</summary>

```abap
  LOOP AT lt_employees ASSIGNING FIELD-SYMBOL(<ls_eng>)
       WHERE department = 'Engineering'.
    <ls_eng>-salary = <ls_eng>-salary * 105 / 100.
  ENDLOOP.
```

`salary` is type `i`, so the result is rounded to a whole number. Starting from the setup data, Alice's 120000 becomes 126000.

</details>

**2. Look up Bob with a field symbol and print his salary, or "Bob not found". Make the check safe.**

<details><summary>Show answer</summary>

```abap
  READ TABLE lt_employees ASSIGNING FIELD-SYMBOL(<ls_bob>) WITH KEY name = 'Bob'.
  IF sy-subrc = 0.
    WRITE: / |Bob earns { <ls_bob>-salary }|.
  ELSE.
    WRITE: / 'Bob not found'.
  ENDIF.
```

The test is `sy-subrc`, not `IS ASSIGNED`.

</details>

**3. Collect references to every employee earning more than 100000 in a table of references, then print their names from that table.**

<details><summary>Show answer</summary>

```abap
  DATA lt_high_earners TYPE STANDARD TABLE OF REF TO ty_employee WITH EMPTY KEY.

  LOOP AT lt_employees REFERENCE INTO DATA(lr_emp) WHERE salary > 100000.
    APPEND lr_emp TO lt_high_earners.
  ENDLOOP.

  LOOP AT lt_high_earners INTO DATA(lr_high).
    WRITE: / lr_high->name.
  ENDLOOP.
```

Each entry points at a row of `lt_employees`, so this works only while those rows still exist.

</details>

## Next Lesson

You can work with data. Now let's organize your code. In **Lesson 12: Subroutines, Function Modules, and Methods**, we'll learn ABAP's three modularization techniques, from the oldest (FORMs) to the newest (classes and methods).
