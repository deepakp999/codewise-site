---
title: "RFC — Remote Function Calls"
description: "Call function modules across systems: SM59 destinations, synchronous and asynchronous RFC, bgRFC as the successor of tRFC and qRFC, and how to keep RFC secure."
order: 25
module: "integration"
module_title: "Integration & Communication"
tags: ["abap", "rfc", "bgrfc", "sm59", "integration", "intermediate"]
prev_slug: "bapis"
next_slug: "idocs"
---

# RFC — Remote Function Calls

## What You'll Learn
- What RFC is and what a destination in SM59 contains
- Synchronous RFC, and asynchronous RFC with a callback
- bgRFC, the successor of tRFC and qRFC, and how to recognise the old style
- How RFC is secured: users, authorizations, UCON and trusted systems
- Testing a connection

## What Is RFC?

RFC (Remote Function Call) is SAP's protocol for calling a function module in another system, or in a new session of your own. It's how ABAP systems talk to each other, and how external programs call ABAP through SAP's [connectors](https://support.sap.com/en/product/connectors): the NetWeaver RFC SDK for C/C++, JCo for Java and NCo for .NET. Python tutorials usually show PyRFC, but SAP [archived PyRFC on 28 May 2026](https://github.com/SAP/PyRFC) and no longer maintains it (node-rfc for Node.js went the same day), so new Python or JavaScript integrations should use a supported connector or an HTTP API instead (Lesson 23).

```
Your system (calling side)                 HR system (called side)
┌─────────────────────────────┐            ┌──────────────────────────┐
│ CALL FUNCTION               │  request   │ Z_CALCULATE_BONUS        │
│   'Z_CALCULATE_BONUS'       │ ─────────> │ runs here, as the user   │
│   DESTINATION 'Z_HR_REMOTE' │ <───────── │ in the destination       │
└─────────────────────────────┘  result    └──────────────────────────┘
```

Only function modules marked *Remote-Enabled* in SE37 can be called this way. This lesson reuses `Z_CALCULATE_BONUS` from Lesson 23, which you made remote-enabled in its Practice section.

**No second system?** Every example also works with the predefined destination `NONE`, which sends the call through the RFC interface into a new session of your own system. Replace `'Z_HR_REMOTE'` with `'NONE'` to try it.

## RFC Destinations (SM59)

A destination is a named connection: where the other system is, and how to log on there. Destinations are maintained in SM59, usually by the Basis team. SAP's documentation describes [one connection type per kind of target](https://help.sap.com/SAPhelp_nw73/helpdata/en/48/99b996ee2b73e7e10000000a42189b/content.htm); the ones you'll meet:

| Type | Connects to |
|---|---|
| 3 | Another ABAP system (host name and system number) |
| T | An external program registered with the RFC library, over TCP/IP |
| G | An external HTTP server |
| H | An SAP system over HTTP |
| L | A logical destination that points at another destination and adds logon data |

