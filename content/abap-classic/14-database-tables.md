---
title: "Database Tables and Transparent Tables"
description: "Understand how SAP stores data: transparent tables, primary and foreign keys, secondary indexes, table buffering, and the table changes in S/4HANA such as ACDOCA and MATDOC."
order: 14
module: "data-dictionary"
module_title: "Data Dictionary & Database"
tags: ["abap", "database", "transparent table", "primary key", "index", "buffering", "beginner"]
prev_slug: "data-dictionary"
next_slug: "open-sql-reading"
---

# Database Tables and Transparent Tables

## What You'll Learn
- How a DDIC table maps to a real database table
- Primary keys, client handling and foreign keys
- Secondary indexes: what they are and when to add one
- Table buffering: the three types and which tables qualify
- What S/4HANA changed: HANA only, no pooled or cluster tables, ACDOCA and MATDOC
- How to fill ZEMPLOYEES with test data and check it in SE16N

## Transparent Tables

A **transparent table** has a twin in the database: when you activate it in SE11, the DDIC creates (or alters) a database table with the same name and the same fields. ZEMPLOYEES from Lesson 13 is one.

```
SE11 definition: ZEMPLOYEES               Database table: ZEMPLOYEES
MANDT        CLNT 3      (key)            MANDT
EMPLOYEE_ID  NUMC 10     (key)            EMPLOYEE_ID
NAME         CHAR 50                      NAME
DEPARTMENT   CHAR 30                      DEPARTMENT
SALARY       CURR 13,2                    SALARY
CURRENCY     CUKY 5                       CURRENCY
HIRE_DATE    DATS 8                       HIRE_DATE
```

Two details from SAP's DDIC cheat sheet: the database columns have the same names but "may not be in the same order", which lets SAP add fields without rebuilding the database object, and the NOT NULL flag is always set for key fields ([SAP ABAP cheat sheet: ABAP Dictionary](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/26_ABAP_Dictionary.md)). The database type of each column is chosen by SAP's database interface, so you work with DDIC types (CHAR, NUMC, CURR) and not with database types.

## Primary Keys and Clients

Every DDIC database table has a primary key. In a **client-dependent** table the first key field is the client (MANDT), and the remaining key fields identify a row within that client:

```
Table KNA1, primary key MANDT + KUNNR

MANDT  KUNNR       NAME1              LAND1
100    0000001001  Acme Corp          US
100    0000001002  Global Industries  DE
200    0000001001  Test Customer      US     ← same KUNNR, other client
```

The same customer number can exist once per client. ABAP SQL adds the current client to every statement for you (implicit client handling), so programs normally never mention MANDT. Classic ABAP can switch this off with the `USING CLIENT` addition, which ABAP Cloud doesn't allow ([SAP ABAP cheat sheet: ABAP SQL](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/03_ABAP_SQL.md)). As Lesson 13 explained, client-independent tables without MANDT are valid for genuinely system-wide data.

## Foreign Keys

Foreign keys describe relationships between tables in the DDIC:

```
VBAK (sales order header)         VBAP (sales order items)
MANDT  VBELN   KUNNR              MANDT  VBELN   POSNR   MATNR
100    100001  0000001001  ──┐    100    100001  000010  MAT001
100    100002  0000001002    │    100    100001  000020  MAT002
                             │    100    100002  000010  MAT003
                             └── VBELN links each item to its header
```

