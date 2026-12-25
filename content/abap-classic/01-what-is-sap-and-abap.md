---
title: "What Is SAP and Why Does ABAP Exist?"
description: "Understand what SAP is, why enterprises use it, what ABAP does, how it compares to Python and Java, and why classic ABAP still matters while companies move from ECC to S/4HANA."
order: 1
module: "sap-orientation"
module_title: "SAP & ABAP Orientation"
tags: ["abap", "sap", "beginner", "enterprise", "erp", "s/4hana"]
prev_slug: null
next_slug: "sap-system-landscape"
---

# What Is SAP and Why Does ABAP Exist?

## What You'll Learn
- What SAP is and what an ERP system does
- What ABAP is and where it runs
- How ABAP compares to Python and Java
- Why classic ABAP still matters while companies move from SAP ECC to S/4HANA, with SAP's maintenance dates
- Key vocabulary you'll see throughout this course

## You Already Know How to Code. So Why ABAP?

You know Python. Maybe Java. You can build APIs, write scripts, process data. Why learn a language from the 1980s that runs on a grey "green screen"?

Because a large share of the world's big companies run their finance, logistics and HR on SAP, and the code that customizes, extends and connects those systems is written in ABAP. SAP itself is a large, long-lived company: it was founded in 1972, reports more than 110,000 employees and €36.8 billion revenue for fiscal year 2025 ([SAP company page, Dec 2026](https://www.sap.com/about/company.html)). When SAP marked ABAP's 40th anniversary in 2023, it noted that all SAP R/3 applications were written in ABAP ([SAP News, Oct 2023](https://news.sap.com/2023/10/celebrating-abap-programming-language-turns-40/)).

## What Is SAP?

SAP (originally "Systems, Applications, and Products in Data Processing") builds ERP (Enterprise Resource Planning) software. An ERP is a single platform that manages a company's core operations:

- **Finance:** general ledger, accounts payable and receivable, asset accounting
- **Sales:** order processing, pricing, billing, shipping
- **Materials:** procurement, inventory, warehouse management
- **Production:** manufacturing planning, quality management
- **HR:** payroll, employee records, recruitment

Instead of 20 separate systems that don't talk to each other, SAP gives one integrated system. When a customer places an order, the same system checks stock, can trigger a purchase when stock is low, creates the invoice and posts the accounting entry.

Think of it this way: if a Django app is a custom-built house, SAP is a prefabricated skyscraper. The floors (modules) for finance, sales, HR and manufacturing come built. Your job as an ABAP developer is to fit out the rooms, add the odd extra floor and connect it to other buildings.

### ECC and S/4HANA

You'll meet two generations of SAP ERP:

- **SAP ECC** (ERP Central Component), part of **SAP Business Suite 7**. Many companies still run it.
- **SAP S/4HANA**, the successor, built for the SAP HANA database.

Both run classic ABAP, which is what this course teaches.

## Why Classic ABAP Still Matters

SAP has set firm dates for the old suite. From SAP's [October 2026 announcement](https://news.sap.com/2026/10/beyond-2030-sap-business-suite-7-sap-netweaver-customers-third-party-databases-java/):

| Date | What happens to SAP Business Suite 7 (ECC) |
|---|---|
| 31 Dec 2027 | Mainstream maintenance ends |
| 31 Dec 2030 | Optional extended maintenance ends; SAP's support arrangements with the major third-party database providers for these systems are scheduled to end at the same time |
| 2031–2033 | The *transition option for SAP ERP*, a subscription for the largest and most complex customers, gives business continuity, but only for systems moved to SAP ERP, private edition, on SAP HANA before 31 Dec 2030, and further conditions apply. An October 2026 update says subscriptions may run until 31 Dec 2035, with further prerequisites ([SAP News, updated 13 Oct 2026](https://news.sap.com/2025/08/rise-with-sap-journey-sap-erp-private-edition-transition-option-updates/)) |

SAP's message is that customers should plan to finish their move to SAP Cloud ERP. Each migration means reading, fixing and rewriting existing custom ABAP, and S/4HANA on premise and in private cloud still runs classic ABAP alongside the newer ABAP Cloud model. So the classic language is the starting point for both kinds of work. (That's the course's view of the job market, not a statistic.)

## What Is ABAP?

ABAP (Advanced Business Application Programming) is SAP's own programming language. It grew out of a program that selected data and printed it as lists. In the 1980s it became ABAP/4, a fourth-generation language with its own interpreter on SAP R/2, and in the early 1990s SAP used it to program every module of SAP R/3 ([SAP News, Oct 2023](https://news.sap.com/2023/10/celebrating-abap-programming-language-turns-40/)). It's a high-level, statically typed language built for business data processing.

Here's a simple ABAP program:

```abap
REPORT z_hello_world.

DATA lv_name TYPE string VALUE `World`.

WRITE: / 'Hello,', lv_name, '!'.
WRITE: / 'This is my first ABAP program.'.
```

### Output (illustrative; not executed)
```
Hello, World !
This is my first ABAP program.
```

`WRITE` puts a blank between the items of one statement, which is why there's a space before the `!`. Lesson 4 explains the details, and Lesson 5 explains which systems can run this code.

If you know Python, you'll notice similarities (readable, high-level) and differences: statements end with a period, keywords are traditionally written in capitals, and every variable has an explicit type.

## ABAP vs Python vs Java — Quick Comparison

| Feature | ABAP | Python | Java |
|---|---|---|---|
| Typing | Static | Dynamic | Static |
| Runs on | The SAP application server | Any machine | JVM |
| Primary use | Business applications inside SAP | General purpose | Enterprise and Android |
| Syntax style | English-like statements ending in `.` | Indentation-based | C-style braces |
| OOP | Yes (ABAP Objects) | Yes | Yes |
| Database access | Built-in SQL dialect, ABAP SQL | Libraries | Libraries (JDBC) |
| Licence | Proprietary, only inside SAP systems | Open source | Open source |

The database row is a real difference. ABAP has SQL built into the language. It used to be called Open SQL; SAP renamed it **ABAP SQL** in ABAP release 7.53, when SAP HANA became the only supported standard database for the newest ABAP platform ([SAP release notes, via SAP's ABAP cheat sheets](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/33_ABAP_Release_News.md)). You'll see both names at work.

## What Do ABAP Developers Actually Do?

**Build custom reports.** SAP ships thousands of standard reports, but companies always need their own. "Show me all overdue invoices for customers in Germany, sorted by amount, with a traffic light for risk." That's an ABAP report.

**Extend standard SAP.** Company-specific validations, calculations and workflow steps are added through enhancement points, without changing SAP's own code (Lesson 29).

**Build interfaces.** SAP has to talk to the company's website, warehouse system and bank. ABAP developers build those connections with BAPIs, IDocs and RFC (Lessons 24–26).

**Migrate data.** When a company moves to SAP or to S/4HANA, master data and open documents have to be converted and loaded (Lesson 27).

**Fix production issues.** When the month-end close fails at 2 AM because a custom pricing routine has a bug, an ABAP developer gets the call (Lesson 28).

## The SAP Ecosystem — Where ABAP Fits

```
┌─────────────────────────────────────────────────────┐
│                SAP GUI  /  SAP Fiori                │  ← User interface
├─────────────────────────────────────────────────────┤
│          SAP application server (AS ABAP)           │  ← Your ABAP code runs here
│   ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐      │
│   │  FI  │ │  SD  │ │  MM  │ │  PP  │ │  HR  │ ...  │  ← SAP modules
│   └──────┘ └──────┘ └──────┘ └──────┘ └──────┘      │
├─────────────────────────────────────────────────────┤
│  Database: SAP HANA (S/4HANA); ECC may still run    │  ← Data layer
│  on a third-party database until the end of 2030    │
└─────────────────────────────────────────────────────┘
```

Your ABAP code runs on the **application server**, the layer between the user interface and the database. When a user presses a button in SAP GUI, your code runs on the application server, reads or writes database data and sends the result back to the screen.

## Key Vocabulary

- **SAP GUI:** the desktop client for SAP systems. People still call it the "green screen", though it's grey and white now.
- **Transaction code (t-code):** a short code that opens a function. `SE38` opens the ABAP Editor, `SE11` the ABAP Dictionary, `VA01` creates a sales order.
- **Client:** a self-contained business unit inside one SAP system, with its own data. Client 100 might be development, client 200 testing.
- **Transport:** the mechanism that moves changes from development to production, SAP's deployment pipeline (Lesson 2).
- **Module:** a functional area: FI (Finance), SD (Sales and Distribution), MM (Materials Management), HR (Human Resources) and so on.
- **Customizing:** SAP's word for configuration through settings tables, not code.
- **Enhancement:** a supported way to add custom logic to SAP standard code without modifying it. The SAP version of "don't fork the framework".

## Common Mistakes

- **Thinking ABAP is frozen in the 1980s.** Since release 7.40 ABAP has inline declarations and expression-based syntax, and the newer ABAP Cloud model adds CDS views and RESTful services. This course uses modern syntax where classic systems support it; the sister course [ABAP Modern — RAP, CDS & ABAP Cloud](/abap-modern) covers the cloud model.
- **Assuming SAP work is only ABAP.** You can't build a good pricing routine without knowing how sales orders work. Technical skill plus process knowledge is what makes an ABAP developer useful.
- **Writing ABAP like Python.** ABAP has its own idioms: internal tables, work areas, field symbols. Learn them instead of fighting them.

## Key Takeaways

- SAP builds ERP software that runs core business processes in one integrated system; ABAP is the language for customizing, extending and connecting it.
- Two generations matter: SAP ECC (Business Suite 7) and SAP S/4HANA. Both run classic ABAP.
- ECC mainstream maintenance ends on 31 Dec 2027 and extended maintenance on 31 Dec 2030, so migration work on classic ABAP will keep developers busy for years.
- ABAP's built-in SQL was renamed from Open SQL to ABAP SQL in release 7.53.
- Your programming knowledge transfers: variables, loops, OOP and databases are all here. The SAP-specific parts (transactions, transports, modules) are what's new.

## Next Lesson

You know what SAP and ABAP are. Before you write code, you need to understand where that code lives. In **Lesson 2: SAP System Landscape**, we'll see how SAP systems are organized into development, quality and production, and how code moves between them.
