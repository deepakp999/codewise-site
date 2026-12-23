---
title: "Modifying Data — INSERT, UPDATE, DELETE, MODIFY"
description: "Write to SAP database tables safely: INSERT, UPDATE, DELETE and MODIFY, database LUW vs. SAP LUW, COMMIT WORK and ROLLBACK WORK, update function modules, and SAP lock objects with ENQUEUE and DEQUEUE."
order: 16
module: "data-dictionary"
module_title: "Data Dictionary & Database"
tags: ["abap", "insert", "update", "delete", "commit", "sap luw", "lock objects", "intermediate"]
prev_slug: "open-sql-reading"
next_slug: "table-types-structures-ranges"
---

# Modifying Data — INSERT, UPDATE, DELETE, MODIFY

## What You'll Learn
- INSERT, UPDATE, DELETE and MODIFY, for single rows and whole tables
- What `sy-subrc` and `sy-dbcnt` tell you after each one
- The difference between a database LUW and an SAP LUW
- COMMIT WORK, ROLLBACK WORK and the update task
- SAP lock objects: ENQUEUE and DEQUEUE, which every real write needs

All examples write to ZEMPLOYEES (Lesson 13), which holds Alice and Bob from Lesson 14. At the end of the first section the table holds the five employees the rest of the course uses.

## INSERT: Adding Rows

```abap
REPORT z_modify_data.

DATA: ls_emp      TYPE zemployees,
      lt_new_emps TYPE STANDARD TABLE OF zemployees WITH EMPTY KEY.

START-OF-SELECTION.
  " Single row
  ls_emp = VALUE #( employee_id = '0000000003' name = 'Charlie Brown'
                    department = 'Engineering' salary = '130000.00'
                    currency = 'USD' hire_date = '20210320' ).
  INSERT zemployees FROM @ls_emp.
  IF sy-subrc = 0.
    WRITE: / 'Charlie inserted'.
  ELSE.
    WRITE: / 'Charlie already exists'.            " sy-subrc = 4
  ENDIF.

  " Several rows in one statement
  lt_new_emps = VALUE #(
    ( employee_id = '0000000004' name = 'Diana Lopez' department = 'Sales'
      salary = '88000.00' currency = 'USD' hire_date = '20221110' )
    ( employee_id = '0000000005' name = 'Eve Davis'   department = 'Marketing'
      salary = '92000.00' currency = 'USD' hire_date = '20200805' ) ).
  INSERT zemployees FROM TABLE @lt_new_emps ACCEPTING DUPLICATE KEYS.
  WRITE: / |{ sy-dbcnt } rows inserted from the table|.
```

- A single-row INSERT whose key already exists sets `sy-subrc = 4`.
- An INSERT **from a table** with an existing key is a **runtime error**, unless you add `ACCEPTING DUPLICATE KEYS`, which skips those rows and sets `sy-subrc = 4` ([SAP ABAP cheat sheet: ABAP SQL](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/03_ABAP_SQL.md)).
- `sy-dbcnt` holds the number of rows affected.
- You don't fill MANDT: ABAP SQL uses the current client.
- One statement for many rows is much cheaper than one INSERT per row in a loop.

## MODIFY: Insert or Update

```abap
  " Frank is a temporary employee for the next examples
  ls_emp = VALUE #( employee_id = '0000000006' name = 'Frank Wilson'
                    department = 'Engineering' salary = '145000.00'
                    currency = 'USD' hire_date = '20180412' ).
  MODIFY zemployees FROM @ls_emp.        " inserts, or updates if 6 exists
```

MODIFY is convenient, but it hides whether you created or changed data. In production code prefer an explicit INSERT or UPDATE.

## UPDATE: Changing Rows

```abap
  " Change chosen columns with SET (the safe default)
  UPDATE zemployees SET salary = salary + 5000
    WHERE employee_id = '0000000006'.
  WRITE: / |{ sy-dbcnt } row(s) updated|.

  " Overwrite a whole row from a structure
  SELECT SINGLE * FROM zemployees WHERE employee_id = '0000000006'
    INTO @DATA(ls_frank).
  ls_frank-department = 'Sales'.
  UPDATE zemployees FROM @ls_frank.
```

`UPDATE ... FROM` a structure **overwrites every non-key column** with the structure's values. If you fill only the key and one field, the others become blank. So read the row first, as above, or use `SET`.

## DELETE: Removing Rows

```abap
  " By condition
  DELETE FROM zemployees WHERE employee_id = '0000000006'.
  WRITE: / |{ sy-dbcnt } row(s) deleted|.

  " By the keys in an internal table
  DATA lt_to_delete TYPE STANDARD TABLE OF zemployees WITH EMPTY KEY.
  lt_to_delete = VALUE #( ( employee_id = '0000000098' ) ( employee_id = '0000000099' ) ).
  DELETE zemployees FROM TABLE @lt_to_delete.     " sy-subrc = 4: rows didn't exist

  COMMIT WORK.
```

