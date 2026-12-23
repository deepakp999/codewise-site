---
title: "BDC and LSMW — Data Migration Techniques"
description: "Load data through SAP screens with BDC (SHDB recording, CALL TRANSACTION, sessions in SM35), see where LSMW fits today, and meet the SAP S/4HANA Migration Cockpit."
order: 27
module: "integration"
module_title: "Integration & Communication"
tags: ["abap", "bdc", "lsmw", "migration cockpit", "data migration", "batch input", "intermediate"]
prev_slug: "idocs"
next_slug: "debugging"
---

# BDC and LSMW — Data Migration Techniques

## What You'll Learn
- Why data is loaded through transactions instead of straight into tables
- Recording a transaction with SHDB
- Writing a BDC program with `CALL TRANSACTION ... USING`
- Batch input sessions and SM35
- LSMW's status today, and the SAP S/4HANA Migration Cockpit
- How to choose between BAPI, BDC, IDoc and the Migration Cockpit

## The Data Migration Problem

When a company goes live on SAP, it has to bring its existing data along: customers, materials, open orders, balances. The data arrives as spreadsheets or flat files from legacy systems.

SAP transactions check that data: mandatory fields, valid values, authorizations, follow-on postings. An `INSERT` into the database table skips all of it and can leave the system inconsistent. So for SAP's own business objects, data goes in through a supported interface: a BAPI (Lesson 24), an IDoc (Lesson 26), a migration tool, or, where nothing else exists, the screens themselves.

**BDC** (Batch Data Communication, also called batch input) is the screen route. A program replays what a user would type: open the transaction, fill fields, press buttons, save. The transaction runs all its checks as if a person had done it.

## Step 1: Record the Transaction (SHDB)

Transaction SHDB (the transaction recorder) captures every screen, field and function code while you work through a transaction once by hand:

1. In SHDB choose *New Recording*, give it a name (`ZEMP_LOAD`) and the transaction code.
2. Work through the transaction with realistic test data and save.
3. SHDB shows the recording: one line per screen (program and screen number) and one line per field.

**Which transaction?** Classic tutorials record XD01 (create customer). That's an SAP ERP example only: in S/4HANA, XD01 and the other customer and supplier transactions are [not available](https://blogs.sap.com/2018/01/18/business-partner-approach-in-sap-s4hana/), because customers and suppliers are maintained as Business Partners. So that this lesson works on any classic system, we record the maintenance of our own table instead.

To prepare, generate a maintenance dialog for `ZEMPLOYEES` in SE11 (*Utilities → Table Maintenance Generator*): authorization group `&NC&`, function group `ZEMP_MAINT`, one-step maintenance, overview screen 0001. Then record **SM30** for `ZEMPLOYEES`: *Maintain*, *New Entries*, type one employee, *Save*, *Back* twice.

A recording of that run typically looks like this. **Your recording is the source of truth**: copy program names, screen numbers, field names and function codes from it, not from here.

```
Program          Screen  Start  Field                          Value
SAPMSVMA         0100    X
                                BDC_OKCODE                     =UPD
                                VIEWNAME                       ZEMPLOYEES
SAPLZEMP_MAINT   0001    X
                                BDC_OKCODE                     =NEWL
SAPLZEMP_MAINT   0001    X
                                BDC_OKCODE                     =SAVE
                                ZEMPLOYEES-EMPLOYEE_ID(01)     0000000008
                                ZEMPLOYEES-NAME(01)            Henry Park
                                ZEMPLOYEES-DEPARTMENT(01)      Sales
                                ZEMPLOYEES-SALARY(01)          78,000.00
                                ZEMPLOYEES-CURRENCY(01)        USD
                                ZEMPLOYEES-HIRE_DATE(01)       01.03.2023
SAPLZEMP_MAINT   0001    X
                                BDC_OKCODE                     =BACK
SAPMSVMA         0100    X
                                BDC_OKCODE                     /EBACK
```

`(01)` is the first row of the table control on the screen. `BDC_OKCODE` holds the function code of the button pressed on that screen.

## Step 2: The BDC Program

SHDB can generate a program from a recording (*Program* button), which gives you a working skeleton with helper subroutines. The version below builds the same `BDCDATA` table with `VALUE`, which is shorter, and loads two new employees, Henry (ID 8) and Ivy (ID 9). IDs 6 and 7 are left free because Lesson 16 uses them for temporary rows.

