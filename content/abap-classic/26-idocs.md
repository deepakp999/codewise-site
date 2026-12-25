---
title: "IDocs — Intermediate Documents for EDI"
description: "Build a custom IDoc end to end: segment and IDoc type, port and partner profile, an outbound program with MASTER_IDOC_DISTRIBUTE, an inbound function module, and monitoring."
order: 26
module: "integration"
module_title: "Integration & Communication"
tags: ["abap", "idoc", "edi", "integration", "ale", "intermediate"]
prev_slug: "rfc"
next_slug: "bdc-lsmw"
---

# IDocs — Intermediate Documents for EDI

## What You'll Learn
- What IDocs are and when to use them instead of RFC or an API
- The three parts of an IDoc: control, data and status records
- The configuration chain: segment, IDoc type, message type, port, partner profile
- An outbound program with `MASTER_IDOC_DISTRIBUTE`
- An inbound function module that posts the data and sets the status
- Monitoring and reprocessing

## What Is an IDoc?

An IDoc (Intermediate Document) is SAP's standard container for **asynchronous, document-based** data exchange. The sender writes a complete document (an order, an invoice, a material) into the IDoc tables and moves on; the receiver processes it when it can. Every step leaves a status record, so you can always see where a document is.

```
SAP system                    Middleware                      Partner
┌──────────────────┐          ┌──────────────────────┐        ┌──────────────┐
│ Sales order      │ ─ IDoc ─>│ SAP Integration Suite│ ─ EDI ─>│ Warehouse    │
│ saved            │          │ (or another broker)  │  XML   │ system       │
└──────────────────┘          └──────────────────────┘        └──────────────┘
```

**Use IDocs for:** EDI with trading partners, distributing master data between SAP systems (ALE, Application Link Enabling), and batch-style interfaces where the receiver may be offline.

**Use something else for:** a synchronous answer (RFC, Lesson 25) or a new integration with an S/4HANA system that offers a released OData or SOAP API (Lesson 24).

