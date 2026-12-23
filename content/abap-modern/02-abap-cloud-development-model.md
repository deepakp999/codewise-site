---
title: "The ABAP Cloud Development Model — Rules, Released APIs, and Clean Core"
description: "Learn the ABAP Cloud development model, understand released APIs and release contracts, how the compiler and ABAP Test Cockpit enforce the rules, and the clean core levels A to D."
order: 2
module: "modern-abap-landscape"
module_title: "The Modern ABAP Landscape"
tags: ["abap cloud", "released apis", "clean core", "atc", "extensibility"]
prev_slug: "why-modern-abap"
next_slug: "setting-up-adt"
---

# The ABAP Cloud Development Model

## What You'll Learn
- What the ABAP Cloud development model is and where it applies
- What released APIs and release contracts (C0–C3) are
- How the compiler and the ABAP Test Cockpit (ATC) enforce the rules
- The clean core levels A to D, and which ones exist on which edition
- What you can and can't do in ABAP Cloud

## The Rulebook

In Classic ABAP, you could do almost anything: read any SAP table, call any function module, modify standard includes. It worked, but every SAP upgrade could break your custom code.

ABAP Cloud is the opposite approach: **you can only use what SAP explicitly releases.**

Think of it as the difference between a wild-west town and a gated community. In the wild west (Classic ABAP), you build wherever you want. In the gated community (ABAP Cloud), there are building codes — and the inspector is built into the compiler.

## Where Does ABAP Cloud Apply?