Frank is gone again, and the table holds Alice, Bob, Charlie, Diana and Eve. `DELETE FROM zemployees.` without WHERE deletes every row of the client. Read your WHERE twice before running a DELETE.

### Output of z_modify_data on the first run (illustrative; not executed)
```
Charlie inserted
2 rows inserted from the table
1 row(s) updated
1 row(s) deleted
```

## Two Kinds of LUW

A **logical unit of work (LUW)** is all-or-nothing: either every change in it is saved, or none is. ABAP has two kinds ([SAP ABAP cheat sheet: SAP LUW](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/17_SAP_LUW.md)):

**Database LUW.** The database's own transaction, ended by a database commit or rollback. In AS ABAP, database commits happen **implicitly** more often than beginners expect, for example when a dialog step ends (a new screen is sent), on synchronous or asynchronous RFC calls, on `WAIT`, and when error, information or warning messages are sent. A runtime error or a type `A` message triggers an implicit database rollback.

**SAP LUW.** A business transaction that may span several screens, and therefore several work processes and several database LUWs. Think of a bank transfer entered on two screens: the debit and the credit must be saved together. Because every screen change commits the database, you can't simply write to the database on screen 1. Instead, you collect (bundle) the changes and write them all at the end in one database LUW.

That's what `COMMIT WORK` is really for. It:
- ends the current SAP LUW and starts a new one,
- runs everything registered for the end of the LUW, above all **update function modules**,
- triggers a database commit.

`ROLLBACK WORK` ends the SAP LUW too, discards all registrations and rolls back the database.

So the old advice "forget COMMIT WORK and your data is lost when the program ends" isn't the real story. Direct ABAP SQL writes are usually committed implicitly anyway. What you lose without COMMIT WORK is the controlled end of the SAP LUW: registered updates never run, and a later error can leave half your changes saved.

## The Update Task

An **update function module** is a function module with the processing type **Update Module** (SE37 → Attributes). You don't call it directly. You **register** it with `CALL FUNCTION ... IN UPDATE TASK`, and `COMMIT WORK` executes all registrations together in an update work process:

| Statement | What happens |
|---|---|
| `COMMIT WORK` | Asynchronous update: your program continues while the update runs |
| `COMMIT WORK AND WAIT` | Synchronous update: your program waits until the update has finished |
| `SET UPDATE TASK LOCAL` (before registering) | Local update in your own work process |

If an update module fails with a runtime error, the update work process rolls back and notifies the user. Use `AND WAIT` when the next statement needs the saved data, for example when you read it again or call a BAPI that depends on it.

Create `Z_UPDATE_EMPLOYEE` in function group `ZCW_HR` (Lesson 12): processing type **Update Module**, one import parameter `IS_EMPLOYEE TYPE ZEMPLOYEES` with **Pass Value** ticked (update modules take their parameters by value), and this body:

```abap
FUNCTION z_update_employee.
*"----------------------------------------------------------------------
*" Interface (generated by SE37): IMPORTING VALUE(IS_EMPLOYEE) TYPE ZEMPLOYEES
*"----------------------------------------------------------------------
  UPDATE zemployees FROM @is_employee.
  IF sy-subrc <> 0.
    MESSAGE 'Employee to update does not exist' TYPE 'A'.   " aborts and rolls back the update
  ENDIF.
ENDFUNCTION.
```

## SAP Locks: ENQUEUE and DEQUEUE

Database locks only last until the next database commit, so they can't protect an SAP LUW that spans several. SAP's answer is its own **lock concept**, based on **lock objects** in the DDIC. When you activate a lock object, SAP generates two function modules, `ENQUEUE_<name>` and `DEQUEUE_<name>`. Locks are **not automatic**: every program that changes the data must request the lock itself ([SAP ABAP cheat sheet: SAP LUW](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/17_SAP_LUW.md)).

