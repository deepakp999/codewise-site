---
title: "The ABAP Data Dictionary (SE11)"
description: "Understand SAP's Data Dictionary: tables, data elements, domains, structures, and how they form the metadata layer of every SAP system."
order: 13
module: "data-dictionary"
module_title: "Data Dictionary & Database"
tags: ["abap", "data dictionary", "se11", "tables", "data elements", "beginner"]
prev_slug: "subroutines-functions-methods"
next_slug: "database-tables"
---

# The ABAP Data Dictionary (SE11)

## What You'll Learn
- What the Data Dictionary (DDIC) is and why it's central to SAP
- The hierarchy: domains → data elements → table fields
- How to explore standard tables, and which ones changed in S/4HANA
- How to create the course table `ZEMPLOYEES`, which most of the remaining lessons read and write
- Structures, table types and search helps

## What Is the Data Dictionary?

The Data Dictionary (transaction SE11) is SAP's metadata layer. It defines database tables, data types and structures for the whole system. If internal tables are ABAP's most important data structure, the DDIC is its most important tool.

Think of it as a schema registry, like a database's `information_schema`, but richer. Besides column names and types it holds labels, documentation, value checks, search helps and relationships between tables.

## The Building Blocks

### Domain → Data Element → Table Field

```
Domain          technical properties: type, length, decimals, allowed values
  └── Data Element   meaning: field labels, F1 documentation, search help
       └── Table Field   uses the data element in one particular table
```

**Example from this course:**

```
Domain       ZD_EMP_ID      → NUMC, length 10
  └── Data element ZEMPLOYEE_ID → label "Employee ID"
       └── Field ZEMPLOYEES-EMPLOYEE_ID
       └── Field in any later table that stores an employee ID
```

Every table and program that uses `ZEMPLOYEE_ID` gets the same type and the same labels. Change the length in the domain, and every user of it adapts on activation. SAP's own tables work the same way, which is why a program can write `DATA lv_id TYPE kunnr.` and get exactly the customer-number type the customer tables use.

## Exploring Tables in SE11

Type `/nSE11`, choose **Database table**, enter `KNA1` and click **Display**. You'll see the key fields `MANDT` (client) and `KUNNR` (customer number) followed by fields such as `NAME1`, `LAND1` and `ORT01`. Double-click a field's data element to open it, and double-click its domain to go one level further. That chain, table → data element → domain, is how you trace any field in SAP.

### Common Standard Tables, and What S/4HANA Changed