According to [SAP's ABAP Cloud FAQ](https://pages.community.sap.com/topics/abap/abap-cloud-faq):

| Product | ABAP Cloud |
|---|---|
| SAP BTP ABAP environment (SAP's developer site now lists it as [SAP Business AI Platform, ABAP environment](https://developers.sap.com/topics/technology-platform-sap-business-technology-platform-sap-business-ai-platform-abap-environment/)) | Mandatory, all releases |
| SAP S/4HANA Cloud Public Edition | Mandatory (for new customers since 2208) |
| SAP S/4HANA Cloud Private Edition and S/4HANA on-premise | Recommended, not mandatory |

TechMart is moving to Public Edition, so ABAP Cloud is mandatory for us. Even on-premise, writing ABAP Cloud now keeps your code upgrade-safe.

## Released APIs — The Core Concept

In Classic ABAP, if you needed country data, you might read the SAP table directly:

```abap
" Classic ABAP: works in a classic system, but T005 is not released
SELECT * FROM t005 INTO TABLE @DATA(lt_t005).
```

In ABAP Cloud, this line is a **syntax error**: the object can't even be activated. As [SAP Learning shows with exactly this table](https://learning.sap.com/courses/practicing-clean-core-extensibility-for-sap-s-4hana-cloud/exploring-released-apis_d80ce197-097e-4e7b-8696-b960738089c7), ADT tells you that T005 isn't released and suggests the released CDS entity `I_COUNTRY` instead.

The ABAP Cloud way is to read a **released** CDS view. SAP's own [ABAP for Cloud Development cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/19_ABAP_for_Cloud_Development.md) uses the time zone view:

```abap
" ABAP Cloud: I_Timezone is a released CDS view
SELECT SINGLE * FROM i_timezone
  WHERE TimeZoneID = 'EST'
  INTO @DATA(ls_timezone).
```

SAP guarantees that a released view keeps its interface, even if the tables underneath change.

### Release contracts

Every released object carries a **release contract** that says what you may do with it. SAP describes four ([SAP blog on C0 extensibility](https://community.sap.com/t5/technology-blog-posts-by-sap/c0-developer-extensibility-for-cds-data-models/ba-p/13546971)):

| Contract | Meaning |
|---|---|
| **C0** | Stable extension point: you may *extend* the object (for example, add fields) |
| **C1** | Stable for *system-internal use*: you may call or read it from your own code in the same system |
| **C2** | Stable for use as a *remote API* (for example, an OData or SOAP service called from outside) |
| **C3** | For managing configuration content |

For everyday development, C1 is the one you check. A C1 release also has a visibility setting; the one that matters to us is **Use in Cloud Development**, which makes the object usable in ABAP Cloud code.

### How to check an object's release state

- In ADT, open the object, go to the **Properties** view and choose **API State**. It shows the release contracts and their state. SAP's cheat sheet walks through this for the class `CL_ABAP_RANDOM_INT`, which is released under C1, and SAP's [BAPI wrapper tutorial](https://developers.sap.com/tutorials/abap-s4hanacloud-purchasereq-create-wrapper.html) shows the same tab when *you* release an object: you add the contract "Use System-Internally (Contract C1)" and tick **Use in Cloud Development**.
- In the Project Explorer, the **Released Objects** tree lists what's released in your system.
- The [SAP Business Accelerator Hub](https://api.sap.com) (formerly "SAP API Business Hub") lists released APIs, CDS views, RAP business object interfaces, events and BAdIs for discovery.

## Two Gatekeepers: The Compiler and the ATC

**1. The syntax check.** In ABAP Cloud, using an unreleased API, a forbidden statement or a forbidden object type is a syntax error or warning, and errors block activation. You find out while typing, not months later.

```abap
" Inside a class whose ABAP language version is "ABAP for Cloud Development".
" Each marked line is flagged by the syntax check (an error or a warning).
DATA(lv_count) = 1.
MOVE 2 TO lv_count.                            " invalid: use lv_count = 2.
SELECT * FROM t005 INTO TABLE @DATA(lt_t005).  " T005 is not released
DATA(lv_today) = sy-datum.                     " date/time sy fields must not be used
WRITE 'Hello'.                                 " classic list output is not allowed
```

All four come from SAP's [ABAP for Cloud Development cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/19_ABAP_for_Cloud_Development.md), whose demo class shows "several syntax errors and warnings": `MOVE` and `WRITE` are invalid statements, T005 is not released, and the `sy-datum`/`sy-uzeit` fields should not be used. Note what is *not* on the list: `DATA lv_name TYPE c LENGTH 30` is perfectly valid ABAP Cloud.

**2. The ABAP Test Cockpit (ATC).** The ATC runs static checks — performance, security, robustness, and ABAP Unit tests — on top of the syntax check. In the SAP BTP ABAP environment it uses the SAP-delivered check variant **`ABAP_CLOUD_DEVELOPMENT_DEFAULT`**, and the system [automatically blocks the release of a transport](https://community.sap.com/t5/technology-blog-posts-by-sap/usage-of-abap-test-cockpit-atc-for-developments-in-sap-btp-abap-environment/ba-p/13575890) that has priority 1 or 2 findings. Priority 3 findings only produce a notification. Run it yourself first: right-click a package → **Run As → ABAP Test Cockpit**.

On Private Edition and on-premise, where classic ABAP is still allowed, the check variant **`ABAP_CLOUD_READINESS`** shows how far classic code is from ABAP Cloud.

## Clean Core Levels A to D

In August 2025, SAP [replaced its three-tier extensibility model with four clean core levels](https://news.sap.com/2025/08/extend-sap-s4hana-cloud-right-way-clean-clear/):

| Level | What it allows | Risk |
|---|---|---|
| **A** | Only publicly released, stable interfaces with formal stability contracts: ABAP Cloud on-stack, or side-by-side on SAP BTP | Upgrade-safe |
| **B** | Level A, plus SAP's documented **classic APIs** (for example, many BAPIs) | Generally upgrade-stable |
| **C** | Access to SAP **internal objects**, for legacy scenarios | Needs checking at each upgrade |
| **D** | Not recommended: modifications, write access to SAP tables, implicit enhancements | Highest risk |

Which levels can you even reach? [SAP's ABAP platform 2025 blog](https://community.sap.com/t5/enterprise-resource-planning-blog-posts-by-sap/abap-platform-in-sap-s-4hana-cloud-private-edition-and-sap-s-4hana-2025/ba-p/14289979) puts it simply: ABAP Cloud is level A; classic ABAP covers B, C and D. Since ABAP Cloud is mandatory on SAP BTP and Public Edition, **only level A exists there**. Levels B to D apply to Private Edition and on-premise systems, where the ATC now has checks that classify custom code by level.

For TechMart on Public Edition, the plan is simple: everything is level A. If TechMart also kept an on-premise system, its old custom code would be assessed with the ATC and moved towards A or B over time.

## What You Can't Do in ABAP Cloud

These Classic ABAP features are not available:
- SAP GUI development (SE80, SE38, SE37, SE11) and executable programs (reports)
- Dynpros, selection screens and classic list output (`WRITE`)
- Subroutines (`FORM`/`PERFORM`)
- Reading unreleased SAP tables or views, or calling unreleased classes and function modules
- Other statements SAP lists as invalid in the restricted language scope, such as `DESCRIBE TABLE`, `READ REPORT` and `BREAK-POINT`, and additions such as `USING CLIENT` ([cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/19_ABAP_for_Cloud_Development.md))
- Date and time system fields such as `sy-datum` and `sy-uzeit` (use `cl_abap_context_info`, Lesson 3)

Function modules aren't banned as such: you can call **released** ones, and you can call remote-enabled function modules in another system through an RFC destination — SAP has a [tutorial that calls a BAPI by RFC from the BTP ABAP environment](https://developers.sap.com/tutorials/abap-environment-test-rfc.html).

## What You Can Do

Everything you need for modern application development:
- CDS view entities for data modeling
- RAP business objects for transactional apps
- ABAP classes and interfaces
- ABAP SQL on your own tables and on released CDS views
- ABAP Unit tests
- Released APIs, released BAdIs and C0 extension points
- Exception handling, string processing, internal tables with modern syntax
- HTTP clients and RFC through released classes and communication arrangements

## Practice

These exercises use a console class (Lesson 3 shows how to create and run one). Assume the class's ABAP language version is ABAP for Cloud Development.

**1. This method body won't activate in ABAP Cloud. Rewrite it so it does.**

```abap
DATA(lv_total) = 0.
MOVE 100 TO lv_total.
DATA(lv_today) = sy-datum.
WRITE lv_total.
```

<details><summary>Show answer</summary>

```abap
CLASS zcl_tm_cloud_rules DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
ENDCLASS.

CLASS zcl_tm_cloud_rules IMPLEMENTATION.
  METHOD if_oo_adt_classrun~main.
    DATA(lv_total) = 0.
    lv_total = 100.                                       " assignment operator, not MOVE
    DATA(lv_today) = cl_abap_context_info=>get_system_date( ). " released API, not sy-datum
    out->write( |Total { lv_total } on { lv_today DATE = ISO }| ). " console output, not WRITE
  ENDMETHOD.
ENDCLASS.
```

`MOVE`, `sy-datum` and `WRITE` are all flagged in SAP's ABAP for Cloud Development cheat sheet. Remember to replace `TM` in the class name with your own two-character code on the shared trial (Lesson 3).

</details>

**2. A colleague says: "The ATC is just advice — I'll release my transport anyway." What actually happens in the BTP ABAP environment if the ATC finds a priority 1 issue?**

<details><summary>Show answer</summary>

The transport release is blocked automatically. Priority 1 and 2 findings block it; priority 3 findings only produce a notification. And anything that is a syntax error — such as reading an unreleased table — never gets that far, because the object can't be activated.

</details>

**3. TechMart's on-premise system has a report that writes directly to an SAP standard table. Which clean core level is that, and could the same code exist in S/4HANA Cloud Public Edition?**

<details><summary>Show answer</summary>

Write access to SAP tables is level D. It can't exist in Public Edition: ABAP Cloud is mandatory there, so only level A code is possible. The fix is to use a released API (for example, a released RAP business object interface) for the change.

</details>

## Key Takeaways

- ABAP Cloud restricts you to released APIs. Release contracts say how: C0 extend, C1 use in the system, C2 remote API, C3 configuration content.
- Unreleased APIs are syntax errors; the ATC (`ABAP_CLOUD_DEVELOPMENT_DEFAULT`) adds further checks and blocks transports with priority 1–2 findings.
- Clean core levels A–D replaced the three-tier model in August 2025. On SAP BTP and Public Edition only level A exists.

## Next Lesson

In Lesson 3, we'll **set up your development environment**: install Eclipse and ADT (and look at ADT for VS Code), connect to the free SAP BTP ABAP environment trial, and write your first ABAP Cloud class.