Create the lock object in SE11 (**Lock object**, name `EZEMPLOYEE`; customer lock object names start with `EZ` or `EY`), with primary table `ZEMPLOYEES` and lock mode **Write lock (E)**. The lock arguments are the key fields MANDT and EMPLOYEE_ID. Activation generates `ENQUEUE_EZEMPLOYEE` and `DEQUEUE_EZEMPLOYEE` with these parameters ([SAP Help, Function Modules for Lock Requests](https://help.sap.com/doc/saphelp_nw73/7.3.16/en-US/cf/21eebf446011d189700000e8322d00/content.htm)):

| Parameter | Meaning |
|---|---|
| `MODE_ZEMPLOYEES` | Lock mode: `E` write lock, `S` shared (read) lock, `X` extended write lock. DEQUEUE needs the same mode |
| `MANDT`, `EMPLOYEE_ID` | The key to lock. MANDT defaults to the current client |
| `_SCOPE` | Whether the lock is handed to the update task. By default an ENQUEUE lock is passed to the update program, which releases it |
| `_WAIT` | Fail at once on a conflict, or retry for a while |
| Exception `FOREIGN_LOCK` | Someone else holds the lock. Their user name is in `sy-msgv1` |

### The Full Pattern: Lock, Read, Change, Register, Commit

```abap
REPORT z_raise_salary.

CONSTANTS gc_employee_id TYPE zemployees-employee_id VALUE '0000000003'.

START-OF-SELECTION.
  " 1. Lock Charlie's row
  CALL FUNCTION 'ENQUEUE_EZEMPLOYEE'
    EXPORTING
      mode_zemployees = 'E'
      employee_id     = gc_employee_id
    EXCEPTIONS
      foreign_lock    = 1
      OTHERS          = 2.
  IF sy-subrc = 1.
    WRITE: / |Employee is locked by { sy-msgv1 }|.
    RETURN.
  ELSEIF sy-subrc <> 0.
    WRITE: / 'Lock could not be set'.
    RETURN.
  ENDIF.

  " 2. Read the current data (after locking, so nobody changes it meanwhile)
  SELECT SINGLE * FROM zemployees
    WHERE employee_id = @gc_employee_id
    INTO @DATA(ls_employee).
  IF sy-subrc <> 0.
    CALL FUNCTION 'DEQUEUE_EZEMPLOYEE'
      EXPORTING
        mode_zemployees = 'E'
        employee_id     = gc_employee_id.
    WRITE: / 'Employee not found'.
    RETURN.
  ENDIF.

  " 3. Change it and register the update
  ls_employee-salary = ls_employee-salary * 105 / 100.
  CALL FUNCTION 'Z_UPDATE_EMPLOYEE' IN UPDATE TASK
    EXPORTING
      is_employee = ls_employee.

  " 4. End the SAP LUW: the update runs, then releases the lock
  COMMIT WORK AND WAIT.
  WRITE: / |New salary: { ls_employee-salary } { ls_employee-currency }|.
```

### Output (illustrative; not executed)
```
New salary: 136500.00 USD
```

Run it twice at the same time (two sessions, one stopped in the debugger after the ENQUEUE) and the second one gets `FOREIGN_LOCK`. Transaction SM12 lists the locks currently held.

The practice exercise below resets Charlie to 130000, which is the value later lessons use.

## Common Mistakes

- **Writing without a lock.** Two users read the same row, both change it, the second save silently wins. Lock first, then read, then change.
- **UPDATE FROM a half-filled structure.** It overwrites every non-key column. Read the row first or use `UPDATE ... SET`.
- **Ignoring sy-subrc and sy-dbcnt.** An INSERT that hit an existing key or an UPDATE that matched nothing doesn't raise an error by itself.
- **COMMIT WORK inside a loop.** Each commit ends the SAP LUW. Collect the changes and commit once.
- **Calling COMMIT WORK inside BAdIs, user exits or update modules.** The calling application owns the LUW. Committing there can save half a transaction.
- **Forgetting AND WAIT** when the next statement depends on the saved data.

## Key Takeaways

- INSERT fails on existing keys (`sy-subrc = 4`, or a runtime error for FROM TABLE without ACCEPTING DUPLICATE KEYS). UPDATE needs existing rows. MODIFY does either.
- The database commits implicitly at many points. The SAP LUW is what keeps a business transaction all-or-nothing.
- `COMMIT WORK` ends the SAP LUW and runs the registered update modules. `AND WAIT` makes that synchronous. `ROLLBACK WORK` discards everything.
- Real writes follow the pattern ENQUEUE → read → change → `CALL FUNCTION ... IN UPDATE TASK` → `COMMIT WORK`.

## Practice

**1. Reset Charlie's salary to 130000.00 with one statement and print how many rows changed.**

<details><summary>Show answer</summary>

```abap
UPDATE zemployees SET salary = '130000.00' WHERE employee_id = '0000000003'.
WRITE: / |{ sy-dbcnt } row(s) updated|.
COMMIT WORK.
```

</details>

**2. Insert Grace (ID 7, Sales, 91000.00 USD, hired 1 March 2024) only if she doesn't exist yet, and say which case happened. Then delete her again.**

<details><summary>Show answer</summary>

```abap
INSERT zemployees FROM @( VALUE #( employee_id = '0000000007' name = 'Grace Kim'
                                   department = 'Sales' salary = '91000.00'
                                   currency = 'USD' hire_date = '20240301' ) ).
IF sy-subrc = 0.
  WRITE: / 'Grace inserted'.
ELSE.
  WRITE: / 'Grace already existed'.
ENDIF.

DELETE FROM zemployees WHERE employee_id = '0000000007'.
COMMIT WORK.
```

A single-row INSERT sets `sy-subrc = 4` for an existing key; it doesn't dump.

</details>

**3. In `z_raise_salary`, what goes wrong if you swap steps 1 and 2 (read first, lock afterwards)?**

<details><summary>Show answer</summary>

Between your read and your lock, another user can change and save the row. You then compute the raise from old data and overwrite their change. Always lock before reading the data you're going to change.

</details>

## Next Lesson

In **Lesson 17: Table Types, Structures, and Ranges**, we'll learn reusable type definitions, the RANGE concept behind flexible selections, and how to organize complex data structures.