A foreign key points from fields of one table (here VBAP-VBELN) to the primary key of a **check table** (VBAK). In SAP, foreign keys are mainly used for **input checks on screens**: a field linked to a check table only accepts values that exist there. ABAP SQL writes don't run that check for you. SAP's documentation says the relationship "must also be respected in writes performed using Open SQL", in other words by your program ([ABAP Keyword Documentation, foreign keys](https://help.sap.com/doc/abapdocu_750_index_htm/7.50/en-US/abenddic_database_tables_forkey.htm)).

## Indexes

The **primary index** is created automatically from the key fields. It keeps rows findable by key, so `WHERE mandt = ... AND employee_id = ...` is fast.

A **secondary index** helps when a large table is often searched by non-key fields. You create one in SE11 with the **Indexes** button on the table. Each index gets a three-character ID, and you can mark it **unique** if its fields identify a row. Whether the database actually uses an index for a query is decided by the database's optimizer ([SAP Help, Indexes](https://help.sap.com/doc/saphelp_nw73/7.3.16/en-US/cf/21eb20446011d189700000e8322d00/content.htm)).

For ZEMPLOYEES, a report that always filters by department would be the case for an index on `DEPARTMENT`. With a handful of rows it would make no difference. With six million it could.

Our advice: add a secondary index only for a frequent, selective query that you've measured with the SQL trace (ST05), because every index also has to be maintained on every INSERT, UPDATE and DELETE. In existing systems, check the indexes SAP already delivers before creating your own.

## Table Buffering

Every application server can keep a copy of a table's rows in its own memory, the **table buffer**. A buffered read doesn't go to the database at all. You switch it on in the table's technical settings. SAP Help describes three types ([SAP Help, Buffering Types](https://help.sap.com/saphelp_em900/helpdata/en/cf/21eaec446011d189700000e8322d00/content.htm)):

| Type | What gets loaded |
|---|---|
| Single-record | Only the rows that are actually read |
| Generic area | All rows that share the same values in the leading (left-hand) key fields of the row that was read |
| Full | The whole table, as soon as any row is read |

Which tables qualify? SAP's guidance: tables that are read very often, rarely changed, relatively small, and where it's acceptable that a change isn't visible on all application servers at once ([SAP Help, Reduce the Database Load](https://help.sap.com/saphelp_nw73/helpdata/en/aa/4734a00f1c11d295380000e8353423/content.htm)). Writes trigger an asynchronous synchronization of the other servers' buffers, and Native SQL and AMDP always bypass the buffer ([ABAP Keyword Documentation, table buffering](https://help.sap.com/doc/abapdocu_752_index_htm/7.52/en-US/abensap_puffering.htm)).

Typical candidates are customizing tables such as company codes or currency settings. ZEMPLOYEES holds business data that changes, so it stays unbuffered.

## What Changed in S/4HANA

| Change | What it means for you | Source |
|---|---|---|
| SAP HANA only | From ABAP release 7.53, SAP HANA is the only supported standard database of AS ABAP. This is also why Open SQL was renamed ABAP SQL (Lesson 15) | [SAP release news](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/33_ABAP_Release_News.md) |
| No pooled or cluster tables | From 7.53, support for pooled and cluster tables is dropped and existing ones are transformed into transparent tables. You still meet them in older ECC systems | [SAP release news](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/33_ABAP_Release_News.md) |
| Universal Journal | FI and CO line items are recorded in one table, ACDOCA | [SAP Learning](https://learning.sap.com/courses/outlining-cost-management-and-profitability-analysis/discussing-the-concept-of-the-universal-journal_f62cf151-5562-44f5-8ff6-df16fb232e94) |
| Material documents | MATDOC holds header and item data of material documents in one table. Reads on some older tables are redirected to CDS "proxy" views | [SAP Community, blog by SAP](https://community.sap.com/t5/enterprise-resource-planning-blog-posts-by-sap/sap-s-4hana-inventory-management-tables-new-simplified-data-model-nsdm/ba-p/13497469) |
| Business partner | Customers and vendors are maintained with transaction BP. KNA1 and LFA1 still exist and are synchronized | [SAP Community, BP team](https://blogs.sap.com/2018/01/18/business-partner-approach-in-sap-s4hana/) |

The table list for your release is in SAP's *Simplification List for SAP S/4HANA*, published on the SAP Help Portal for each release.

## Filling ZEMPLOYEES with Test Data

```abap
REPORT z_create_sample_data.

DATA lt_new_employees TYPE STANDARD TABLE OF zemployees WITH EMPTY KEY.

START-OF-SELECTION.
  lt_new_employees = VALUE #(
    ( employee_id = '0000000001' name = 'Alice Johnson' department = 'Engineering'
      salary = '120000.00' currency = 'USD' hire_date = '20200115' )
    ( employee_id = '0000000002' name = 'Bob Smith'     department = 'Marketing'
      salary = '95000.00'  currency = 'USD' hire_date = '20190601' )
  ).

  INSERT zemployees FROM TABLE @lt_new_employees ACCEPTING DUPLICATE KEYS.

  IF sy-subrc = 0.
    WRITE: / |{ sy-dbcnt } rows inserted|.
  ELSE.
    WRITE: / |{ sy-dbcnt } rows inserted, the others already existed|.
  ENDIF.

  COMMIT WORK.
```

### Output on the first run (illustrative; not executed)
```
2 rows inserted
```

- MANDT isn't filled: ABAP SQL writes the current client.
- Without `ACCEPTING DUPLICATE KEYS`, inserting a row whose key already exists from an internal table is a **runtime error**, not just `sy-subrc = 4`. With it, duplicates are skipped and `sy-subrc` is 4 ([SAP ABAP cheat sheet: ABAP SQL](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/03_ABAP_SQL.md)). So the program can be run twice safely.
- Lesson 16 adds Charlie, Diana and Eve and explains COMMIT WORK properly.

## Checking the Data in SE16N

Type `/nSE16N`, enter `ZEMPLOYEES` and press F8. SE16N lets you filter on any field, count entries without displaying them, and export the result. **It's your first debugging tool:** when a report shows wrong results, the first question is "what's actually in the table?"

In ADT the same check is the **Data Preview** of the table.

## Common Mistakes

- **Forgetting that the client is part of the key.** The same key can exist in every client. Debugging data in client 100 tells you nothing about client 200.
- **Changing production data with table tools.** Direct table edits bypass all application logic, checks and change documents. Don't do it.
- **Relying on DDIC foreign keys to protect data.** They drive screen checks. Your program has to keep the data consistent.
- **Buffering tables that change often.** Users on other servers see stale data, and every change invalidates the buffer.
- **Adding indexes "just in case".** Measure first. Every index slows down writes.
- **Assuming ECC tables in S/4HANA.** Check the simplification list.

## Key Takeaways

- A transparent table is a 1:1 definition of a real database table.
- Client-dependent tables start with the client field, and ABAP SQL handles the client for you.
- Secondary indexes speed up selective, frequent reads on large tables; the optimizer decides when to use them.
- Buffer small, read-mostly tables. Don't buffer transactional data.
- S/4HANA runs on HANA only, has no pooled or cluster tables, and keeps finance line items in ACDOCA and material documents in MATDOC.

## Practice

**1. Extend `z_create_sample_data` so it also prints how many rows ZEMPLOYEES holds after the insert.**

<details><summary>Show answer</summary>

Add after `COMMIT WORK`:

```abap
  SELECT COUNT(*) FROM zemployees INTO @DATA(lv_rows).
  WRITE: / |ZEMPLOYEES now holds { lv_rows } rows|.
```

The count covers only the current client, because of implicit client handling.

</details>

**2. Which of these tables would you buffer, and with which type? (a) ZEMPLOYEES, (b) a 40-row table of department codes and names that changes twice a year, (c) a table of sales order items.**

<details><summary>Show answer</summary>

(a) No: business data that changes. (b) Yes, fully buffered: small, read often, rarely changed. (c) No: large transactional data that changes constantly.

</details>

**3. A report reads ZEMPLOYEES with `WHERE hire_date >= '20200101'` and has become slow on a table with millions of rows. What do you check before creating an index?**

<details><summary>Show answer</summary>

Run an SQL trace (ST05) to confirm this statement is the problem and see how the database executes it. Check the existing indexes in SE11. Only if the query is frequent and the condition selects a small share of the rows, create a secondary index on `HIRE_DATE`, then trace again to confirm the optimizer uses it.

</details>

## Next Lesson

You know how tables are defined and stored. In **Lesson 15: ABAP SQL (Open SQL) — Reading from the Database**, we'll write SELECT statements, the operation you'll perform most often as an ABAP developer.
