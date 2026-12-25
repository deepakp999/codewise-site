---
title: "Debugging ABAP Programs"
description: "Use the ABAP debugger in SAP GUI and in ADT: breakpoints, stepping, watchpoints, changing values, short dumps in ST22, and performance traces with SAT, ST05 and ADT profiling."
order: 28
module: "real-world-skills"
module_title: "Real-World Skills & Interview Prep"
tags: ["abap", "debugging", "breakpoints", "watchpoints", "sat", "adt", "intermediate"]
prev_slug: "bdc-lsmw"
next_slug: "enhancements"
---

# Debugging ABAP Programs

## What You'll Learn
- The ways to start the debugger, and which breakpoints belong in code
- Stepping through code in SAP GUI and in ADT (Eclipse)
- Inspecting and changing variables and internal tables
- Watchpoints and conditional breakpoints
- Short dumps (ST22), wrong output and endless loops
- Finding slow code with SAT, ST05 and ADT profiling

## Two Debuggers, Same Ideas

ABAP has two debugger front ends: the **ABAP Debugger in SAP GUI** (the "new debugger", standard since SAP NetWeaver 7.0) and the **ABAP debugger in ADT**, the Eclipse-based ABAP Development Tools. Both control the same session on the server, and the keys are the same. This lesson shows the SAP GUI view and notes where ADT differs; SAP's [ADT debugging tutorial on SAP Learning](https://learning.sap.com/learning-journeys/acquire-core-abap-skills/debugging-an-abap-program_d070e545-efd5-4d87-8b75-20f18d7b7d3b) walks through the Eclipse side step by step.

## Starting the Debugger

### Breakpoints set in the editor

In SE38 or SE80, put the cursor on a line and choose *Set/Delete Breakpoint* (or click the margin). In ADT, double-click the left margin or right-click it and choose *Toggle Breakpoint*; the program must be activated first. These breakpoints belong to **you**: they don't stop other users.

- **Session breakpoints** (SAP GUI) apply to your current logon session.
- **External (user) breakpoints** stop when your user runs the code from somewhere else: an RFC call, an HTTP request or a Fiori app. ADT breakpoints are user breakpoints and, as SAP Learning notes, they stay active across ADT sessions until you delete or deactivate them.

### `/h` in the command field

Type `/h`, press Enter, then run a transaction or press a button. The debugger opens at the next statement. This is the standard way into a standard transaction you didn't write.

### Breakpoints in the source code

```abap
REPORT z_debug_demo.

DATA lv_total TYPE i.

BREAK-POINT.   " Stops for every user who runs this. Never transport it.

DO 5 TIMES.
  lv_total = lv_total + sy-index.
ENDDO.

WRITE: / |Total: { lv_total }|.
```

```
Output (illustrative; not executed)
Total: 15
```