| Table | Area | Content | S/4HANA note |
|---|---|---|---|
| KNA1 | SD/FI | Customer master (general data) | Customers are maintained as **business partners** with transaction BP. XD01 and the other old customer and vendor transactions are not available. KNA1 still exists and is kept in sync with the business partner ([SAP Community, S/4HANA Business Partner team](https://blogs.sap.com/2018/01/18/business-partner-approach-in-sap-s4hana/)) |
| MARA | MM | Material master (general data) | |
| VBAK / VBAP | SD | Sales order header / items | |
| EKKO / EKPO | MM | Purchase order header / items | |
| BKPF / BSEG | FI | Accounting document header / items | FI and CO line items are recorded in one table, the **Universal Journal ACDOCA** ([SAP Learning](https://learning.sap.com/courses/outlining-cost-management-and-profitability-analysis/discussing-the-concept-of-the-universal-journal_f62cf151-5562-44f5-8ff6-df16fb232e94)) |
| MKPF / MSEG | MM | Material document header / items | Material documents live in **MATDOC**, which holds header and item data in one table ([SAP Community, blog by SAP](https://community.sap.com/t5/enterprise-resource-planning-blog-posts-by-sap/sap-s-4hana-inventory-management-tables-new-simplified-data-model-nsdm/ba-p/13497469)) |
| T001 | FI | Company codes | |

If you learned SAP on ECC, check every "well-known" table against the system you're working in before you build on it.

## Creating the Course Table ZEMPLOYEES

The next lessons read and write a small employee table. Create it once now. In SE11, enter `ZEMPLOYEES` and click **Create**.

### Step 1: Delivery and Maintenance

- **Short description:** Codewise course employees
- **Delivery class:** A (application table for master and transaction data)
- **Data Browser/Table View Maintenance:** Display/Maintenance Allowed with Restrictions

### Step 2: Define Fields

| Field | Key | Type | Length | Description |
|---|---|---|---|---|
| MANDT | ✓ | CLNT (data element MANDT) | 3 | Client |
| EMPLOYEE_ID | ✓ | NUMC | 10 | Employee ID |
| NAME | | CHAR | 50 | Employee name |
| DEPARTMENT | | CHAR | 30 | Department |
| SALARY | | CURR | 13, 2 | Salary |
| CURRENCY | | CUKY (data element WAERS) | 5 | Currency key |
| HIRE_DATE | | DATS | 8 | Hire date |

For a practice table you can type each field with **Predefined Type** instead of creating domains and data elements. In real projects, create domains and data elements (the hierarchy above) so labels and F1 help come for free.

**The currency reference is required.** A CURR field stores only the number, so the DDIC needs to know which field holds its currency. On the **Currency/Quantity Fields** tab, set reference table `ZEMPLOYEES` and reference field `CURRENCY` for `SALARY`. Without it the table won't activate. SAP's DDIC cheat sheet: fields of type `curr` or `quan` "require specific specifications and must have reference tables specified" ([SAP ABAP cheat sheet: ABAP Dictionary](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/26_ABAP_Dictionary.md)).

### Step 3: Technical Settings

- **Data class:** APPL0 (master data)
- **Size category:** 0 (small table)
- **Buffering:** not allowed (Lesson 14 explains when buffering makes sense)

### Step 4: Activate

Save and activate (Ctrl+F3). The DDIC creates the physical table in the database.

### The Same Table in ADT

In ABAP Development Tools (Eclipse) a DDIC table is defined as source code. This version follows the pattern of SAP's own sample table `ZDEMO_ABAP_TABL1`:

```abap
@EndUserText.label : 'Codewise course employees'
@AbapCatalog.enhancement.category : #NOT_EXTENSIBLE
@AbapCatalog.tableCategory : #TRANSPARENT
@AbapCatalog.deliveryClass : #A
@AbapCatalog.dataMaintenance : #RESTRICTED
define table zemployees {

  key mandt       : abap.clnt not null;
  key employee_id : abap.numc(10) not null;
  name            : abap.char(50);
  department      : abap.char(30);
  @Semantics.amount.currencyCode : 'zemployees.currency'
  salary          : abap.curr(13,2);
  currency        : abap.cuky;
  hire_date       : abap.dats;

}
```

`@Semantics.amount.currencyCode` is the source-code form of the currency reference.

### Must Every Table Have MANDT?

No. A table whose first key field has type CLNT is **client-dependent**: each client sees only its own rows, and ABAP SQL fills in the current client automatically. Business data almost always belongs in client-dependent tables. Tables without a client field are **client-independent** and valid too, for example for system-wide settings. SAP's cheat sheet puts it as "typically" the first column is a client field, and "tables in the delivery class A are generally client-dependent".

## Structures

A structure is a DDIC type without a database table. It defines a row shape but stores nothing.

```abap
REPORT z_ddic_types.

" A table can be used as a structure type
DATA ls_employee TYPE zemployees.            " all fields of ZEMPLOYEES

" Or define your own row type in code
TYPES: BEGIN OF ty_salary_line,
         employee_id TYPE zemployees-employee_id,
         name        TYPE zemployees-name,
         salary      TYPE zemployees-salary,
         currency    TYPE zemployees-currency,
       END OF ty_salary_line.
```

Structures created in SE11 are reusable in every program. Types defined with `TYPES` in code are local to that program.

## Table Types

A table type defines an internal table type in the DDIC, which is useful for method and function module parameters:

```abap
* In SE11 you'd create table type ZEMPLOYEE_TAB:
*   Line type: ZEMPLOYEES
*   Access:    Standard table
*   Key:       EMPLOYEE_ID (non-unique)

" The local equivalent in a program:
TYPES tt_employees TYPE STANDARD TABLE OF zemployees WITH NON-UNIQUE KEY employee_id.
```

## Search Helps

Search helps define the F4 value list a user gets on an input field. They're defined in SE11 and attached to data elements or table fields. When you press F4 on a customer number, a search help reads the customer tables and shows names and cities to pick from. This is configured in the DDIC, not in program code.

## Using Dictionary Types in Programs

```abap
" A table's whole row
DATA ls_emp_row TYPE zemployees.

" One field's type
DATA lv_emp_id  TYPE zemployees-employee_id.
DATA lv_cust_id TYPE kna1-kunnr.

" A data element directly
DATA lv_customer TYPE kunnr.
```

Reference dictionary types in production code instead of raw types like `TYPE c LENGTH 10`. If the definition changes, your variables follow it, and selection-screen fields built on them inherit labels and F4 help.

## Common Mistakes

- **CURR or QUAN fields without a reference field.** The table won't activate. Add the CUKY (or UNIT) field and set the reference.
- **Leaving out MANDT by accident.** A table meant for business data without a client field is shared by all clients, which surprises everyone in a multi-client system.
- **Using raw types instead of data elements.** `TYPE c LENGTH 10` works, but `TYPE kunnr` carries labels, documentation and search helps.
- **Missing technical settings.** A table needs a data class and size category before it activates.
- **Building on ECC table knowledge in S/4HANA.** Customers are business partners, accounting line items are in ACDOCA, material documents are in MATDOC. Check first.

## Key Takeaways

- SE11 is SAP's metadata layer: tables, data elements, domains, structures, table types, search helps.
- Domain = technical type. Data element = meaning and labels. Field = use in one table.
- Client-dependent tables start with a CLNT key field. Client-independent tables are allowed when the data really is system-wide.
- Currency and quantity fields need a reference field.
- In S/4HANA, check the simplified data model (BP, ACDOCA, MATDOC) before reusing ECC habits.

## Practice

**1. You add a field `BONUS` of type CURR to ZEMPLOYEES and activation fails. What's missing, and how do you fix it in SE11 and in the ADT source?**

<details><summary>Show answer</summary>

The currency reference. In SE11, on the Currency/Quantity Fields tab, set reference table `ZEMPLOYEES` and reference field `CURRENCY` for `BONUS`. In ADT, add the annotation above the field:

```abap
  @Semantics.amount.currencyCode : 'zemployees.currency'
  bonus           : abap.curr(13,2);
```

</details>

**2. Declare a structure type for a "salary change" line with the employee ID, old salary, new salary and currency, all typed from ZEMPLOYEES.**

<details><summary>Show answer</summary>

```abap
TYPES: BEGIN OF ty_salary_change,
         employee_id TYPE zemployees-employee_id,
         old_salary  TYPE zemployees-salary,
         new_salary  TYPE zemployees-salary,
         currency    TYPE zemployees-currency,
       END OF ty_salary_change.
```

Typing from the table means a length change in ZEMPLOYEES carries over automatically.

</details>

**3. A colleague wants a table of exchange-rate sources that every client of the system should share. Should it have a MANDT field?**

<details><summary>Show answer</summary>

No. Data that's genuinely the same for every client belongs in a client-independent table, so it has no CLNT key field. Business data such as employees, customers or orders should stay client-dependent.

</details>

## Next Lesson

You know how tables are defined. In **Lesson 14: Database Tables and Transparent Tables**, we'll see how SAP stores data in the database: primary and secondary keys, indexes, buffering and what changed in S/4HANA. You'll also fill ZEMPLOYEES with test data.