S/4HANA from release 1909 can also make [WebSocket RFC calls](https://developers.sap.com/tutorials/abap-websocket-rfc-bc/), which run over HTTPS port 443 and pass corporate firewalls more easily than the classic protocol.

### A type 3 destination, field by field

If you have SM59 access in a sandbox, create `Z_HR_REMOTE` and look at each tab:

- **Technical Settings:** target host and instance (system) number, or load balancing with a logon group
- **Logon & Security:** client, language, and the logon method. The safest choice for system-to-system calls is a **technical user** that may run only the function modules it needs. Alternatively, the current user logs on through a trusted relationship (see Security below).
- **Connection Test** and **Remote Logon** buttons to check the result

Destination names belong in configuration, not scattered through code: the same program runs in development, quality and production, and each system has its own partners. Keep a development system's destinations pointing at other development or test systems only, never at production.

## Synchronous RFC (sRFC)

The caller waits for the result:

```abap
REPORT z_rfc_sync.

DATA: lv_salary      TYPE zemployees-salary VALUE 120000,
      lv_bonus       TYPE zemployees-salary,
      lv_rfc_message TYPE c LENGTH 255.

CALL FUNCTION 'Z_CALCULATE_BONUS'
  DESTINATION 'Z_HR_REMOTE'
  EXPORTING
    iv_salary             = lv_salary
    iv_rating             = 'A'
    iv_years              = 5
  IMPORTING
    ev_bonus              = lv_bonus
  EXCEPTIONS
    communication_failure = 1 MESSAGE lv_rfc_message
    system_failure        = 2 MESSAGE lv_rfc_message
    invalid_rating        = 3
    salary_not_positive   = 4
    OTHERS                = 5.

CASE sy-subrc.
  WHEN 0.
    WRITE: / |Bonus from the HR system: { lv_bonus }|.
  WHEN 1.
    WRITE: / |Connection problem: { lv_rfc_message }|.
  WHEN 2.
    WRITE: / |Error in the remote system: { lv_rfc_message }|.
  WHEN OTHERS.
    WRITE: / |Business error, return code { sy-subrc }|.
ENDCASE.
```

`communication_failure` covers the network and the logon; `system_failure` means the remote program failed, for example with a short dump. The `MESSAGE` addition copies the first line of the error text into a [flat character-like field](https://eduardocopat.github.io/abap-docs/7.54/abapcall_function_destination_para) (keyword documentation, 7.54 mirror). Without these two exceptions in the list, any network hiccup ends your program with a dump.

## Asynchronous RFC (aRFC) with a Callback

With `STARTING NEW TASK` the call starts in a separate session and your program carries on. Results come back to a callback method. SAP's keyword documentation sets the rules for that method: it [must be public and have exactly one non-optional input parameter, `p_task`, of type `clike`](https://help.sap.com/doc/abapdocu_751_index_htm/7.51/en-US/abapcall_function_starting.htm), and inside it you collect the results with `RECEIVE RESULTS`.

```abap
REPORT z_rfc_async.

CLASS lcl_receiver DEFINITION.
  PUBLIC SECTION.
    CLASS-DATA: gv_done  TYPE abap_bool,
                gv_bonus TYPE zemployees-salary.
    CLASS-METHODS on_bonus_done IMPORTING p_task TYPE clike.
ENDCLASS.

CLASS lcl_receiver IMPLEMENTATION.
  METHOD on_bonus_done.
    RECEIVE RESULTS FROM FUNCTION 'Z_CALCULATE_BONUS'
      IMPORTING
        ev_bonus              = gv_bonus
      EXCEPTIONS
        communication_failure = 1
        system_failure        = 2
        OTHERS                = 3.
    gv_done = abap_true.
  ENDMETHOD.
ENDCLASS.

START-OF-SELECTION.
  DATA lv_salary TYPE zemployees-salary VALUE 130000.

  CALL FUNCTION 'Z_CALCULATE_BONUS'
    STARTING NEW TASK 'BONUS_0000000003'
    DESTINATION 'Z_HR_REMOTE'
    CALLING lcl_receiver=>on_bonus_done ON END OF TASK
    EXPORTING
      iv_salary             = lv_salary
      iv_rating             = 'A'
    EXCEPTIONS
      communication_failure = 1
      system_failure        = 2
      OTHERS                = 3.

  IF sy-subrc <> 0.
    WRITE: / |Could not start the task, return code { sy-subrc }|.
    RETURN.
  ENDIF.

  " Other work could happen here while the HR system calculates

  WAIT FOR ASYNCHRONOUS TASKS UNTIL lcl_receiver=>gv_done = abap_true UP TO 10 SECONDS.
  IF sy-subrc = 8.
    WRITE: / 'No answer within 10 seconds'.
  ELSE.
    WRITE: / |Bonus for Charlie: { lcl_receiver=>gv_bonus }|.
  ENDIF.
```

```
Output (illustrative; not executed)
Bonus for Charlie: 26000.00
```

Charlie earns 130,000; rating A without years is 20 %. The task name identifies the call in the callback (`p_task`), so give each parallel call its own name (at most 32 characters). Two rules from the same keyword-documentation page: the callback must not produce list output (a `WRITE` there is not executed, which is why the result goes into `gv_bonus` and is written after the `WAIT`), and it must not trigger a database commit. [`WAIT FOR ASYNCHRONOUS TASKS`](https://eduardocopat.github.io/abap-docs/7.54/abapwait_until) suspends the program until the condition is true and the callbacks have run; with `UP TO`, `sy-subrc` is 8 if time runs out.

aRFC with `DESTINATION IN GROUP DEFAULT` spreads calls across the application servers of your own system, which is the classic way to process a large data set in parallel. That variant has one more predefined exception, `resource_failure`, raised when no server has enough free resources; list it in that case.

## bgRFC: Guaranteed, Exactly Once

Some calls must happen even if the partner is down right now, exactly once, and sometimes in a fixed order: posting a document in another system, replicating master data. For years that was **tRFC** (`CALL FUNCTION ... IN BACKGROUND TASK`) and **qRFC** (tRFC plus queues). Both are now legacy. The keyword documentation files tRFC under obsolete language elements and states that bgRFC is [the enhanced successor technology, strongly recommended instead of tRFC](https://help.sap.com/doc/abapdocu_752_index_htm/7.52/en-US/abapcall_function_background_task.htm); SAP's support pages call bgRFC [a replacement for the classic tRFC and qRFC](https://support.sap.com/en/alm/solution-manager/expert-portal/monitoring-of-integration-scenarios/bgrfc-channel.html), available since SAP NetWeaver 7.0.

With bgRFC you create a **unit** object for a destination and then call function modules [`IN BACKGROUND UNIT`](https://help.sap.com/doc/abapdocu_751_index_htm/7.51/en-US/abapcall_function_background_unit.htm). All calls in one unit run together, once. `COMMIT WORK` hands the unit over.

First, a remote-enabled function module to call. `Z_SYNC_EMPLOYEE` writes one employee into the receiving system's `ZEMPLOYEES`; it has only importing parameters, because a background call can't return anything.

```abap
FUNCTION z_sync_employee.
*"----------------------------------------------------------------------
*"*"Local Interface:
*"  IMPORTING
*"     VALUE(IS_EMPLOYEE) TYPE  ZEMPLOYEES
*"----------------------------------------------------------------------

  " No COMMIT WORK here: the bgRFC framework commits the whole unit
  MODIFY zemployees FROM @is_employee.

ENDFUNCTION.
```

The sending side, following the structure of SAP's [bgRFC outbound example](https://help.sap.com/doc/saphelp_nw73/7.3.16/en-US/48/9620d6a0230e27e10000000a421937/content.htm):

```abap
REPORT z_bgrfc_send.

DATA: lo_destination TYPE REF TO if_bgrfc_destination_outbound,
      lo_unit        TYPE REF TO if_trfc_unit_outbound.

DATA(ls_employee) = VALUE zemployees( employee_id = '0000000002' name = 'Bob Smith'
                                      department  = 'Marketing'  salary = 95000 currency = 'USD'
                                      hire_date   = '20190601' ).

TRY.
    lo_destination = cl_bgrfc_destination_outbound=>create( 'Z_HR_BGRFC' ).
  CATCH cx_bgrfc_invalid_destination.
    WRITE: / 'bgRFC destination Z_HR_BGRFC is not configured'.
    RETURN.
ENDTRY.

lo_unit = lo_destination->create_trfc_unit( ).

CALL FUNCTION 'Z_SYNC_EMPLOYEE'
  IN BACKGROUND UNIT lo_unit
  EXPORTING
    is_employee = ls_employee.

COMMIT WORK.   " Without it the unit is discarded at the end of the program
WRITE: / 'Unit handed to the bgRFC scheduler'.
```

If the order of units matters (for example, every change to employee 2 must arrive in sequence), use a **qRFC unit** with a queue name instead. Units in the same queue run one after another:

```abap
DATA lo_qunit TYPE REF TO if_qrfc_unit_outbound.

lo_qunit = lo_destination->create_qrfc_unit( ).
TRY.
    lo_qunit->add_queue_name_outbound( 'ZEMP_0000000002' ).
  CATCH cx_qrfc_duplicate_queue_name.
    " Queue already added to this unit: nothing to do
ENDTRY.

CALL FUNCTION 'Z_SYNC_EMPLOYEE'
  IN BACKGROUND UNIT lo_qunit
  EXPORTING
    is_employee = ls_employee.

COMMIT WORK.
```

**Setup and monitoring.** bgRFC needs a one-time configuration in transaction `SBGRFCCONF` (supervisor destination, inbound and scheduler destinations) and is monitored in `SBGRFCMON`, as SAP's [bgRFC monitoring page](https://support.sap.com/en/alm/solution-manager/expert-portal/monitoring-of-integration-scenarios/bgrfc-channel.html) describes. That's Basis work; agree on destination names with them.

**Reading old code.** You'll still find the tRFC form everywhere:

```abap
" Legacy tRFC: recognise it, don't write new code like this
CALL FUNCTION 'Z_SYNC_EMPLOYEE'
  IN BACKGROUND TASK
  DESTINATION 'Z_HR_REMOTE'
  EXPORTING
    is_employee = ls_employee.
COMMIT WORK.
```

Failed tRFC calls wait in transaction `SM58`; qRFC queues are monitored in `SMQ1` (outbound) and `SMQ2` (inbound). SAP documents that [classic tRFC/qRFC and bgRFC can run in parallel](https://support.sap.com/en/alm/solution-manager/expert-portal/monitoring-of-integration-scenarios/bgrfc-channel.html), so a system can move interface by interface.

## RFC Security

An RFC-enabled function module is an entry point into your system for anyone who can reach it with a valid logon. SAP's security guide lists the [two basic RFC authorizations](https://help.sap.com/doc/saphelp_nw73/7.3.16/en-US/48/8de31b81cd0e27e10000000a421937/content.htm) and the rules that follow from them:

- **`S_RFC`** controls which function groups a user may call remotely. Give technical users only the groups they need, never `*`.
- **Check authorizations inside your own RFC modules.** `S_RFC` only says "may call this group". Whether the caller may see salaries is your module's job, with `AUTHORITY-CHECK`.
- **`S_RFC_ADM`** controls who may maintain destinations. Read access to the destination table RFCDES also needs protecting, because it can be used to copy destinations between systems.
- **Trusted RFC** lets a user call a trusting system without a password. It's controlled by `S_RFCACL`, which isn't part of `SAP_ALL` and has to be assigned on purpose.
- **UCON** (Unified Connectivity, from NetWeaver 7.40) [blocks external access to every remote-enabled function module not assigned to a communication assembly](https://help.sap.com/doc/saphelp_nw74/7.4.16/en-US/c0/51e93edb9344bb92c986bd9666aecd/content.htm), so only the modules actually in use stay reachable.
- **SNC** (Secure Network Communications) encrypts RFC traffic; Basis switches it on per destination.

## Testing a Connection

```abap
REPORT z_rfc_ping.

DATA lv_rfc_message TYPE c LENGTH 255.

CALL FUNCTION 'RFC_PING'
  DESTINATION 'Z_HR_REMOTE'
  EXCEPTIONS
    communication_failure = 1 MESSAGE lv_rfc_message
    system_failure        = 2 MESSAGE lv_rfc_message
    OTHERS                = 3.

IF sy-subrc = 0.
  WRITE: / 'Z_HR_REMOTE is reachable'.
ELSE.
  WRITE: / |Connection failed: { lv_rfc_message }|.
ENDIF.
```

`RFC_PING` does nothing except answer, so it tests the connection and logon without side effects. SM59's *Connection Test* button does the same interactively.

## Common Mistakes

- **No `communication_failure` / `system_failure` in the list.** The first network problem becomes a short dump.
- **RFC calls inside a loop.** Each call crosses the network. Send a table in one call instead of one call per row.
- **Forgetting `COMMIT WORK` after a bgRFC or tRFC call.** The unit is never sent.
- **Writing new tRFC code.** Use bgRFC; tRFC is obsolete.
- **Wide-open technical users.** An RFC user with `SAP_ALL` turns every remote-enabled module into a risk.

## Practice

**1.** Calculate the bonuses of Alice (120,000) and Eve (92,000), both rating B, in two parallel aRFC calls to destination `NONE`, and wait until both have finished.

<details><summary>Show answer</summary>

Count finished tasks instead of using a flag, and give each task its own name. The callback reads which task finished from `p_task` and stores the result; the program writes the results after the `WAIT`.

```abap
REPORT z_rfc_parallel.

CLASS lcl_receiver DEFINITION.
  PUBLIC SECTION.
    TYPES: BEGIN OF ty_result,
             task  TYPE c LENGTH 32,
             bonus TYPE zemployees-salary,
           END OF ty_result.
    CLASS-DATA: gv_finished TYPE i,
                gt_results  TYPE STANDARD TABLE OF ty_result WITH EMPTY KEY.
    CLASS-METHODS on_done IMPORTING p_task TYPE clike.
ENDCLASS.

CLASS lcl_receiver IMPLEMENTATION.
  METHOD on_done.
    DATA lv_bonus TYPE zemployees-salary.
    RECEIVE RESULTS FROM FUNCTION 'Z_CALCULATE_BONUS'
      IMPORTING
        ev_bonus              = lv_bonus
      EXCEPTIONS
        communication_failure = 1
        system_failure        = 2
        OTHERS                = 3.
    " No WRITE here: list output in a callback is not executed
    APPEND VALUE #( task = p_task bonus = lv_bonus ) TO gt_results.
    gv_finished = gv_finished + 1.
  ENDMETHOD.
ENDCLASS.

START-OF-SELECTION.
  DATA: lv_alice TYPE zemployees-salary VALUE 120000,
        lv_eve   TYPE zemployees-salary VALUE 92000.

  CALL FUNCTION 'Z_CALCULATE_BONUS'
    STARTING NEW TASK 'ALICE'
    DESTINATION 'NONE'
    CALLING lcl_receiver=>on_done ON END OF TASK
    EXPORTING
      iv_salary = lv_alice
      iv_rating = 'B'.

  CALL FUNCTION 'Z_CALCULATE_BONUS'
    STARTING NEW TASK 'EVE'
    DESTINATION 'NONE'
    CALLING lcl_receiver=>on_done ON END OF TASK
    EXPORTING
      iv_salary = lv_eve
      iv_rating = 'B'.

  WAIT FOR ASYNCHRONOUS TASKS UNTIL lcl_receiver=>gv_finished = 2 UP TO 20 SECONDS.

  LOOP AT lcl_receiver=>gt_results INTO DATA(ls_result).
    WRITE: / ls_result-task, ls_result-bonus.
  ENDLOOP.
```

Expected bonuses at 12 %: Alice 14400.00, Eve 11040.00 (illustrative; not executed). The order of the two lines depends on which task finishes first. In real code, also list `communication_failure` and `system_failure` on each call.

</details>

**2.** Send Alice and Bob to the HR system in **one** bgRFC unit.

<details><summary>Show answer</summary>

Use the same unit object for both calls; they then run together, exactly once.

```abap
lo_unit = lo_destination->create_trfc_unit( ).

CALL FUNCTION 'Z_SYNC_EMPLOYEE'
  IN BACKGROUND UNIT lo_unit
  EXPORTING
    is_employee = VALUE zemployees( employee_id = '0000000001' name = 'Alice Johnson'
                                    department  = 'Engineering' salary = 120000 currency = 'USD'
                                    hire_date   = '20200115' ).

CALL FUNCTION 'Z_SYNC_EMPLOYEE'
  IN BACKGROUND UNIT lo_unit
  EXPORTING
    is_employee = VALUE zemployees( employee_id = '0000000002' name = 'Bob Smith'
                                    department  = 'Marketing'  salary = 95000 currency = 'USD'
                                    hire_date   = '20190601' ).

COMMIT WORK.
```

The `VALUE` expressions are allowed here because `EXPORTING` in `CALL FUNCTION` is a general expression position and the type is named explicitly.

</details>

**3.** Write a method `is_reachable` that takes a destination name and returns `abap_true` if `RFC_PING` succeeds.

<details><summary>Show answer</summary>

```abap
CLASS lcl_rfc DEFINITION.
  PUBLIC SECTION.
    CLASS-METHODS is_reachable
      IMPORTING iv_destination   TYPE rfcdest
      RETURNING VALUE(rv_ok)     TYPE abap_bool.
ENDCLASS.

CLASS lcl_rfc IMPLEMENTATION.
  METHOD is_reachable.
    CALL FUNCTION 'RFC_PING'
      DESTINATION iv_destination
      EXCEPTIONS
        communication_failure = 1
        system_failure        = 2
        OTHERS                = 3.
    rv_ok = xsdbool( sy-subrc = 0 ).
  ENDMETHOD.
ENDCLASS.
```

`IF lcl_rfc=>is_reachable( 'Z_HR_REMOTE' ) = abap_true.` then guards the real call.

</details>

## Key Takeaways

- RFC calls remote-enabled function modules through destinations maintained in SM59; `NONE` calls your own system.
- sRFC waits; aRFC (`STARTING NEW TASK`) runs in parallel and returns results through a callback and `RECEIVE RESULTS`.
- bgRFC (`IN BACKGROUND UNIT`) replaced tRFC and qRFC for guaranteed, exactly-once and ordered calls. Recognise `IN BACKGROUND TASK` in old code; don't write it.
- Always handle `communication_failure` and `system_failure`.
- Secure RFC with narrow `S_RFC` authorizations, checks inside your modules, UCON and trusted RFC used deliberately.

## Next Lesson

RFC calls function modules directly. For document-based exchange, especially with non-SAP partners, SAP uses **IDocs**. In **Lesson 26: IDocs — Intermediate Documents**, you'll send and receive one, including the inbound function module.
