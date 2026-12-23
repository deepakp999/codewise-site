---
title: "Your First ABAP Program — Hello World in SE38"
description: "Write, activate, and run your first ABAP program. Learn REPORT, WRITE, DATA, comments, and the basic structure of every ABAP program."
order: 4
module: "sap-orientation"
module_title: "SAP & ABAP Orientation"
tags: ["abap", "hello world", "se38", "report", "write", "beginner"]
prev_slug: "navigating-sap-gui"
next_slug: "free-sap-practice-system"
---

# Your First ABAP Program — Hello World in SE38

## What You'll Learn
- How to create, activate, and run an ABAP program in SE38
- The REPORT statement and program structure
- How to declare variables with DATA
- How WRITE produces output, and why its spacing looks odd
- The main ABAP program types

This lesson uses SE38, so it needs a classic SAP system. If you don't have one yet, read on and come back after **Lesson 5**, which covers your options (and shows how to run the same code as a console class on the free BTP trial).

## Creating a Program Step by Step

### Step 1: Open SE38

Type `/nSE38` in the command field and press Enter. You see a screen with a "Program" input field.

### Step 2: Name Your Program

Type `Z_HELLO_WORLD` in the program field.

The `Z` (or `Y`) prefix puts the program in the customer namespace (Lesson 2). Use letters, digits and underscores; SE38 rejects names that are too long or in SAP's namespace.

### Step 3: Click "Create"

SAP asks for program attributes:
- **Title:** "My First ABAP Program" (free text)
- **Type:** "Executable Program" (the most common type)
- **Status:** "Test Program"
- **Application:** leave blank or pick any

Click Save. SAP then asks for a **package**, the container your program belongs to. For practice, choose **Local Object**, which puts it in package `$TMP`: local, never transported, no transport request needed. Real projects use a proper package with transports.

### Step 4: Write the Code

The editor opens. Replace any existing content with:

```abap
REPORT z_hello_world.

WRITE: / 'Hello, World!'.
WRITE: / 'This is my first ABAP program.'.
WRITE: / 'I am learning ABAP on Codewise.'.
```

### Step 5: Check Syntax (Ctrl+F2)

Click "Check" or press Ctrl+F2. If there are no errors, the status bar at the bottom shows a success message. If there's an error, the editor shows the line and a description.

### Step 6: Activate (Ctrl+F3)

Click "Activate" or press Ctrl+F3. Activation generates the runnable version of the program. If a popup lists inactive objects, select your program and confirm.

### Step 7: Run (F8)

Click "Execute" or press F8. The program runs and shows a list:

### Output (illustrative; not executed)
```
Hello, World!
This is my first ABAP program.
I am learning ABAP on Codewise.
```

Congratulations — that's your first ABAP program.

## Understanding the Code

### The REPORT Statement

```abap
REPORT z_hello_world.
```

Every executable program starts with `REPORT` and its name. The period is required: ABAP statements end with periods, not semicolons or line breaks.

### The WRITE Statement

```abap
WRITE: / 'Hello, World!'.
```

`WRITE` writes to the **list**, SAP's name for this kind of screen output. Piece by piece:

- `WRITE:` — the colon starts a *chained statement*, so one `WRITE` can take several items separated by commas
- `/` — start a new line (like `\n`)
- `'Hello, World!'` — a text literal in single quotes
- `.` — end of statement