```abap
REPORT z_bdc_employee_load.

TYPES: BEGIN OF ty_upload,
         employee_id TYPE zemployees-employee_id,
         name        TYPE zemployees-name,
         department  TYPE zemployees-department,
         salary      TYPE zemployees-salary,
         currency    TYPE zemployees-currency,
         hire_date   TYPE zemployees-hire_date,
       END OF ty_upload.

DATA: lt_upload     TYPE STANDARD TABLE OF ty_upload WITH EMPTY KEY,
      lt_bdcdata    TYPE STANDARD TABLE OF bdcdata WITH EMPTY KEY,
      lt_messages   TYPE STANDARD TABLE OF bdcmsgcoll WITH EMPTY KEY,
      lv_date_ext   TYPE c LENGTH 10,
      lv_salary_ext TYPE c LENGTH 20.

PARAMETERS p_mode TYPE ctu_params-dismode DEFAULT 'A'.   " A = show every screen

START-OF-SELECTION.
  " In a real load these rows come from a file
  lt_upload = VALUE #(
    ( employee_id = '0000000008' name = 'Henry Park' department = 'Sales'       salary = 78000  currency = 'USD' hire_date = '20230301' )
    ( employee_id = '0000000009' name = 'Ivy Chen'   department = 'Engineering' salary = 125000 currency = 'USD' hire_date = '20240115' ) ).

  LOOP AT lt_upload INTO DATA(ls_upload).

    " Screen fields expect the user's external format, e.g. 01.03.2023 and 78,000.00
    WRITE ls_upload-hire_date TO lv_date_ext.
    WRITE ls_upload-salary    TO lv_salary_ext CURRENCY ls_upload-currency LEFT-JUSTIFIED.

    lt_bdcdata = VALUE #(
      ( program = 'SAPMSVMA' dynpro = '0100' dynbegin = 'X' )
      ( fnam = 'VIEWNAME'   fval = 'ZEMPLOYEES' )
      ( fnam = 'BDC_OKCODE' fval = '=UPD' )
      ( program = 'SAPLZEMP_MAINT' dynpro = '0001' dynbegin = 'X' )
      ( fnam = 'BDC_OKCODE' fval = '=NEWL' )
      ( program = 'SAPLZEMP_MAINT' dynpro = '0001' dynbegin = 'X' )
      ( fnam = 'ZEMPLOYEES-EMPLOYEE_ID(01)' fval = ls_upload-employee_id )
      ( fnam = 'ZEMPLOYEES-NAME(01)'        fval = ls_upload-name )
      ( fnam = 'ZEMPLOYEES-DEPARTMENT(01)'  fval = ls_upload-department )
      ( fnam = 'ZEMPLOYEES-SALARY(01)'      fval = lv_salary_ext )
      ( fnam = 'ZEMPLOYEES-CURRENCY(01)'    fval = ls_upload-currency )
      ( fnam = 'ZEMPLOYEES-HIRE_DATE(01)'   fval = lv_date_ext )
      ( fnam = 'BDC_OKCODE' fval = '=SAVE' )
      ( program = 'SAPLZEMP_MAINT' dynpro = '0001' dynbegin = 'X' )
      ( fnam = 'BDC_OKCODE' fval = '=BACK' )
      ( program = 'SAPMSVMA' dynpro = '0100' dynbegin = 'X' )
      ( fnam = 'BDC_OKCODE' fval = '/EBACK' ) ).

    CLEAR lt_messages.
    CALL TRANSACTION 'SM30' WITH AUTHORITY-CHECK
      USING lt_bdcdata
      MODE p_mode
      UPDATE 'S'
      MESSAGES INTO lt_messages.

    IF sy-subrc = 0.
      WRITE: / ls_upload-employee_id, 'loaded'.
    ELSE.
      WRITE: / ls_upload-employee_id, 'failed, return code', sy-subrc.
      LOOP AT lt_messages INTO DATA(ls_message) WHERE msgtyp = 'E' OR msgtyp = 'A'.
        MESSAGE ID ls_message-msgid TYPE 'S' NUMBER ls_message-msgnr
          WITH ls_message-msgv1 ls_message-msgv2 ls_message-msgv3 ls_message-msgv4
          INTO DATA(lv_text).
        WRITE: /5 lv_text.
      ENDLOOP.
    ENDIF.

  ENDLOOP.
```

