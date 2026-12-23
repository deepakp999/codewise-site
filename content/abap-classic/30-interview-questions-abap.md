---
title: "Top 20 ABAP Interview Questions (With Code Answers)"
description: "Prepare for SAP ABAP developer interviews: 20 core questions by difficulty with code answers, plus five on ECC timelines, ABAP SQL, CDS and RAP, clean core and certification."
order: 30
module: "real-world-skills"
module_title: "Real-World Skills & Interview Prep"
tags: ["abap", "interview questions", "career", "sap developer", "reference"]
prev_slug: "enhancements"
next_slug: null
---

# Top 20 ABAP Interview Questions

## What You'll Learn
- 20 core ABAP questions you can expect in SAP developer interviews
- Five questions on where SAP is heading: ECC timelines, ABAP SQL, CDS and RAP, clean core, certification
- Concise answers with code examples
- Which lesson covers each topic in depth

## Beginner Level

### 1. What is ABAP and what is it used for?

ABAP (Advanced Business Application Programming) is SAP's proprietary language for developing and customizing applications on the SAP platform. It's used to build custom reports, extend standard SAP functionality, create interfaces between SAP and external systems, and migrate data. ABAP runs on the SAP Application Server, between the user interface and the database.

*Covered in: Lesson 1*

### 2. What are the different data types in ABAP?

Elementary types: `i` and `int8` (integers), `p` (packed decimal for amounts), `decfloat16`/`decfloat34` (decimal floating point), `f` (binary float), `c` (fixed-length text), `string` (variable-length text), `n` (numeric text that keeps leading zeros), `d` (date YYYYMMDD), `t` (time HHMMSS), `x` and `xstring` (bytes). Use `p` with decimals for money, never `f`, which can't represent most decimal fractions exactly. In real code you type fields with dictionary data elements (`TYPE kunnr`) rather than built-in types.

*Covered in: Lesson 6*

### 3. What is an internal table? Name the three types.

An internal table is an in-memory data structure for holding multiple rows of structured data. Three types: **STANDARD** (sequential access, like a list), **SORTED** (binary search access by key), **HASHED** (constant-time access by key, like a dictionary). STANDARD is the default and most common.

*Covered in: Lesson 9*

### 4. What is the difference between APPEND and INSERT for internal tables?

`APPEND` adds a row at the end of an index table. `INSERT ... INTO TABLE` adds a row by key: at the end of a standard table, at the right position in a sorted table, and by hash in a hashed table. The common trap: `APPEND` on a **sorted** table works only if the new row keeps the sort order (otherwise a runtime error), and it can't be used on **hashed** tables at all. SAP's cheat sheet therefore recommends [`INSERT` for sorted tables](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/01_Internal_Tables.md), and `INSERT ... INTO TABLE` works for every table kind.

*Covered in: Lesson 10*

### 5. What is sy-subrc and why is it important?

`sy-subrc` is a system variable that indicates the return code of the last operation. `0` means success, non-zero means failure (usually `4`). You must check `sy-subrc` after: SELECT, READ TABLE, CALL FUNCTION, OPEN DATASET, and most other operations. Not checking `sy-subrc` is one of the most common bugs in ABAP.

*Covered in: Lesson 6*

## Intermediate Level

### 6. What is the difference between a field symbol and a work area?

A work area (`INTO ls_work`) creates a copy of the data — changes don't affect the original table. A field symbol (`ASSIGNING <ls_fs>`) points directly to the memory — changes immediately affect the table. Field symbols are faster (no copy overhead) and preferred for modifying data in loops.

```abap
DATA: lt_employees TYPE STANDARD TABLE OF zemployees WITH EMPTY KEY,
      ls_employee  TYPE zemployees.

* Work area: a copy, written back explicitly
LOOP AT lt_employees INTO ls_employee.
  ls_employee-salary = ls_employee-salary * 105 / 100.
  MODIFY lt_employees FROM ls_employee.   " Writes the current loop row back
ENDLOOP.

* Field symbol: points at the row itself, no copy
LOOP AT lt_employees ASSIGNING FIELD-SYMBOL(<ls_employee>).
  <ls_employee>-salary = <ls_employee>-salary * 105 / 100.
ENDLOOP.
```

*Covered in: Lesson 11*

### 7. What is FOR ALL ENTRIES and what is the critical rule?

FOR ALL ENTRIES reads database records matching entries in a driver internal table — like a batch WHERE IN clause. **Critical rule:** Always check that the driver table is NOT INITIAL before using FOR ALL ENTRIES. If the driver table is empty, SAP ignores the WHERE clause and returns ALL records from the database.

*Covered in: Lesson 15*

### 8. What is the difference between COMMIT WORK and BAPI_TRANSACTION_COMMIT?

