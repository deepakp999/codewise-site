---
title: "Setting Up an SAP Practice System"
description: "Which SAP systems can run this course's classic ABAP today, what each costs, how to set up the free SAP BTP ABAP trial for the language lessons, and a setup check in two versions."
order: 5
module: "sap-orientation"
module_title: "SAP & ABAP Orientation"
tags: ["abap", "sap trial", "btp", "practice", "sap gui", "beginner"]
prev_slug: "first-abap-program"
next_slug: "variables-and-data-types"
---

# Setting Up an SAP Practice System

## What You'll Learn
- Which SAP systems can run the classic ABAP in this course (REPORT, WRITE, SE38, selection screens, ALV) and which can't
- What happened to the free ABAP Cloud Developer Trial, and what that means for you
- What each remaining option costs
- How to set up the free SAP BTP ABAP environment trial for the language lessons
- A setup check in two versions: an SE38 report and an ADT console class

## The Honest Picture (December 2026)

Python installs in two minutes. SAP systems don't. This course teaches **classic ABAP**: programs that start with `REPORT`, print with `WRITE`, are edited in SE38 and use selection screens and ALV. Those need a classic SAP system (SAP ERP, or SAP S/4HANA on premise or in a private cloud), usually opened with SAP GUI.

Until recently the answer was simple: the free **ABAP Cloud Developer Trial**, a Docker image of a complete ABAP system with SAP GUI access. That option is gone. SAP's own documentation repository says that [as of 17 November 2026 the ABAP Cloud Developer Trial is no longer available](https://github.com/SAP-docs/abap-platform-trial-image), and the image is no longer on Docker Hub. If you installed it earlier, it keeps running only until its current three-month developer licence runs out: [SAP's announcement](https://community.sap.com/t5/technology-blog-posts-by-sap/discontinuation-of-the-abap-cloud-developer-trial/ba-p/14517552) says licences can no longer be extended ([summary by Martin Maruskin](https://blog.maruskin.eu/2026/11/pulling-plug-on-abap-trial-what-sap.html)).

The free system SAP still offers, the SAP BTP ABAP environment trial, runs **ABAP Cloud only**. Here's what's left:

| Option | Runs classic ABAP and SAP GUI? | Cost to you |
|---|---|---|
| Your employer's or client's development or sandbox system | Yes | Nothing; ask for a sandbox user |
| [SAP S/4HANA 30-day advanced trial](https://www.sap.com/australia/products/erp/cloud-erp-private/trial.html) on SAP Cloud Appliance Library (CAL) | Yes: a complete S/4HANA system with admin access | No SAP charge for the [30-day trial licence](https://pages.community.sap.com/topics/cloud-appliance-library/appliance-templates-faq/faq-trial-templates); your cloud provider (AWS, Azure or Google Cloud) bills the hosting, which SAP estimates at about USD 3–4 per hour of uptime |
| [SAP Learning Hub](https://www.sap.com/training-certification/learning-hub.html) subscription | Includes practice systems | USD 1,452 per user per year |
| SAP BTP ABAP environment trial | **No.** ABAP Cloud only | Free, 90 days |

No free option runs every lesson any more. That's why this course gives you two routes: a classic system for everything, and the free BTP trial for the language lessons.

## Which Lessons Need Which System

| Lessons | Classic system | BTP ABAP trial |
|---|---|---|
| 01–05 Orientation | Nothing to run | Nothing to run |
| 06–11 Variables, strings, control flow, internal tables, field symbols | Yes, as SE38 reports | Yes, if you wrap the code in a console class (shown below) |
| 12 onwards: subroutines and function modules, SE11 tables, SQL on SAP tables, selection screens, WRITE reports, ALV, BAPIs, IDocs, BDC, enhancements | Yes | No |

The ABAP environment's own FAQ explains why: [classic ABAP is not permitted there, and only ADT is available](https://pages.community.sap.com/topics/business-ai-platform-abap-environment/faq). There's no SE38, no `REPORT`, no `WRITE` list and no SAP GUI. If you want to learn that cloud world properly, the sister course [ABAP Modern — RAP, CDS & ABAP Cloud](/abap-modern) is built for it.

## Route A: A Classic System

### A company system

If your employer or client runs SAP, this is the best option by far: it's real, it's free to you, and it has real data structures. Ask the Basis team for a user in a **sandbox** or development client, and say it's for practice. You'll get:

- a system ID, a client number (for example `DEV`, client `100`) and a user name
- an SAP Logon entry, or the server details to create one in SAP GUI

Create every practice program as a local object in package `$TMP` (Lesson 4), so nothing ever lands in a transport.

### The S/4HANA trial on SAP CAL

SAP's [S/4HANA trial page](https://www.sap.com/australia/products/erp/cloud-erp-private/trial.html) offers a 30-day advanced trial: a dedicated system with all-areas admin access. SAP's [quick guide for the advanced trial (December 2025)](https://www.sap.com/cz/documents/2025/05/e0389287-077f-0010-bca6-c68f7e60039b.html) explains that you bring the system up yourself in SAP Cloud Appliance Library, and that an account with AWS, Microsoft Azure or Google Cloud is a prerequisite. Because it's a full S/4HANA system, SE38, SE11 and the rest of the classic toolset are there.

Read the money part before you start. From SAP's [CAL trial FAQ](https://pages.community.sap.com/topics/cloud-appliance-library/appliance-templates-faq/faq-trial-templates):

- The 30 days start when you accept the trial licence agreement, even if you cancel the appliance creation straight afterwards.
- SAP charges nothing for the trial itself. Your cloud provider charges for the infrastructure, so you need your own AWS, Azure or Google Cloud account.
- When the 30 days end, the appliance is **suspended, not terminated**, and the cloud costs keep running. Terminate it yourself when you're done.

The trial page itself says that fees apply for provisioning and hosting the trial instance. The quick guide puts the running cost at roughly USD 3–4 per hour of uptime plus a small monthly storage fee, so a system left running around the clock for 30 days costs about USD 2,160–2,880 before storage (our arithmetic: 720 hours × USD 3–4). Set a budget alert with your cloud provider before you create it, and stop the instance whenever you aren't using it.

### SAP Learning Hub

The paid [SAP Learning Hub](https://www.sap.com/training-certification/learning-hub.html) subscription costs USD 1,452 per user per year and includes practice systems, live sessions and four certification exam attempts. For most people that's a company budget item.

Two things that often confuse people:

- The free [SAP Learning Hub, student edition](https://learning.sap.com/helpcenter/learninghub-student-edition) is for students actively enrolled at a university, and its system access is limited to cloud-based systems.
- SAP's own ABAP courses on [learning.sap.com](https://learning.sap.com/learning-journeys/acquire-core-abap-skills) ("Basic ABAP Programming" and "Intermediate ABAP Programming") start by creating an **ABAP Cloud project**. They teach ABAP Cloud in ADT, not SE38.

## Route B: The Free SAP BTP ABAP Trial (Language Lessons)

SAP's platform currently appears under two names: the trial cockpit and tutorials say **SAP BTP**, while the ABAP environment FAQ says **SAP Business AI Platform, ABAP environment**. It's the same trial.

### Step 1: Install Eclipse and ADT

ABAP Development Tools (ADT) is SAP's Eclipse plug-in. From [SAP's ADT download page](https://tools.hana.ondemand.com/):

1. Download a current Eclipse IDE package. SAP lists Eclipse 2026-06, 2026-09 and 2026-12, warns that installing ADT on 2026-06 can break the installation, and recommends 2026-09 instead. From 2026-09, Eclipse requires Java 25.
2. In Eclipse, choose **Help → Install New Software** and add the update site `https://tools.hana.ondemand.com/latest`.
3. Select **ABAP Development Tools**, install it and restart Eclipse.

SAP lists Windows 10 or later and macOS 14 or later. ADT can also connect to classic systems, but then it needs SAP GUI installed (8.00 or later on Windows); the BTP trial doesn't need SAP GUI.

There's also [ADT for VS Code, available since Q2 2026](https://news.sap.com/2026/08/with-agentic-ai-abap-takes-evolution-to-the-next-level/). It started with ABAP Cloud; SAP describes classic ABAP support as a goal, not something it has yet. Eclipse is the safer choice for this course.

### Step 2: Get the trial

Following [SAP's onboarding tutorial](https://developers.sap.com/tutorials/abap-environment-trial-onboarding.html):

1. Open the SAP BTP trial cockpit and choose **Go To Your Trial Account**. On first access, pick a region and wait a few minutes while your account is set up.
2. On the global account page, choose **Boosters**, find **Prepare an Account for ABAP Trial** and choose **Start**.
3. When the booster finishes, choose **Go to instance**, select the instance and choose **Copy link**. Save that link; you need it in Step 3.

The [BTP trial lasts 90 days](https://www.sap.com/products/technology-platform/trial.html) from registration. When it ends, the account and its data are deleted, so keep copies of code you care about.

### Step 3: Connect ADT

From [SAP's tutorial](https://developers.sap.com/tutorials/abap-environment-create-abap-cloud-project.html):

1. In Eclipse, choose **File → New → Other → ABAP Cloud Project** and **Next**.
2. Paste the instance link.
3. Choose **Open Logon Page in Browser** and log on with your trial account user.
4. Back in ADT, choose **Finish**. The system appears in the Project Explorer.

The trial is a **shared** system: other learners create objects in it too, and [two objects can't have the same name](https://blogs.sap.com/2020/10/20/how-do-i-find-out-if-the-suffix-of-my-choice-is-already-used-in-an-abap-trial-system/). Add your own two-character code to every name. This lesson writes it as `XX`; replace it with yours. The [ABAP Modern course's setup lesson](/abap-modern/setting-up-adt) explains the rule in more detail.

## Verify Your Setup

### Version 1: SE38 report (classic system)

In SAP GUI, open `/nSE38`, create `Z_SETUP_CHECK` as an executable program in `$TMP` (as in Lesson 4), paste this code, activate with Ctrl+F3 and run with F8:

```abap
REPORT z_setup_check.

DATA lv_message TYPE string VALUE `Setup complete. Classic ABAP is working.`.

WRITE / lv_message.
WRITE / |System: { sy-sysid }, client: { sy-mandt }, user: { sy-uname }|.
WRITE / |Today: { sy-datum DATE = ISO }|.
```

#### Output (illustrative; not executed)
```
Setup complete. Classic ABAP is working.
System: S4H, client: 100, user: JSMITH
Today: 2026-12-23
```

Your system ID, client, user and date will differ. `DATE = ISO` in the string template prints the date as `YYYY-MM-DD`.

### Version 2: console class (BTP trial)

As in [SAP's console application tutorial](https://developers.sap.com/tutorials/abap-environment-console-application.html), first right-click package **ZLOCAL**, choose **New → ABAP Package** and create your own package, for example `ZCW_XX`, with a new transport request when the wizard asks. Then right-click your package, choose **New → ABAP Class**, name it `ZCL_SETUP_CHECK_XX` (with your code) and pick the same request. Replace the generated code with this, activate with Ctrl+F3 and run it as a console application with **F9**:

```abap
CLASS zcl_setup_check_xx DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
ENDCLASS.

CLASS zcl_setup_check_xx IMPLEMENTATION.
  METHOD if_oo_adt_classrun~main.
    DATA(lv_message) = `Setup complete. ABAP Cloud is working.`.
    out->write( lv_message ).
    out->write( |User: { cl_abap_context_info=>get_user_technical_name( ) }| ).
    out->write( |Today (UTC): { cl_abap_context_info=>get_system_date( ) DATE = ISO }| ).
  ENDMETHOD.
ENDCLASS.
```

#### Output (illustrative; not executed)
```
Setup complete. ABAP Cloud is working.
User: CB9980000123
Today (UTC): 2026-12-23
```

Three differences from Version 1, all because of ABAP Cloud:

- There's no `REPORT`. A class that implements `if_oo_adt_classrun` is the runnable unit, and `out->write( )` sends text to the ADT console.
- `sy-datum` and the other date and time system fields [shouldn't be used in ABAP Cloud](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/23_Date_and_Time.md). `cl_abap_context_info=>get_system_date( )` returns the date instead.
- `sy-sysid` and `sy-mandt` mean little in a shared cloud system, so the check prints only your user.

## Running Lessons 06–11 on the BTP Trial

The language lessons are written as SE38 reports. To run one on the trial, keep a class such as `ZCL_PLAYGROUND_XX` and paste each example into its `main` method with four changes:

| In the lesson | In the console class |
|---|---|
| `REPORT z_something.` | Leave it out |
| `WRITE / x.` or `WRITE: / 'Label:', x.` | `out->write( x ).` or `out->write( \|Label: { x }\| ).` |
| `TYPES` and `DATA` at the top | Put them at the start of `main` |
| `sy-datum`, `sy-uzeit` | `cl_abap_context_info=>get_system_date( )` and `get_system_time( )` |

For example, this snippet from Lesson 6:

```abap
DATA lv_age TYPE i VALUE 30.
WRITE: / 'Age:', lv_age.
```

becomes, inside `main`:

```abap
DATA lv_age TYPE i VALUE 30.
out->write( |Age: { lv_age }| ).
```

The console output won't have WRITE's column spacing; the logic behaves the same.

## Working Without a System

You can still learn a lot while you sort out access. Read each lesson, predict the output of every code block before you read it, and do the Practice exercises on paper. The language rules in Lessons 6–11 are the same everywhere; only the editor differs.

## Common Mistakes

- **Following an old guide to the Docker trial.** Many blog posts and videos from 2023–2025 still describe the ABAP Cloud Developer Trial. You can't download it any more.
- **Leaving a CAL appliance running.** A suspended trial appliance still costs money. Terminate it in CAL when you're done.
- **Expecting SE38 on the BTP trial.** It doesn't exist there. If a lesson needs `WRITE` lists, selection screens or SE11, you need Route A.
- **Using a plain name on the shared trial.** `ZCL_SETUP_CHECK` may already belong to someone else. Add your code.

## Practice

**1. On a classic system, extend `Z_SETUP_CHECK` so it also prints the program name and the current time in ISO format.**

<details><summary>Show answer</summary>

```abap
REPORT z_setup_check.

DATA lv_message TYPE string VALUE `Setup complete. Classic ABAP is working.`.

WRITE / lv_message.
WRITE / |System: { sy-sysid }, client: { sy-mandt }, user: { sy-uname }|.
WRITE / |Today: { sy-datum DATE = ISO }|.
WRITE / |Program: { sy-repid }, time: { sy-uzeit TIME = ISO }|.
```

`sy-repid` holds the current program name and `sy-uzeit` the current time; `TIME = ISO` prints it as `HH:MM:SS`.

</details>

**2. On the BTP trial, add a line to `ZCL_SETUP_CHECK_XX` that prints the current time in ISO format.**

<details><summary>Show answer</summary>

```abap
out->write( |Time (UTC): { cl_abap_context_info=>get_system_time( ) TIME = ISO }| ).
```

`get_system_time( )` is the console-class counterpart of `sy-uzeit`, in the same class as `get_system_date( )`.

</details>

**3. Convert this report into the body of a console class `main` method:**

```abap
REPORT z_greeting.
DATA lv_name TYPE string VALUE `Alice`.
WRITE: / 'Hello,', lv_name.
```

<details><summary>Show answer</summary>

```abap
METHOD if_oo_adt_classrun~main.
  DATA lv_name TYPE string VALUE `Alice`.
  out->write( |Hello, { lv_name }| ).
ENDMETHOD.
```

The `REPORT` line goes, the declaration moves into `main`, and the chained `WRITE` becomes one string template passed to `out->write( )`.

</details>

## Key Takeaways

- The free ABAP Cloud Developer Trial (Docker) was discontinued on 17 November 2026. No free system is left that runs all of classic ABAP.
- For the whole course you need a classic system: a company sandbox, the S/4HANA 30-day trial on CAL (you pay the cloud provider), or a paid Learning Hub subscription.
- The free BTP ABAP trial runs ABAP Cloud only. Use it for Lessons 6–11 by wrapping the code in a console class and running it with F9.
- ADT installs from `https://tools.hana.ondemand.com/latest`; SAP recommends Eclipse 2026-09 or later.

## Next Lesson

Module 1 is complete: you know what SAP and ABAP are, how the landscape works, how to get around SAP GUI, and how to write and run a basic program. In **Module 2** we turn to the language itself, starting with **Lesson 6: Variables, Data Types, and Constants**, where we map what you know from Python and Java onto ABAP's type system.