A plain `BREAK-POINT` is always active. The keyword documentation says such breakpoints are [for testing only and not permitted in production programs](https://eduardocopat.github.io/abap-docs/7.54/abapbreak-point) (7.54 mirror), and the extended program check reports them as errors. Two better options when a breakpoint really has to be in the code:

- `BREAK-POINT ID zemp.` belongs to a **checkpoint group** created in transaction SAAB. It does nothing until someone activates the group for themselves, so it can stay in transported code.
- `BREAK` followed by a user name (for example `BREAK jsmith.`) is, according to the same page, a predefined macro rather than a statement. It stops only for that user, but it still has no place in transported code.

## The Debugger Screen

```
┌──────────────────────────────────────────────────────┐
│ Source code, current line highlighted                │
│ ▶ lv_total = lv_total + sy-index.                    │
├──────────────────────────┬───────────────────────────┤
│ Variables                │ Call stack                │
│ LV_TOTAL   6             │ Z_DEBUG_DEMO, line 8      │
│ SY-INDEX   3             │                           │
├──────────────────────────┴───────────────────────────┤
│ Tabs: Breakpoints / Watchpoints / Tables / Objects   │
└──────────────────────────────────────────────────────┘
```

In ADT the same information sits in the **Debug perspective**: the source editor, the *Variables* view, the *Debug* view with the call stack, and *Breakpoints*.

## Stepping Through Code

SAP's ADT documentation describes the [stepping controls](https://help.sap.com/doc/saphelp_nw75/7.5.5/en-US/4e/c345b96e391014adc9fffe4e204223/content.htm); SAP GUI uses the same function keys:

| Key | ADT name | What it does |
|---|---|---|
| F5 | Step Into | Run one statement; if it calls a method or function, go inside |
| F6 | Step Over | Run one statement; a call runs completely |
| F7 | Step Return | Run until the current procedure returns to its caller |
| F8 | Resume | Run to the next breakpoint, or to the end |
| Shift+F8 | Run to Line | Run to the line where the cursor is |
| Shift+F12 | Jump to Line | Move the execution point without running the lines in between |

Jumping backwards doesn't undo anything: variables keep their current values.

## Inspecting and Changing Variables

- **Double-click** a variable in the source to show it (SAP GUI), or hover over it (ADT).
- **Internal tables:** double-click the table name to see all rows; you can scroll, search and filter.
- **Structures and objects:** drill down into components and attributes.

You can also **change values** while debugging: overtype the value and press Enter (SAP GUI), or right-click and choose *Change Value* (ADT). Use it to test a branch quickly ("what if `lv_total` were 100?"). It needs a special debug authorization, every change is logged in the system log, and it never fixes anything: the next run uses the code as it is. Never change values in production.

## Watchpoints and Conditional Breakpoints

A **watchpoint** stops the program when a variable changes, or when a condition on it becomes true. It answers "where does `lv_status` turn from `A` to `X`?" without you knowing where to look.

1. In the debugger, create a watchpoint (SAP GUI: *Watchpoints* tab; ADT: right-click the variable in the *Variables* view).
2. Enter the variable and, optionally, a condition such as `lv_total > 10`.
3. Press F8. The debugger stops right after the statement that changed it.

ADT also offers **conditional breakpoints** (stop at this line only if `sy-index > 20`), **statement breakpoints** (stop at every `SELECT`, wherever it is) and **exception breakpoints** (stop when a given exception class is raised), all described in the SAP Learning tutorial linked above. SAP GUI has the equivalents under *Breakpoints → Breakpoint at Statement* and *at Exception*.

## Common Scenarios

### A short dump

When a program crashes, the runtime writes a short dump. Open **ST22**, find yours by date and user, and read:

1. **Runtime error and exception class,** for example `COMPUTE_INT_ZERODIV` (division by zero) or `CX_SY_ITAB_LINE_NOT_FOUND` (a table expression found no row).
2. **"What happened?" and "Error analysis",** in plain language.
3. **Source code extract** with the failing line marked, and the program name.

When the dump appears on your own screen right after the crash, its *Debugger* button opens the debugger at the failing statement, with the variables as they were. For a dump you find later in ST22 that's no longer possible: set a breakpoint just before the failing line and run again.

### Wrong output

1. Set a breakpoint just before the output (the `WRITE` loop or the ALV call).
2. Look at the internal table that feeds it. Is the data already wrong?
3. If yes, move backwards: set breakpoints after the `SELECT` and after each calculation, and find the first place where the data is wrong. A watchpoint on the bad field often gets you there in one step.

### A program that never ends

Open a second session and start SM50 (work process overview). Select the work process that runs your program and use its debugging function to attach the debugger; this also works for background jobs, with the right authorization. Then look at the loop counter and the exit condition: why is it never true?

## Performance: Measure, Don't Guess

| Tool | Answers |
|---|---|
| **SAT** (ABAP Trace / Runtime Analysis) | Where does the time go, statement by statement and call by call? SAT is [the successor of SE30](https://community.sap.com/t5/application-development-and-automation-blog-posts/next-generation-abap-runtime-analysis-sat-introduction/ba-p/12898385), introduced with SAP NetWeaver 7.0 EhP2. |
| **ST05** (Performance Trace) | Which SQL statements ran, how often, and how long each took. Switch the SQL trace on, run the program, switch it off and display the trace. |
| **ADT ABAP Profiling** | The ABAP trace [built into ADT](https://help.sap.com/doc/saphelp_nw75/7.5.5/en-US/4e/c16bf76e391014adc9fffe4e204223/content.htm), with views for hit lists and call trees. |

In SAT, a trace starts from a **measurement variant** (what to record), and the results come as a **hit list** (the most expensive statements), a **call hierarchy** and a **processing-blocks** view, as described in SAP's SAT introduction. SE30 still appears in old documentation; on current systems use SAT.

The classic finding: most of the time is spent in one `SELECT` inside a `LOOP`. Replace it with one `SELECT` with a join or `FOR ALL ENTRIES` before the loop (Lesson 15). ST05 then shows one statement instead of thousands.

## Tips from Daily Work

1. **Start from the symptom and work backwards.** Wrong total on screen? Begin at the output.
2. **Read the call stack** when you don't know how you got somewhere.
3. **Step into standard code** when a BAPI returns an error you don't understand. F5 into it and find the check that fails. Reading SAP's code is allowed; changing it isn't (Lesson 29).
4. **Write down values** at key points. Patterns show up on paper that you miss on screen.

## Common Mistakes

- **Transporting `BREAK-POINT`.** It stops every user in dialog. Use session or user breakpoints, or `BREAK-POINT ID` with a checkpoint group.
- **"Fixing" data in the debugger.** The next run is wrong again. Fix the code.
- **Forgetting old ADT breakpoints.** They persist; delete them when you're done.
- **Optimising by guesswork.** Measure with SAT or ST05 first.

## Practice

**1.** This report should print the average Marketing salary (Bob 95,000 and Eve 92,000, so 93,500), but prints 46,000. Find the bug with a watchpoint on `lv_sum`, then fix it.

```abap
REPORT z_debug_average.

DATA: lt_employees TYPE STANDARD TABLE OF zemployees WITH EMPTY KEY,
      lv_sum       TYPE zemployees-salary,
      lv_count     TYPE i,
      lv_average   TYPE zemployees-salary.

lt_employees = VALUE #(
  ( employee_id = '0000000001' name = 'Alice Johnson' department = 'Engineering' salary = 120000 currency = 'USD' )
  ( employee_id = '0000000002' name = 'Bob Smith'     department = 'Marketing'   salary = 95000 currency = 'USD' )
  ( employee_id = '0000000003' name = 'Charlie Brown' department = 'Engineering' salary = 130000 currency = 'USD' )
  ( employee_id = '0000000004' name = 'Diana Lopez'  department = 'Sales'       salary = 88000 currency = 'USD' )
  ( employee_id = '0000000005' name = 'Eve Davis'    department = 'Marketing'   salary = 92000 currency = 'USD' ) ).

LOOP AT lt_employees INTO DATA(ls_employee) WHERE department = 'Marketing'.
  lv_sum   = ls_employee-salary.
  lv_count = lv_count + 1.
ENDLOOP.

lv_average = lv_sum / lv_count.
WRITE: / |Average Marketing salary: { lv_average }|.
```

<details><summary>Show answer</summary>

Set a breakpoint on the `LOOP`, add a watchpoint on `lv_sum`, and press F8. It stops after Bob (95,000) and again after Eve, where it shows 92,000 instead of 187,000: the line overwrites the sum instead of adding to it.

```abap
  lv_sum   = lv_sum + ls_employee-salary.
```

Output after the fix (illustrative; not executed): `Average Marketing salary: 93500.00`.

</details>

**2.** This loop never ends. Without reading the code first, break into it, look at the variables, and explain why.

```abap
REPORT z_debug_endless.

DATA lv_index TYPE i VALUE 1.

WHILE lv_index <= 5.
  WRITE: / lv_index.
  IF lv_index = 3.
    CONTINUE.
  ENDIF.
  lv_index = lv_index + 1.
ENDWHILE.
```

<details><summary>Show answer</summary>

Attach the debugger from SM50 in a second session and look at `lv_index`: it stays 3. When `lv_index` is 3, `CONTINUE` jumps back to the `WHILE` condition before the increment, so the value never changes. Increment before the check:

```abap
WHILE lv_index <= 5.
  WRITE: / lv_index.
  lv_index = lv_index + 1.
ENDWHILE.
```

If 3 should be skipped, test for it before the `WRITE` and still increment first.

</details>

**3.** Leave a breakpoint in `z_debug_average` that you can switch on and off for yourself, even after the program is transported.

<details><summary>Show answer</summary>

Create a checkpoint group `ZEMP` in SAAB, then put an activatable breakpoint in the code:

```abap
LOOP AT lt_employees INTO DATA(ls_employee) WHERE department = 'Marketing'.
  BREAK-POINT ID zemp.
  lv_sum   = lv_sum + ls_employee-salary.
  lv_count = lv_count + 1.
ENDLOOP.
```

It's inactive by default. In SAAB, activate the group for your user, with *Breakpoints: Break*, and only your runs stop there.

</details>

## Key Takeaways

- Use editor breakpoints (session or user), `/h`, or `BREAK-POINT ID` with a checkpoint group. A plain `BREAK-POINT` never goes to production.
- F5 step into, F6 step over, F7 step return, F8 resume, in SAP GUI and ADT alike.
- Watchpoints stop where a value changes; ADT adds conditional, statement and exception breakpoints.
- ST22 shows short dumps with the failing line. Right after a crash, the dump screen's *Debugger* button opens the debugger at that line.
- Measure performance with SAT (not SE30), ST05 for SQL, or ADT profiling.

## Next Lesson

Debugging fixes your own code. To change what SAP's standard code does without modifying it, you use enhancements. In **Lesson 29: Enhancements — User Exits, BAdIs and the Enhancement Framework**, you'll learn the options and how SAP's clean core rules rank them.