`COMMIT WORK` ends the SAP LUW in ABAP code and triggers the registered updates; `COMMIT WORK AND WAIT` waits for them. BAPIs [don't commit themselves](https://help.sap.com/doc/saphelp_nw73/7.3.16/en-US/4d/5b102ba1483d8fe10000000a42189e/content.htm), so the caller decides with the function modules `BAPI_TRANSACTION_COMMIT` (parameter `wait = 'X'` for a synchronous update) or `BAPI_TRANSACTION_ROLLBACK`. Use them after BAPIs, especially from external programs, which can only commit by calling `BAPI_TRANSACTION_COMMIT` over RFC.

*Covered in: Lessons 16 and 24*

### 9. Explain the SAP transport system.

Code is written in DEV, tested in QAS, and deployed to PRD. Changes are packaged in **transport requests** — containers holding code, table definitions, and configuration. Transports move forward only (DEV → QAS → PRD, never backward). Transport requests are managed in SE09/SE10 and imported by the Basis team.

*Covered in: Lesson 2*

### 10. What is a BAPI? How does it differ from a regular function module?

A BAPI (Business Application Programming Interface) is an SAP-standard, RFC-enabled function module with a formal interface following SAP conventions. BAPIs have a RETURN parameter (BAPIRET2) for error messages, support transaction handling (BAPI_TRANSACTION_COMMIT), and are upgrade-stable. Regular function modules don't follow these conventions.

*Covered in: Lesson 24*

### 11. What is ALV? Name two approaches.

ALV (ABAP List Viewer) is SAP's standard framework for displaying tabular data with built-in sorting, filtering, totals, and Excel export. Two approaches: **REUSE_ALV_GRID_DISPLAY** (function module, older) and **CL_SALV_TABLE** (OOP class, modern and recommended).

*Covered in: Lessons 21 and 22*

### 12. What is a selection screen?

A selection screen is a user input form displayed before a report executes. It's built with `PARAMETERS` (single values) and `SELECT-OPTIONS` (ranges/multiple values). SELECT-OPTIONS generate RANGE tables used in SELECT WHERE ... IN clauses. Input validation happens in the `AT SELECTION-SCREEN` event.

*Covered in: Lesson 18*

## Advanced Level

### 13. What is the difference between user exits, customer exits, and BADIs?

All let you add logic to SAP processes. **User exits** are empty `FORM` routines in SAP includes such as `MV45AFZZ`; filling them is technically a modification. **Customer exits** are function modules called with `CALL CUSTOMER-FUNCTION`, managed with SMOD and activated in a CMOD project. **BAdIs** are interface-based: classic BAdIs in SE18/SE19, new BAdIs with `GET BADI`/`CALL BADI`, filters, fallback classes and single or multiple use. Mention clean core: SAP rates [implicit enhancements and modifications as Level D](https://news.sap.com/2025/08/extend-sap-s4hana-cloud-right-way-clean-clear/), and prefers released APIs and BAdIs.

*Covered in: Lesson 29*

### 14. What is an IDoc?

An IDoc (Intermediate Document) is a standard SAP data format for asynchronous document exchange between systems. Structure: Control Record (routing metadata) + Data Records (business data in segments) + Status Records (processing audit trail). IDocs are used for EDI, ALE master data distribution, and integration with non-SAP systems via middleware.

*Covered in: Lesson 26*

### 15. What is RFC? Name the three types.

RFC (Remote Function Call) calls remote-enabled function modules through destinations maintained in SM59. **sRFC** waits for the result. **aRFC** (`STARTING NEW TASK`) runs in parallel and returns results to a callback through `RECEIVE RESULTS`. For guaranteed exactly-once (and, with queues, in-order) calls the answer today is **bgRFC** (`IN BACKGROUND UNIT`): the keyword documentation calls it [the successor of tRFC and strongly recommends it](https://help.sap.com/doc/abapdocu_752_index_htm/7.52/en-US/abapcall_function_background_task.htm). Know tRFC (`IN BACKGROUND TASK`, SM58) and qRFC from old code. All of them need `COMMIT WORK` to send.

*Covered in: Lesson 25*

### 16. How do you debug an ABAP program?

Set session or user breakpoints in the editor (SE38 or ADT), use `/h` to debug a transaction, or `BREAK-POINT ID` with a checkpoint group for breakpoints that may stay in code. Step with F5 (into), F6 (over), F7 (return) and F8 (resume). Use watchpoints to stop where a value changes, and ADT's conditional and exception breakpoints. Read dumps in ST22. For performance, trace with SAT (the successor of SE30) and ST05 for SQL.

*Covered in: Lesson 28*

### 17. What is the ABAP Data Dictionary?

The Data Dictionary (SE11) is SAP's metadata layer defining all database tables, data elements, domains, structures, and table types. The hierarchy is: Domain (technical properties) → Data Element (semantic meaning) → Table Field (usage). Programs should reference dictionary types (`TYPE kunnr`) instead of raw types (`TYPE c LENGTH 10`).

*Covered in: Lesson 13*

### 18. What is BDC and when would you use it?

BDC (batch input) replays screens: record with SHDB, build a `BDCDATA` table, and run `CALL TRANSACTION ... WITH AUTHORITY-CHECK USING ...` or create a session for SM35. Use it only when no BAPI, IDoc or migration object exists. For migrations into S/4HANA, name the **Migration Cockpit** (*Migrate Your Data* app); LSMW is legacy there, and XD01-style recordings don't work because customers are Business Partners.

*Covered in: Lesson 27*

### 19. What are the differences between MODIFY, UPDATE, and INSERT?

`INSERT` adds a new record — fails if the primary key exists (`sy-subrc = 4`). `UPDATE` changes an existing record — fails if the key doesn't exist. `MODIFY` does both — inserts if the key doesn't exist, updates if it does (upsert). In production, prefer explicit INSERT/UPDATE over MODIFY for clarity.

*Covered in: Lesson 16*

### 20. How would you optimize a slow ABAP program?

1. Measure first: SAT for ABAP time, ST05 for SQL
2. Replace SELECT inside LOOP with FOR ALL ENTRIES or JOINs
3. Select only needed fields (no `SELECT *`)
4. Use field symbols instead of work areas in loops
5. Use SORTED or HASHED tables for frequent key lookups
6. Use buffer tables for repeatedly accessed master data
7. Minimize database roundtrips — batch operations
8. Check indexes on database tables used in WHERE clauses

*Covered across: Lessons 9, 11, 15, 28*

```abap
TYPES: BEGIN OF ty_order,
         vbeln TYPE vbeln,
         kunnr TYPE kunnr,
       END OF ty_order,
       BEGIN OF ty_name,
         kunnr TYPE kunnr,
         name1 TYPE name1_gp,
       END OF ty_name.

DATA: lt_orders TYPE STANDARD TABLE OF ty_order WITH EMPTY KEY,
      lt_names  TYPE HASHED TABLE OF ty_name WITH UNIQUE KEY kunnr.

" ... lt_orders filled from VBAK ...

" Slow: one database round trip per order
LOOP AT lt_orders INTO DATA(ls_order).
  SELECT SINGLE name1 FROM kna1 WHERE kunnr = @ls_order-kunnr INTO @DATA(lv_name).
ENDLOOP.

" Faster: one round trip for all customers, then key reads in memory
IF lt_orders IS NOT INITIAL.
  SELECT kunnr, name1 FROM kna1
    FOR ALL ENTRIES IN @lt_orders
    WHERE kunnr = @lt_orders-kunnr
    INTO TABLE @lt_names.
ENDIF.

LOOP AT lt_orders INTO ls_order.
  DATA(lv_customer) = VALUE name1_gp( lt_names[ kunnr = ls_order-kunnr ]-name1 OPTIONAL ).
ENDLOOP.
```

The `IS NOT INITIAL` check is the FOR ALL ENTRIES rule from question 7, and the hashed table makes each lookup in the second loop constant-time.

## Five More for Modern SAP Landscapes

Many interviews now include a question or two on where SAP is heading. Short, accurate answers are enough.

### 21. Why is classic ABAP still in demand, and for how long?

Because SAP Business Suite 7 (SAP ERP / ECC) systems are still running and being migrated. SAP's current plan: [mainstream maintenance until 31 December 2027, optional extended maintenance until 31 December 2030](https://news.sap.com/2026/10/beyond-2030-sap-business-suite-7-sap-netweaver-customers-third-party-databases-java/), and for the largest customers an SAP ERP, private edition transition option from 2031 to 2033, which requires moving to SAP HANA by the end of 2030. S/4HANA on premise and private cloud also run classic ABAP. Migration projects need people who can read the old code and know what changed.

*Covered in: Lesson 1*

### 22. Open SQL or ABAP SQL?

The same thing. With release 7.53 SAP [renamed Open SQL to ABAP SQL](https://help.sap.com/doc/abapdocu_753_index_htm/7.53/en-US/abennews-753-abap_sql.htm), because parts of the language now work only on particular databases, mainly SAP HANA. Mention the modern syntax: comma-separated field lists, `@` for host variables, and `INTO` at the end.

*Covered in: Lesson 15*

### 23. What are CDS views and RAP?

**CDS** (Core Data Services) views define data models in the database layer, with joins, associations, calculations and annotations; S/4HANA's own data model is built on them. **RAP** (ABAP RESTful Application Programming Model) builds transactional business objects and OData services on top of CDS, with behavior definitions in place of hand-written update logic. You don't need to have built one to answer well, but you should know that new S/4HANA development, especially for Fiori apps, uses CDS and RAP rather than reports and dynpros.

*Covered in: the [ABAP Modern course](/abap-modern)*

### 24. What does "clean core" mean for a developer?

Keep SAP's code unchanged and extend it through stable interfaces, so upgrades stay cheap. SAP grades extensions from [Level A (released APIs only) to Level D (modifications, implicit enhancements, writes to SAP tables)](https://news.sap.com/2025/08/extend-sap-s4hana-cloud-right-way-clean-clear/). In practice: prefer released APIs and BAdIs, keep exits thin, and check new code with ATC (ABAP Test Cockpit).

*Covered in: Lessons 24 and 29*

### 25. Which SAP certification fits an ABAP developer?

SAP's current developer certification is **C_ABAPD**, "SAP Certified - Backend Developer - ABAP Cloud (Beta Version)" on [SAP Learning](https://learning.sap.com/certifications/sap-certified-associate-back-end-developer-abap-cloud): a three-hour, system-based exam taken in your own Eclipse with ADT, pass mark 67 %, in English, booked through an SAP Learning Hub subscription that includes exam attempts. As the title says, it's about ABAP Cloud development, not SE38 reports, so this course is the foundation and the ABAP Modern course is the preparation.

## Interview Tips

- **Show you've worked with real SAP systems.** Mention specific transactions (SE38, SE11, SE37, VA01) and table names (KNA1, VBAK, MARA). It shows you've used them, not just read about them.
- **Always mention the safety check.** When discussing FOR ALL ENTRIES, immediately say "check that the driver table is not initial." When discussing BAPIs, immediately mention BAPI_TRANSACTION_COMMIT. These show awareness of common pitfalls.
- **Know the evolution.** When asked about enhancements, explain the progression from user exits → customer exits → BADIs → Enhancement Framework. This shows depth.
- **Reference debugging.** When asked about any "how would you fix" scenario, start with "I'd check ST22 for dumps, then set a breakpoint at..." This shows you have practical debugging experience.

## Practice

**1.** A candidate writes this to read the names of the customers in `lt_orders` (from question 20). What goes wrong when `lt_orders` is empty, and how do you fix it?

```abap
SELECT kunnr, name1 FROM kna1
  FOR ALL ENTRIES IN @lt_orders
  WHERE kunnr = @lt_orders-kunnr
  INTO TABLE @lt_names.
```

<details><summary>Show answer</summary>

With an empty driver table the `WHERE` condition is ignored and the statement reads **every** customer in KNA1. Guard it:

```abap
IF lt_orders IS NOT INITIAL.
  SELECT kunnr, name1 FROM kna1
    FOR ALL ENTRIES IN @lt_orders
    WHERE kunnr = @lt_orders-kunnr
    INTO TABLE @lt_names.
ENDIF.
```

Also mention that FOR ALL ENTRIES removes duplicate result rows, so select the key fields you need to tell rows apart.

</details>

**2.** This program ends with a runtime error. Explain why, and change one statement so it works for any row order.

```abap
DATA lt_sorted TYPE SORTED TABLE OF zemployees WITH UNIQUE KEY employee_id.

APPEND VALUE #( employee_id = '0000000003' name = 'Charlie Brown' ) TO lt_sorted.
APPEND VALUE #( employee_id = '0000000001' name = 'Alice Johnson' ) TO lt_sorted.
```

<details><summary>Show answer</summary>

`APPEND` on a sorted table only works if the new row keeps the sort order. Employee 1 sorts before employee 3, so the second `APPEND` breaks the order and the program stops with a runtime error. `INSERT ... INTO TABLE` puts each row at its sorted position:

```abap
INSERT VALUE #( employee_id = '0000000003' name = 'Charlie Brown' ) INTO TABLE lt_sorted.
INSERT VALUE #( employee_id = '0000000001' name = 'Alice Johnson' ) INTO TABLE lt_sorted.
```

With a unique key, inserting an existing key doesn't dump; it sets `sy-subrc` to 4.

</details>

## Course Complete

You've completed 30 lessons covering ABAP from orientation to production-level skills: the SAP landscape, the language, database access, reports and ALV, function modules, BAPIs, RFC, IDocs, data migration, debugging and enhancements.

**Next steps:**
- Practise on a classic system (Lesson 5 lists the options)
- Build one complete report: selection screen, ABAP SQL, ALV, and a BAPI or function module behind it
- Learn the cloud side in the sister course [ABAP Modern — RAP, CDS & ABAP Cloud](/abap-modern)
- Apply for ABAP roles, and be ready for both the classic and the modern questions above

Welcome to the SAP world. Go build something.