Without `/`, output continues on the same line, and `WRITE` leaves one blank between the two pieces ([SAP's ABAP cheat sheet on lists](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/20_Selection_Screens_Lists.md) points this out):

```abap
WRITE 'Hello'.
WRITE 'World'.
```

### Output (illustrative; not executed)
```
Hello World
```

With `/`:

```abap
WRITE / 'Hello'.
WRITE / 'World'.
```

### Output (illustrative; not executed)
```
Hello
World
```

## Declaring Variables

ABAP declares variables with `DATA`. This course's running example is a small employee list; Alice from Engineering is the first employee:

```abap
REPORT z_variables_demo.

* Declare variables
DATA: lv_name   TYPE string VALUE `Alice`,
      lv_age    TYPE i VALUE 30,
      lv_salary TYPE p LENGTH 8 DECIMALS 2 VALUE '120000.00',
      lv_active TYPE abap_bool VALUE abap_true.

* Output them
WRITE: / 'Name:', lv_name.
WRITE: / 'Age:', lv_age.
WRITE: / 'Salary:', lv_salary.
WRITE: / 'Active:', lv_active.
```

### Output (illustrative; not executed)
```
Name: Alice
Age:          30
Salary:        120,000.00
Active: X
```

Two things look strange:

- **Numbers are right-aligned in a fixed-width field.** `WRITE` gives each type a default output length, so an integer gets leading blanks.
- **The thousands separator and decimal point follow your user settings.** A user with German-style settings sees `120.000,00`. String templates (Lesson 7) behave differently: by default they print `120000.00` with a period and no separators, and [`NUMBER = USER` switches to the user's format](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/07_String_Processing.md).

If you want predictable output, write a string template:

```abap
WRITE / |Salary: { lv_salary }|.
```

### Output (illustrative; not executed)
```
Salary: 120000.00
```

### Naming Convention: lv_, lt_, ls_, gv_, gt_, gs_

ABAP code commonly uses prefixes that show scope and kind:

```
lv_   → Local Variable         (lv_name, lv_count)
lt_   → Local Table            (lt_customers, lt_orders)
ls_   → Local Structure        (ls_customer, ls_order_header)
gv_   → Global Variable        (gv_company_code)
gt_   → Global Table           (gt_all_customers)
gs_   → Global Structure       (gs_current_user)
```

The language doesn't enforce it, and teams differ (some drop prefixes in modern code), but you'll meet it in most classic programs. When you see `lt_orders`, you know: local, a table, of orders.

### Common Data Types

```abap
DATA: lv_text    TYPE string,              " Variable-length text
      lv_char10  TYPE c LENGTH 10,         " Fixed-length text (10 characters)
      lv_integer TYPE i,                   " 4-byte integer
      lv_packed  TYPE p LENGTH 8 DECIMALS 2, " Packed decimal (for money)
      lv_float   TYPE f,                   " Binary floating point
      lv_date    TYPE d,                   " Date, YYYYMMDD
      lv_time    TYPE t,                   " Time, HHMMSS
      lv_bool    TYPE abap_bool.           " 'X' = true, ' ' = false
```

**Coming from Python:** Python has `str`, `int`, `float`, `bool`, `datetime`. ABAP has `string`/`c`, `i`, `p`/`f`, `abap_bool`, `d`/`t`. The big difference is `p` (packed decimal), used for money because it calculates exactly in decimal. ABAP also has fixed-length text (`c`), which Python doesn't. Lesson 6 covers all of these.

## Comments

```abap
* A full-line comment: the asterisk must be in column 1
WRITE / 'Hello'. " An end-of-line comment starts with a double quote
```

Remember the column rule: an indented `*` is a syntax error. Inside indented code, use `"`.

## A More Complete Example

Alice's annual salary is 120,000.00 and her bonus is 12 % (the same figures Lesson 12 uses):

```abap
REPORT z_employee_info.

DATA: lv_name       TYPE string VALUE `Alice`,
      lv_department TYPE string VALUE `Engineering`,
      lv_salary     TYPE p LENGTH 8 DECIMALS 2 VALUE '120000.00',
      lv_start_date TYPE d VALUE '20200115',
      lv_bonus_pct  TYPE i VALUE 12,
      lv_bonus      TYPE p LENGTH 8 DECIMALS 2,
      lv_total      TYPE p LENGTH 8 DECIMALS 2.

* Calculate bonus and total compensation
lv_bonus = lv_salary * lv_bonus_pct / 100.
lv_total = lv_salary + lv_bonus.

* Output report
WRITE / '=== Employee Report ==='.
WRITE / |Name: { lv_name }|.
WRITE / |Department: { lv_department }|.
WRITE / |Annual salary: { lv_salary }|.
WRITE / |Bonus ({ lv_bonus_pct } %): { lv_bonus }|.
WRITE / |Total compensation: { lv_total }|.
WRITE / |Start date: { lv_start_date DATE = ISO }|.
```

### Output (illustrative; not executed)
```
=== Employee Report ===
Name: Alice
Department: Engineering
Annual salary: 120000.00
Bonus (12 %): 14400.00
Total compensation: 134400.00
Start date: 2020-01-15
```

The arithmetic: 120,000.00 × 12 / 100 = 14,400.00, and 120,000.00 + 14,400.00 = 134,400.00. With a packed operand involved, ABAP calculates in packed decimal, so the result is exact. Using string templates keeps the layout tidy, and `DATE = ISO` prints the date as `YYYY-MM-DD` instead of the raw `20200115`.

## ABAP Program Types

We created an "Executable Program" (type 1). Others you'll meet:

```
Type 1  Executable program (REPORT)  — runs directly with F8, produces list output
Type M  Module pool                  — dialog programs with screens
Type F  Function group               — container for function modules
Type K  Class pool                   — a global class
Type I  Include program              — source code included in other programs
```

This course mostly writes type 1 programs. Function groups (Lessons 12 and 23) and classes (Lessons 12 and 22) come later.

## The Program Flow

When you press F8:

1. SAP loads the active version of your program.
2. The ABAP runtime runs the statements.
3. Each `WRITE` adds to a **list buffer**; nothing is shown yet.
4. When the program ends, the list is displayed.

This is different from a script printing to a terminal line by line. ABAP builds the whole list first and then displays it.

## Common Mistakes

- **Missing period.** Every statement ends with a period. Leave one out and the syntax check often reports the error on the *next* line.
- **Double quotes for text.** Text literals use single quotes (`'Hello'`) or backquotes (`` `Hello` `` for type `string`). A double quote starts a comment: `WRITE 'Hello'. "This prints Hello`.
- **Forgetting to activate.** Saving (Ctrl+S) stores the source; only activating (Ctrl+F3) makes the change runnable. "I changed the code but it still does the old thing" usually means you didn't activate.
- **Indenting a `*` comment.** `*` works only in column 1.
- **A name without Z or Y.** SAP rejects it as outside the customer namespace.

## Practice

**1. Write `Z_HELLO_NAME` that stores your name in a `string` variable and prints `Hello, <name>!` on one line, with no blank before the `!`.**

<details><summary>Show answer</summary>

```abap
REPORT z_hello_name.

DATA lv_name TYPE string VALUE `Alice`.

WRITE / |Hello, { lv_name }!|.
```

`WRITE: / 'Hello,', lv_name, '!'.` would print `Hello, Alice !`, because `WRITE` puts a blank between items. A string template builds one piece of text, so there's no extra blank.

</details>

**2. Alice gets a 10 % raise. Extend the complete example so it also prints her new salary.**

<details><summary>Show answer</summary>

Add a declaration and two statements to `Z_EMPLOYEE_INFO`:

```abap
DATA lv_new_salary TYPE p LENGTH 8 DECIMALS 2.

lv_new_salary = lv_salary * 11 / 10.
WRITE / |New salary: { lv_new_salary }|.
```

The result is 132000.00. Why `* 11 / 10` and not `* 1.1`? ABAP numeric literals are whole numbers only; `1.1` would end the statement at the period. Multiplying by 11 and dividing by 10 keeps everything in exact packed arithmetic.

</details>

**3. This program has three errors. Find them.**

```abap
REPORT z_broken
  * Print a greeting
WRITE / "Hello".
```

<details><summary>Show answer</summary>

1. `REPORT z_broken` has no period.
2. The `*` comment is indented; a `*` comment must start in column 1.
3. `"Hello"` uses double quotes, which start a comment. Everything after the first `"`, the closing period included, is ignored, so `WRITE /` has nothing to write and no end. Use `'Hello'`.

```abap
REPORT z_broken.
* Print a greeting
WRITE / 'Hello'.
```

</details>

## Key Takeaways

- Every executable ABAP program starts with `REPORT program_name.`
- Statements end with periods. Comments use `*` (column 1 only) or `"` (anywhere).
- `DATA` declares variables. `WRITE` writes to the list; `/` starts a new line, and items on one line are separated by a blank.
- WRITE formats numbers by your user settings; string templates give predictable output.
- The workflow is: write → check (Ctrl+F2) → activate (Ctrl+F3) → run (F8).
- Save practice programs as local objects in `$TMP`.

## Next Lesson

You've written your first program, but in a system we haven't set up yet. In **Lesson 5: Setting Up an SAP Practice System**, we look at which systems can run this course's code today, what they cost, and how to check your setup.
