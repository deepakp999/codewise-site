---
title: "BAPIs — SAP's Standard APIs"
description: "Find and call BAPIs, read the RETURN table, commit with BAPI_TRANSACTION_COMMIT, and know what S/4HANA changed: Business Partner, long material numbers and released APIs."
order: 24
module: "integration"
module_title: "Integration & Communication"
tags: ["abap", "bapi", "api", "bapi_transaction_commit", "intermediate"]
prev_slug: "function-modules-deep-dive"
next_slug: "rfc"
---

# BAPIs — SAP's Standard APIs

## What You'll Learn
- What makes a BAPI different from an ordinary function module
- How to find the right BAPI
- Calling a BAPI and reading its RETURN table
- Why you commit with `BAPI_TRANSACTION_COMMIT`, and when you roll back
- What S/4HANA changed: Business Partner, long material numbers and released APIs

## What Is a BAPI?

A BAPI (Business Application Programming Interface) is a function module that SAP designed as a stable, documented way to work with a business object such as a sales order or a purchase order. BAPIs follow fixed conventions:

- they are RFC-enabled, so other systems can call them (Lesson 25)
- they report problems in a `RETURN` parameter instead of raising exceptions or showing messages
- they don't commit their own changes

The last point is the one that catches everyone. SAP's BAPI programming guide says that, so that several BAPIs can be combined in one logical unit of work, [BAPIs themselves generally can't execute `COMMIT WORK`](https://help.sap.com/doc/saphelp_nw73/7.3.16/en-US/4d/5b102ba1483d8fe10000000a42189e/content.htm); the caller decides, using `BAPI_TRANSACTION_COMMIT` or `BAPI_TRANSACTION_ROLLBACK`.

## Finding BAPIs

### The BAPI Explorer (transaction BAPI)

Type `/nBAPI`. The explorer lists business objects by application area, each with its methods and the function module behind each method:

```
Sales and Distribution
  SalesOrder
    CreateFromDat2  → BAPI_SALESORDER_CREATEFROMDAT2
    GetList         → BAPI_SALESORDER_GETLIST
    Change          → BAPI_SALESORDER_CHANGE
Materials Management
  PurchaseOrder
    Create1         → BAPI_PO_CREATE1
    GetDetail1      → BAPI_PO_GETDETAIL1
Financial Accounting
  AcctngDocument
    Post            → BAPI_ACC_DOCUMENT_POST
```

The *Documentation* tab of each method explains every parameter. Read it: it's the only reliable source for which fields are mandatory.

### SE37

Search with wildcards, for example `BAPI_SALESORDER*`, and open the function module's documentation.

## The Example Data

The examples use a sales scenario for **TechMart**: customer `0000001001`, sales organisation `1000`, distribution channel `10`, division `00` and a material `TM-LAPTOP-15`. These are placeholders. Organisational units and master data differ in every system, so replace them with values from yours (ask a functional consultant, or look at an existing order in VA03) before you run anything.

## Calling a BAPI to Read Data

```abap
REPORT z_bapi_getlist.

DATA: lt_orders TYPE STANDARD TABLE OF bapiorders,
      ls_return TYPE bapireturn.

CALL FUNCTION 'BAPI_SALESORDER_GETLIST'
  EXPORTING
    customer_number    = '0000001001'
    sales_organization = '1000'
  IMPORTING
    return             = ls_return
  TABLES
    sales_orders       = lt_orders.

IF ls_return-type = 'E' OR ls_return-type = 'A'.
  WRITE: / |Error: { ls_return-message }|.
  RETURN.
ENDIF.

WRITE: / |Found { lines( lt_orders ) } order items|.
LOOP AT lt_orders INTO DATA(ls_order).
  WRITE: / ls_order-sd_doc, ls_order-doc_date, ls_order-material.
ENDLOOP.
```

Two things to notice:

- The customer number is passed **with leading zeros**. BAPIs expect the internal format of a field. If a user types `1001`, convert it first with `CONVERSION_EXIT_ALPHA_INPUT`.
- This older BAPI uses the structure `BAPIRETURN` for a single message. Newer BAPIs use a table of `BAPIRET2`. Always check the interface in SE37.

`BAPI_SALESORDER_GETLIST` returns one row per order **item**, which is why the count says "order items".

## Calling a BAPI to Create Data

Creating a sales order needs a header, items and partners. Many BAPI structures come in pairs: the data structure (`BAPISDHD1`) and an "X" structure (`BAPISDHD1X`) in which you flag with `'X'` each field you filled. Fields without a flag are ignored.

```abap
REPORT z_bapi_create_order.

DATA: ls_header    TYPE bapisdhd1,
      ls_headerx   TYPE bapisdhd1x,
      lt_items     TYPE STANDARD TABLE OF bapisditm,
      lt_itemsx    TYPE STANDARD TABLE OF bapisditmx,
      lt_partners  TYPE STANDARD TABLE OF bapiparnr,
      lt_return    TYPE STANDARD TABLE OF bapiret2,
      lv_order_num TYPE vbeln.

" Header: order type TA (standard order) and the sales area
ls_header = VALUE #( doc_type   = 'TA'
                     sales_org  = '1000'
                     distr_chan = '10'
                     division   = '00'
                     purch_no_c = 'TM-PO-4711' ).
ls_headerx = VALUE #( updateflag = 'I'
                      doc_type   = 'X'
                      sales_org  = 'X'
                      distr_chan = 'X'
                      division   = 'X'
                      purch_no_c = 'X' ).

" One item: 5 laptops
lt_items  = VALUE #( ( itm_number = '000010' material = 'TM-LAPTOP-15' target_qty = 5 ) ).
lt_itemsx = VALUE #( ( itm_number = '000010' updateflag = 'I' material = 'X' target_qty = 'X' ) ).

" Sold-to party (partner function AG)
lt_partners = VALUE #( ( partn_role = 'AG' partn_numb = '0000001001' ) ).

CALL FUNCTION 'BAPI_SALESORDER_CREATEFROMDAT2'
  EXPORTING
    order_header_in  = ls_header
    order_header_inx = ls_headerx
  IMPORTING
    salesdocument    = lv_order_num
  TABLES
    return           = lt_return
    order_items_in   = lt_items
    order_items_inx  = lt_itemsx
    order_partners   = lt_partners.

IF line_exists( lt_return[ type = 'E' ] ) OR line_exists( lt_return[ type = 'A' ] ).
  " At least one error: show them all and undo everything the BAPI did
  LOOP AT lt_return INTO DATA(ls_return) WHERE type = 'E' OR type = 'A'.
    WRITE: / |{ ls_return-id } { ls_return-number }: { ls_return-message }|.
  ENDLOOP.
  CALL FUNCTION 'BAPI_TRANSACTION_ROLLBACK'.
ELSE.
  CALL FUNCTION 'BAPI_TRANSACTION_COMMIT'
    EXPORTING
      wait = 'X'.
  WRITE: / |Sales order { lv_order_num } created|.
ENDIF.
```

```
Output (illustrative; not executed)
Sales order 0000012345 created
```

The order number is assigned by your system's number range, so yours will differ. If the placeholder values don't exist in your system, you'll get error lines instead, for example a message that the material isn't maintained in the sales organisation.

## The RETURN Table

Every message the BAPI produced ends up in `RETURN`:

| Type | Meaning | What you do |
|---|---|---|
| S | Success | Often contains the new document number |
| I | Information | Log it |
| W | Warning | Log it; the BAPI still worked |
| E | Error | Roll back |
| A | Abort | Roll back |

`sy-subrc = 0` after `CALL FUNCTION` only says the function module ran. Business errors are in `RETURN`, so check it every time.

## Commit and Rollback

`BAPI_TRANSACTION_COMMIT` ends the SAP logical unit of work (LUW, Lesson 16): it triggers the database changes the BAPI registered. With `wait = 'X'` it waits until the update has finished. You need that when the next statement reads the new document or calls another BAPI that depends on it.

`BAPI_TRANSACTION_ROLLBACK` throws away everything registered since the last commit. That's why you call several related BAPIs first and commit once at the end: if the third one fails, a rollback undoes the first two as well.

Use `BAPI_TRANSACTION_COMMIT` rather than a bare `COMMIT WORK`. It's the function module SAP's BAPI guide names for this job, and it's the only option for an external caller: a Java or .NET program calling your BAPI over RFC can't execute `COMMIT WORK` itself, so it calls `BAPI_TRANSACTION_COMMIT` remotely in the same session.

## What S/4HANA Changed

Most BAPIs from SAP ERP still exist in S/4HANA, but three changes affect how you use them:

**Customers and suppliers are Business Partners.** In S/4HANA the Business Partner approach is mandatory: a [community post on the approach](https://blogs.sap.com/2018/01/18/business-partner-approach-in-sap-s4hana/) lists XD01–XD07, XK01–XK07 and FD01–FD06 as transactions not available in S/4HANA on premise, with transaction `BP` as the user interface, and customer-vendor integration (CVI) as a prerequisite for the move. Code that creates or changes customers through the old customer function modules is a migration risk; use Business Partner APIs instead. Customer numbers (KUNNR) still exist and are linked to the Business Partner, so the sold-to party in the example above works unchanged.

**Material numbers can be 40 characters.** S/4HANA extended the material number field in the database [from 18 to 40 characters](https://answers.sap.com/t5/enterprise-resource-planning-blogs-by-members/material-number-field-length-extension/ba-p/13294583), though the long format must be switched on before it's used. If your system uses long material numbers, check the BAPI interface in SE37 for the field that carries them, and test with a real long number.

**SAP publishes released APIs.** For new integrations SAP lists OData and SOAP APIs on the [SAP Business Accelerator Hub](https://blogs.sap.com/t5/technology-blogs-by-sap/access-sap-business-accelerator-hub-via-https-hub-sap-com/ba-p/13573661) (formerly SAP API Business Hub, at api.sap.com). In SAP's clean core model, extensions that use only released APIs are Level A, and those that also use [SAP's classic APIs are Level B](https://news.sap.com/2025/08/extend-sap-s4hana-cloud-right-way-clean-clear/). SAP keeps a machine-readable list of recommended classic objects, the [Cloudification Repository](https://github.com/SAP/abap-atc-cr-cv-s4hc), which you can search for a BAPI before you build on it.

## Common BAPIs

| Business object | BAPI | Action |
|---|---|---|
| Sales order | BAPI_SALESORDER_CREATEFROMDAT2 | Create |
| Sales order | BAPI_SALESORDER_GETLIST | Read list |
| Sales order | BAPI_SALESORDER_CHANGE | Change |
| Purchase order | BAPI_PO_CREATE1 | Create |
| Purchase order | BAPI_PO_GETDETAIL1 | Read |
| Material | BAPI_MATERIAL_GET_DETAIL | Read |
| Accounting document | BAPI_ACC_DOCUMENT_POST | Post |
| Company code | BAPI_COMPANYCODE_GETDETAIL | Read |

Names and interfaces can differ between releases. Confirm each one in transaction BAPI on your system.

## Common Mistakes

- **No commit.** Everything looks fine, the document number even appears, but nothing is saved.
- **Checking only `sy-subrc`.** Check `RETURN` for types E and A.
- **Forgetting the X structure.** Values without an `'X'` flag are silently ignored.
- **Committing after an error.** Roll back instead; a commit can save half a business process.
- **External format in, internal format expected.** Customer `1001` isn't `0000001001`. Use the conversion exits.

## Practice

**1.** In `z_bapi_getlist`, let the user enter the customer number on the selection screen in external format (`1001`) and convert it before the call.

<details><summary>Show answer</summary>

```abap
PARAMETERS p_kunnr TYPE kunnr.

DATA lv_kunnr TYPE kunnr.

START-OF-SELECTION.
  CALL FUNCTION 'CONVERSION_EXIT_ALPHA_INPUT'
    EXPORTING
      input  = p_kunnr
    IMPORTING
      output = lv_kunnr.
```

Then pass `customer_number = lv_kunnr`. A parameter typed with a data element that has the ALPHA conversion exit already converts screen input, so the call matters most when the number comes from a file or another program.

</details>

**2.** After creating the order, read the success message from `RETURN` instead of using `lv_order_num`. Which type do you look for?

<details><summary>Show answer</summary>

Type `S`. Read the first success line and print its text:

```abap
READ TABLE lt_return INTO DATA(ls_success) WITH KEY type = 'S'.
IF sy-subrc = 0.
  WRITE: / ls_success-message.
ENDIF.
```

`BAPIRET2` also carries the message class (`id`), number and up to four variables, so you can rebuild the message in the user's language with `MESSAGE ID ls_success-id TYPE 'S' NUMBER ls_success-number WITH ls_success-message_v1 ...`.

</details>

**3.** Write the error handling as a reusable check: a local method that takes the `RETURN` table and returns `abap_true` if it contains an error or abort.

<details><summary>Show answer</summary>

```abap
CLASS lcl_bapi DEFINITION.
  PUBLIC SECTION.
    TYPES tt_return TYPE STANDARD TABLE OF bapiret2 WITH EMPTY KEY.
    CLASS-METHODS has_error
      IMPORTING it_return       TYPE tt_return
      RETURNING VALUE(rv_error) TYPE abap_bool.
ENDCLASS.

CLASS lcl_bapi IMPLEMENTATION.
  METHOD has_error.
    rv_error = xsdbool( line_exists( it_return[ type = 'E' ] )
                     OR line_exists( it_return[ type = 'A' ] ) ).
  ENDMETHOD.
ENDCLASS.
```

`lt_return` in the example has the default key, so either declare it with `TYPE lcl_bapi=>tt_return` or pass it with `CORRESPONDING #( lt_return )`. Then `IF lcl_bapi=>has_error( lt_return ) = abap_true.` replaces the two `line_exists` checks.

</details>

## Key Takeaways

- BAPIs are RFC-enabled function modules with stable interfaces and a `RETURN` parameter.
- Check `RETURN` for E and A messages; `sy-subrc` isn't enough.
- BAPIs don't commit. Call `BAPI_TRANSACTION_COMMIT` (with `wait = 'X'` when the next step depends on it) or `BAPI_TRANSACTION_ROLLBACK`.
- Fill the X structures, and pass values in internal format.
- In S/4HANA, customers and suppliers are Business Partners, material numbers can be 40 characters, and released APIs on the SAP Business Accelerator Hub are the first choice for new integrations.

## Next Lesson

BAPIs are RFC-enabled for a reason. In **Lesson 25: RFC — Remote Function Calls**, you'll call function modules across systems, set up destinations in SM59, and see why bgRFC replaced tRFC.