**About middleware.** SAP's cloud integration product is SAP Integration Suite. SAP's migration course for its on-premise predecessor, SAP Process Orchestration, states that the underlying SAP NetWeaver 7.5 is in [mainstream maintenance until the end of 2027, with extended maintenance to the end of 2030](https://learning.sap.com/courses/sap-process-orchestration-to-sap-integration-suite-migration/understanding-the-rationale-for-a-migration), and presents that as the reason to move to Integration Suite. IDocs themselves stay: the ABAP side you learn here is the same whichever middleware sits in between.

## IDoc Structure

```
┌──────────────────────────────────────┐
│ CONTROL RECORD (EDIDC)               │  sender, receiver, message type, IDoc type, number
├──────────────────────────────────────┤
│ DATA RECORDS (EDIDD / EDID4)         │  business data, one row per segment
│   segment name + 1,000 characters    │
├──────────────────────────────────────┤
│ STATUS RECORDS (EDIDS)               │  history: created, sent, posted, failed ...
└──────────────────────────────────────┘
```

- **Control record:** routing information and the IDoc number (`DOCNUM`).
- **Data records:** each row names its segment (`SEGNAM`) and carries the segment's fields packed into a character field (`SDATA`). Segments can be nested, like XML elements: an order header, items under it, schedule lines under each item.
- **Status records:** one per processing step, each with a two-digit status code and a message.

### Message type vs IDoc type

| Message type | Meaning | IDoc type (example) |
|---|---|---|
| ORDERS | Purchase order / sales order | ORDERS05 |
| DESADV | Shipping notification | DELVRY07 |
| INVOIC | Invoice | INVOIC02 |
| MATMAS | Material master | MATMAS05 |

The **message type** says what the business document is; the **IDoc type** says which segments and fields it has. One message type can have several IDoc types over time (`ORDERS01` … `ORDERS05`).

## Building a Custom IDoc for the Employee Table

Standard message types cover SAP's own objects. For our `ZEMPLOYEES` table we build a small custom IDoc, which shows every moving part. SAP Community's [guide to custom ALE scenarios](https://blogs.sap.com/?p=42755) walks through the same chain: design the IDoc and message type, configure ALE, then write the outbound and inbound sides.

### 1. Development objects

| Transaction | Create | Our object |
|---|---|---|
| WE31 | Segment type with its fields | `Z1EMP`: EMPLOYEE_ID (CHAR 10), NAME (CHAR 50), DEPARTMENT (CHAR 30), SALARY (CHAR 15), CURRENCY (CHAR 5), HIRE_DATE (CHAR 8) |
| WE30 | Basic IDoc type containing the segment | `ZEMPMAS01`, segment `Z1EMP` mandatory, max. 1 |
| WE81 | Message type | `ZEMPMAS` |
| WE82 | Link message type to IDoc type | `ZEMPMAS` ↔ `ZEMPMAS01` |

Segment fields are character fields: everything travels as text, and the receiver converts it back. Release the segment and the IDoc type when they're final.

### 2. Configuration (usually with Basis)

| Transaction | Purpose |
|---|---|
| SALE / BD54 | Logical system names for sender and receiver |
| WE21 | Port: how IDocs leave the system (a transactional RFC port pointing at an SM59 destination, an XML port, …) |
| BD64 | Distribution model: "ZEMPMAS goes from system A to system B" |
| WE20 | Partner profile: outbound (message type, port, IDoc type) and inbound (message type, process code) for each partner |

### 3. Inbound registration

| Transaction | Purpose |
|---|---|
| WE57 | Assign the inbound function module to message type and IDoc type |
| BD51 | Register the function module's input method (mass processing or one IDoc per call) |
| WE42 | Inbound process code pointing at the function module, linked to the message type (SAP Help: [assigning a process code](https://help.sap.com/saphelp_snc700_ehp04/helpdata/en/4b/6b6d99cc735848e10000000a42189b/content.htm)) |

## Outbound: Sending an Employee

```abap
REPORT z_idoc_send_employee.

DATA: ls_control      TYPE edidc,
      ls_segment      TYPE z1emp,
      lt_data         TYPE STANDARD TABLE OF edidd,
      lt_comm_control TYPE STANDARD TABLE OF edidc.

PARAMETERS p_empid TYPE zemployees-employee_id OBLIGATORY.

START-OF-SELECTION.
  SELECT SINGLE * FROM zemployees
    WHERE employee_id = @p_empid
    INTO @DATA(ls_employee).
  IF sy-subrc <> 0.
    MESSAGE |Employee { p_empid } not found| TYPE 'I'.
    RETURN.
  ENDIF.

  " Control record: what we send. No receiver given, so ALE takes it from BD64.
  ls_control-mestyp = 'ZEMPMAS'.
  ls_control-idoctp = 'ZEMPMAS01'.

  " Segment: all fields as text
  ls_segment = VALUE #( employee_id = ls_employee-employee_id
                        name        = ls_employee-name
                        department  = ls_employee-department
                        salary      = |{ ls_employee-salary }|
                        currency    = ls_employee-currency
                        hire_date   = ls_employee-hire_date ).

  APPEND VALUE #( segnam = 'Z1EMP' sdata = ls_segment ) TO lt_data.

  CALL FUNCTION 'MASTER_IDOC_DISTRIBUTE'
    EXPORTING
      master_idoc_control            = ls_control
    TABLES
      communication_idoc_control     = lt_comm_control
      master_idoc_data               = lt_data
    EXCEPTIONS
      error_in_idoc_control          = 1
      error_writing_idoc_status      = 2
      error_in_idoc_data             = 3
      sending_logical_system_unknown = 4
      OTHERS                         = 5.

  IF sy-subrc <> 0.
    WRITE: / |MASTER_IDOC_DISTRIBUTE failed, return code { sy-subrc }|.
    RETURN.
  ENDIF.

  IF lt_comm_control IS INITIAL.
    WRITE: / 'No IDoc created: no receiver for ZEMPMAS in the distribution model'.
    RETURN.
  ENDIF.

  COMMIT WORK.

  LOOP AT lt_comm_control INTO DATA(ls_comm).
    WRITE: / |IDoc { ls_comm-docnum } for partner { ls_comm-rcvprn }|.
  ENDLOOP.
```

Three details come straight from SAP's documentation of the function module:

- `COMMUNICATION_IDOC_CONTROL` returns one control record per IDoc actually created. If no receiver is preset and the distribution model has none, [no exception is raised](https://help.sap.com/saphelp_470/helpdata/EN/78/21783e51ce11d189570000e829fbbd/content.htm); the table is simply empty, so check it.
- The four named exceptions cover a wrong control record, missing data records, status-writing problems and an unknown own logical system.
- You [must execute `COMMIT WORK`](https://help.sap.com/saphelp_470/helpdata/EN/78/21783151ce11d189570000e829fbbd/content.htm); the implicit database commit at the end of the program isn't enough. The commit can also come later, after several calls.

`CALL FUNCTION` allows no inline declarations for its table parameters, so `lt_comm_control` is declared at the top.

## Inbound: The Function Module That Posts the Data

On the receiving side ALE calls a function module with a **fixed interface**. SAP's [example for mass-processing inbound IDocs](https://help.sap.com/saphelp_erp2005/helpdata/EN/78/21760f51ce11d189570000e829fbbd/content.htm) shows the parameters: `INPUT_METHOD` and `MASS_PROCESSING` in, `WORKFLOW_RESULT`, `APPLICATION_VARIABLE`, `IN_UPDATE_TASK` and `CALL_TRANSACTION_DONE` out, and the tables `IDOC_CONTRL`, `IDOC_DATA`, `IDOC_STATUS`, `RETURN_VARIABLES` and `SERIALIZATION_INFO`. The easiest way to get the interface exactly right is to copy it from a standard inbound module such as `IDOC_INPUT_ORDERS` in SE37.

```abap
FUNCTION z_idoc_input_zempmas.
*"----------------------------------------------------------------------
*"*"Local Interface:
*"  IMPORTING
*"     VALUE(INPUT_METHOD) LIKE  BDWFAP_PAR-INPUTMETHD
*"     VALUE(MASS_PROCESSING) LIKE  BDWFAP_PAR-MASS_PROC
*"  EXPORTING
*"     VALUE(WORKFLOW_RESULT) LIKE  BDWF_PARAM-RESULT
*"     VALUE(APPLICATION_VARIABLE) LIKE  BDWF_PARAM-APPL_VAR
*"     VALUE(IN_UPDATE_TASK) LIKE  BDWFAP_PAR-UPDATETASK
*"     VALUE(CALL_TRANSACTION_DONE) LIKE  BDWFAP_PAR-CALLTRANS
*"  TABLES
*"      IDOC_CONTRL STRUCTURE  EDIDC
*"      IDOC_DATA STRUCTURE  EDIDD
*"      IDOC_STATUS STRUCTURE  BDIDOCSTAT
*"      RETURN_VARIABLES STRUCTURE  BDWFRETVAR
*"      SERIALIZATION_INFO STRUCTURE  BDI_SER
*"  EXCEPTIONS
*"      WRONG_FUNCTION_CALLED
*"----------------------------------------------------------------------

  DATA: ls_segment  TYPE z1emp,
        ls_employee TYPE zemployees.

  workflow_result = '0'.          " 0 = all IDocs processed

  LOOP AT idoc_contrl INTO DATA(ls_contrl).

    IF ls_contrl-mestyp <> 'ZEMPMAS'.
      RAISE wrong_function_called.
    ENDIF.

    " Unpack the segment of this IDoc
    CLEAR ls_employee.
    LOOP AT idoc_data INTO DATA(ls_data)
         WHERE docnum = ls_contrl-docnum
           AND segnam = 'Z1EMP'.
      ls_segment  = ls_data-sdata.
      ls_employee = VALUE #( employee_id = ls_segment-employee_id
                             name        = ls_segment-name
                             department  = ls_segment-department
                             salary      = ls_segment-salary
                             currency    = ls_segment-currency
                             hire_date   = ls_segment-hire_date ).
    ENDLOOP.

    IF ls_employee-employee_id IS INITIAL.
      " Status 51: application document not posted
      APPEND VALUE #( docnum = ls_contrl-docnum status = '51'
                      msgty  = 'E' msgid = '00' msgno = '398'
                      msgv1  = 'Segment Z1EMP missing' ) TO idoc_status.
      APPEND VALUE #( wf_param = 'Error_IDOCs' doc_number = ls_contrl-docnum ) TO return_variables.
      workflow_result = '99999'.
      CONTINUE.
    ENDIF.

    MODIFY zemployees FROM @ls_employee.   " No COMMIT: the ALE layer commits

    " Status 53: application document posted
    APPEND VALUE #( docnum = ls_contrl-docnum status = '53'
                    msgty  = 'S' msgid = '00' msgno = '398'
                    msgv1  = |Employee { ls_employee-employee_id } saved| ) TO idoc_status.
    APPEND VALUE #( wf_param = 'Processed_IDOCs' doc_number = ls_contrl-docnum ) TO return_variables.

  ENDLOOP.

ENDFUNCTION.
```

What the module has to do, whatever the business logic:

- **Loop over `IDOC_CONTRL`.** In mass processing one call receives several IDocs.
- **Read only this IDoc's segments** from `IDOC_DATA` (filter on `DOCNUM`) and move `SDATA` into the segment structure. That works because the segment is a flat character structure.
- **Write one status record per IDoc** into `IDOC_STATUS`: 53 when posted, 51 when not. Message class `00`, number 398 is SAP's generic "& & & &" message, handy until you create your own message class.
- **Don't commit.** The ALE layer commits after the call, together with the status records.

## Monitoring and Reprocessing

| Transaction | Use |
|---|---|
| WE02 / WE05 | Display IDocs: select by date, message type, status; open one to see segments and status history |
| BD87 | Reprocess IDocs, for example status 51 after you've fixed the cause |
| WE19 | Test tool: copy an IDoc, edit segments, and call the inbound function module directly, in the debugger if you like |
| WE20 | Partner profiles |
| WE30 / WE31 | IDoc types and segments |

### Status codes you'll see most

| Status | Direction | Meaning |
|---|---|---|
| 01 | Outbound | IDoc generated |
| 30 | Outbound | Ready for dispatch (ALE service) |
| 03 | Outbound | Data passed to port |
| 64 | Inbound | Ready to be passed to the application |
| 53 | Inbound | Application document posted |
| 51 | Inbound | Application document not posted (error) |

**Status 51 is where debugging starts.** Open the IDoc in WE02, read the status message, fix the data or the program, and reprocess in BD87. To step through your inbound module, use WE19 with *Inbound function module* and set a breakpoint first.

## Common Mistakes

- **No `COMMIT WORK` after `MASTER_IDOC_DISTRIBUTE`.** The IDoc isn't dispatched.
- **Ignoring an empty `COMMUNICATION_IDOC_CONTROL`.** No exception, no IDoc: the distribution model has no receiver.
- **Committing inside the inbound function module.** Status records and application data can get out of step. Let ALE commit.
- **Leaving IDocs in status 30.** Usually the partner profile is set to collect IDocs, or the port is wrong. Check WE20.
- **Using IDocs where a caller needs an immediate answer.** IDocs are asynchronous by design.

## Practice

You can do all three in one system: WE19 calls the inbound module without a second system.

**1.** Extend the inbound module so that a salary that isn't a valid number gives status 51 instead of a short dump.

<details><summary>Show answer</summary>

Converting the text `abc` to a packed number raises `cx_sy_conversion_no_number`. Catch it around the `VALUE` that builds `ls_employee`, write status 51 and skip the IDoc.

```abap
      TRY.
          ls_employee = VALUE #( employee_id = ls_segment-employee_id
                                 name        = ls_segment-name
                                 department  = ls_segment-department
                                 salary      = ls_segment-salary
                                 currency    = ls_segment-currency
                                 hire_date   = ls_segment-hire_date ).
        CATCH cx_sy_conversion_no_number.
          CLEAR ls_employee.   " Handled below as "not posted"
      ENDTRY.
```

The existing `IF ls_employee-employee_id IS INITIAL` branch then writes status 51. A clearer message would need its own branch with `msgv1 = 'Salary is not a number'`.

</details>

**2.** Send every employee of one department as separate IDocs in a single program run, with one `COMMIT WORK` at the end.

<details><summary>Show answer</summary>

Call `MASTER_IDOC_DISTRIBUTE` once per employee and commit once after the loop; SAP's documentation allows the commit after several calls.

```abap
PARAMETERS p_dept TYPE zemployees-department OBLIGATORY LOWER CASE.

START-OF-SELECTION.
  SELECT * FROM zemployees
    WHERE department = @p_dept
    INTO TABLE @DATA(lt_employees).

  LOOP AT lt_employees INTO DATA(ls_employee).
    CLEAR: lt_data, lt_comm_control.
    ls_segment = VALUE #( employee_id = ls_employee-employee_id
                          name        = ls_employee-name
                          department  = ls_employee-department
                          salary      = |{ ls_employee-salary }|
                          currency    = ls_employee-currency
                          hire_date   = ls_employee-hire_date ).
    APPEND VALUE #( segnam = 'Z1EMP' sdata = ls_segment ) TO lt_data.

    CALL FUNCTION 'MASTER_IDOC_DISTRIBUTE'
      EXPORTING
        master_idoc_control        = VALUE edidc( mestyp = 'ZEMPMAS' idoctp = 'ZEMPMAS01' )
      TABLES
        communication_idoc_control = lt_comm_control
        master_idoc_data           = lt_data
      EXCEPTIONS
        OTHERS                     = 1.
    IF sy-subrc = 0 AND lt_comm_control IS NOT INITIAL.
      WRITE: / ls_employee-employee_id, lt_comm_control[ 1 ]-docnum.
    ENDIF.
  ENDLOOP.

  COMMIT WORK.
```

The declarations of `ls_segment`, `lt_data` and `lt_comm_control` stay as in `z_idoc_send_employee`.

</details>

**3.** An IDoc for employee 3 is in status 51 because the department was wrong in the sending system. The sender has fixed it. What do you do, and in which transactions?

<details><summary>Show answer</summary>

Reprocessing the old IDoc in BD87 would post the same wrong department again, because the data is in the IDoc. Two clean options:

- Have the sender **send a new IDoc** (run `z_idoc_send_employee` for employee 3 in the sending system), then mark the old one as no longer relevant so it doesn't show up as an open error.
- If your process allows edits, **correct the segment** in the receiving system (WE02, change the data record; SAP keeps the original as a copy with its own status), then reprocess it in BD87.

Either way, check WE02 afterwards for status 53.

</details>

## Key Takeaways

- An IDoc is a control record, data records (segments) and status records.
- Message type = which business document; IDoc type = which segments.
- Outbound: fill the control record and segments, call `MASTER_IDOC_DISTRIBUTE`, check the returned control records, then `COMMIT WORK`.
- Inbound: a function module with the standard interface loops over the IDocs, posts the data and writes status 53 or 51; it doesn't commit.
- Monitor in WE02/WE05, test in WE19, reprocess in BD87.

## Next Lesson

IDocs move data between running systems. Loading years of legacy data into a new system is a different job. In **Lesson 27: BDC and LSMW — Data Migration Techniques**, you'll see the classic screen-based approach and what S/4HANA uses instead.