The parts of `CALL TRANSACTION ... USING`, as the [keyword documentation](https://help.sap.com/http.svc/rc/abapdocu_752_index_htm/7.52/en-US/abapcall_transaction_using.htm) defines them:

| Addition | Values |
|---|---|
| `WITH AUTHORITY-CHECK` | Checks that the user may start the transaction. SAP's [release news](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/33_ABAP_Release_News.md) calls `CALL TRANSACTION` obsolete if neither `WITH` nor `WITHOUT` is given; choose `WITH` unless you have a documented reason. |
| `MODE` | `A` show all screens, `E` show only screens with errors, `N` no screens, `P` no screens but stop at breakpoints |
| `UPDATE` | `A` asynchronous, `S` synchronous (like `COMMIT WORK AND WAIT`), `L` local |
| `MESSAGES INTO` | Collects every message in a table of type `BDCMSGCOLL` |

`sy-subrc` is 0 when the transaction finished without error, and the messages tell you why when it didn't. Run with mode `A` while you build, `E` while you test, and `N` for the real load.

```
Output (illustrative; not executed)
0000000008 loaded
0000000009 loaded
```

Why `WRITE ... TO`? A screen field takes what a user would type, so dates and amounts must be in the user's format. `WRITE TO` produces exactly that format for the user running the program, whether that's `01.03.2023` or `03/01/2023`, and the `CURRENCY` addition uses the right number of decimals for the currency.

## Batch Input Sessions (SM35)

`CALL TRANSACTION` processes each record immediately. The alternative is a **session**: the program only collects the screens, and the session is processed later in SM35, in the foreground or in the background, with a log per transaction and the option to correct and rerun failed ones. Large migrations traditionally use sessions because nobody has to watch them. The three function modules are `BDC_OPEN_GROUP`, `BDC_INSERT` (once per transaction) and `BDC_CLOSE_GROUP`; Practice exercise 3 uses them.

## LSMW

LSMW (Legacy System Migration Workbench, transaction LSMW) is a guided tool for functional consultants: define the source file structure, map fields to an SAP structure, add conversion rules, then let it generate and run batch input, IDocs or BAPI calls. It needs no ABAP for simple cases.

In S/4HANA, LSMW is legacy. It's an SAP GUI tool, SAP Note 2287723 covers its restrictions in S/4HANA, and [SAP Community posts](https://blogs.sap.com/2020/01/18/ltmc-s-4-hana-replacing-lsmw/) summarise that note as "not recommended". You'll still find LSMW projects in SAP ERP systems, and in S/4HANA where people use it at their own risk for objects that weren't simplified.

## The SAP S/4HANA Migration Cockpit

For S/4HANA, SAP's standard migration tool is the **Migration Cockpit**, used through the Fiori app *Migrate Your Data*. According to an SAP Community walkthrough, the app [is available from SAP S/4HANA 2020 and S/4HANA Cloud 2008](https://blogs.sap.com/2021/03/09/data-uploading-in-sap-s-4hana-from-2020-by-using-migration-cockpitreplace-lsmw-bdc-and-ltmc/), the older transaction LTMC is gone from S/4HANA 2021, and migration programs are generated for each predefined migration object, so no migration code has to be written for them. Data comes in through:

- **files or staging tables:** fill SAP's templates, or load the generated staging tables with your own tools
- **direct transfer:** read straight from an SAP source system

Predefined objects cover the usual master and transaction data, including customers and suppliers as Business Partners. For objects SAP doesn't provide, you can model your own with the migration object modeler (LTMOM).

## Which Technique When?

| Technique | Use it when | Code needed | Survives upgrades |
|---|---|---|---|
| Migration Cockpit | You're migrating into S/4HANA and a migration object exists | No (except custom objects) | Yes |
| BAPI | A BAPI exists for the object | Yes | Yes |
| IDoc | Data comes from another system, or an inbound IDoc already exists | Little | Yes |
| BDC | No BAPI, no IDoc, no migration object: only the screen | Yes | Fragile: screen changes break it |
| LSMW | SAP ERP, one-off loads by consultants | No | Legacy in S/4HANA |

**Prefer a BAPI over BDC.** It's faster, it doesn't depend on screen layouts, and it returns structured messages. Use BDC when the transaction has no other interface.

## Common Mistakes

- **Hardcoding the recorded values.** A recording contains your test data. Replace every value with the field from your input.
- **Passing internal formats to screen fields.** `20230301` isn't a date a user would type. Convert with `WRITE ... TO`.
- **Not planning for screen variations.** Some screens appear only for certain inputs. Test with the full range of real data, in mode `E`.
- **Using BDC where a BAPI exists.** Check transaction BAPI first.
- **Recording XD01 on S/4HANA.** It doesn't exist there. Use the Migration Cockpit or Business Partner APIs.

## Practice

**1.** Change `z_bdc_employee_load` so that it runs without screens and collects all failed employee IDs in a table, then prints how many failed.

<details><summary>Show answer</summary>

Set the default mode to `N` and collect the IDs:

```abap
PARAMETERS p_mode TYPE ctu_params-dismode DEFAULT 'N'.

DATA lt_failed TYPE STANDARD TABLE OF zemployees-employee_id WITH EMPTY KEY.
```

In the loop, after `CALL TRANSACTION`:

```abap
    IF sy-subrc <> 0.
      APPEND ls_upload-employee_id TO lt_failed.
    ENDIF.
```

After the loop:

```abap
  WRITE: / |{ lines( lt_failed ) } of { lines( lt_upload ) } employees failed|.
```

</details>

**2.** `ZEMPLOYEES` is our own table and its maintenance dialog adds no business checks. Is BDC the right tool for loading it? Write the alternative.

<details><summary>Show answer</summary>

No. BDC is for transactions whose checks you need. For your own table with no logic behind the screen, a direct `INSERT` is simpler, faster and doesn't break when the screen changes:

```abap
DATA lt_new TYPE STANDARD TABLE OF zemployees WITH EMPTY KEY.

lt_new = CORRESPONDING #( lt_upload ).
INSERT zemployees FROM TABLE @lt_new ACCEPTING DUPLICATE KEYS.
IF sy-subrc = 4.
  WRITE: / 'Some employees already existed and were skipped'.
ENDIF.
COMMIT WORK.
```

`ACCEPTING DUPLICATE KEYS` skips rows whose key exists instead of ending the program with a dump, and sets `sy-subrc` to 4 if that happened.

</details>

**3.** Instead of processing each employee immediately, put all transactions into a batch input session `ZEMP_LOAD` for later processing in SM35.

<details><summary>Show answer</summary>

Open the session once, insert one transaction per employee, close it. The session then appears in SM35.

```abap
  CALL FUNCTION 'BDC_OPEN_GROUP'
    EXPORTING
      client = sy-mandt
      group  = 'ZEMP_LOAD'
      user   = sy-uname
      keep   = 'X'.         " Keep the session after processing, for the log

  LOOP AT lt_upload INTO DATA(ls_upload).
    WRITE ls_upload-hire_date TO lv_date_ext.
    WRITE ls_upload-salary    TO lv_salary_ext CURRENCY ls_upload-currency LEFT-JUSTIFIED.
    " ... build lt_bdcdata exactly as before ...
    CALL FUNCTION 'BDC_INSERT'
      EXPORTING
        tcode     = 'SM30'
      TABLES
        dynprotab = lt_bdcdata.
  ENDLOOP.

  CALL FUNCTION 'BDC_CLOSE_GROUP'.
  WRITE: / |Session ZEMP_LOAD created with { lines( lt_upload ) } transactions|.
```

In SM35, select the session and choose *Process*; mode *Display errors only* is the session equivalent of `MODE 'E'`. Add `EXCEPTIONS ... OTHERS = 1` to each call in real code.

</details>

## Key Takeaways

- BDC replays a recorded transaction, so every check in the transaction runs.
- Record with SHDB, replace the recorded values with your data, and pass values in the user's external format.
- `CALL TRANSACTION ... WITH AUTHORITY-CHECK USING ... MODE ... UPDATE ... MESSAGES INTO` processes immediately; sessions (SM35) process later with logs.
- XD01-style recordings are SAP ERP only. In S/4HANA, customers and suppliers are Business Partners.
- LSMW is legacy in S/4HANA; the Migration Cockpit (*Migrate Your Data*) is SAP's standard migration tool there.
- Prefer BAPIs and migration objects; use BDC only where the screen is the only interface.

## Next Lesson

Module 5 is complete: function modules, BAPIs, RFC, IDocs and data migration. In **Module 6: Real-World Skills**, we start with **Lesson 28: Debugging ABAP Programs**, the skill you'll use every day.
