---
title: "Setting Up ADT (Eclipse) for ABAP Cloud Development"
description: "Install Eclipse and ABAP Development Tools, see what ADT for VS Code offers, connect to the shared SAP BTP ABAP environment trial, and write your first ABAP Cloud class."
order: 3
module: "modern-abap-landscape"
module_title: "The Modern ABAP Landscape"
tags: ["adt", "eclipse", "abap development tools", "btp trial", "setup", "vs code"]
prev_slug: "abap-cloud-development-model"
next_slug: "modern-abap-syntax"
---

# Setting Up ADT (Eclipse) for ABAP Development

## What You'll Learn
- How to install Eclipse and ABAP Development Tools (ADT)
- Where ADT for VS Code and the ABAP MCP server fit in
- How to get a free SAP BTP ABAP environment trial, and why it is a *shared* system
- How to name your objects so they don't clash with other trial users
- Your first ABAP Cloud class, and which `sy` fields you can still use

## Goodbye SE80, Hello ADT

If you've used SE80 your entire career, this is a real shift. ADT gives you code completion, inline syntax checks, refactoring, integrated testing and many objects open in tabs.

Think of it like this: SE80 is a flip phone. It makes calls, it works. ADT is a smartphone — same core job, but far more productive once you're past the learning curve.

## Which IDE?

You have two official options from SAP:

| | ADT for Eclipse | ADT for VS Code |
|---|---|---|
| Status | The established tool; every SAP tutorial uses it | [Available since Q2 2026](https://news.sap.com/2026/08/with-agentic-ai-abap-takes-evolution-to-the-next-level/) as an additional option, not a replacement |
| Scope | Classic ABAP and ABAP Cloud | [Focused on the ABAP Cloud development model](https://pages.community.sap.com/topics/abap/abap-ai-faq), catching up with Eclipse release by release |
| AI | Joule for developers; built-in ABAP MCP server | Joule for developers; works with assistants such as GitHub Copilot and Amazon Q; built-in ABAP MCP server |
| Systems | All ABAP systems | SAP BTP ABAP environment, S/4HANA Cloud, and S/4HANA 2025 or higher ([SAP tutorial](https://developers.sap.com/tutorials/abap-environment-adt-vscode.html)) |

The **ABAP MCP server** exposes ADT functions to AI agents through the Model Context Protocol, so an agent can, for example, read or create objects through ADT on your behalf. [SAP says](https://news.sap.com/2026/08/with-agentic-ai-abap-takes-evolution-to-the-next-level/) it is generally available for Eclipse and VS Code.

**This course uses Eclipse.** Two reasons: all SAP tutorials and screenshots use it, and the [SAP Certified – Backend Developer – ABAP Cloud exam (C_ABAPD)](https://learning.sap.com/certifications/sap-certified-associate-back-end-developer-abap-cloud) is taken in your own installation of Eclipse with ADT. If you prefer VS Code, the code in this course is the same; only the menus differ.

## Step 1 — Install Eclipse

1. Go to `https://www.eclipse.org/downloads/packages/` and download a **current** Eclipse IDE package (SAP's [install tutorial](https://developers.sap.com/tutorials/abap-install-adt.md) just asks for the appropriate, usually latest, version).
2. Install it and choose a workspace directory, for example `C:\eclipse-workspace\abap`.

You don't need a separate Java installation: current Eclipse packages bundle Eclipse Temurin (an OpenJDK build), and ADT uses that. SAP lists Windows 10 or higher (with the Microsoft Visual C++ redistributable) and macOS 14 or higher.

## Step 2 — Install ABAP Development Tools

1. In Eclipse, choose **Help → Install New Software**.
2. In **Work with**, enter `https://tools.hana.ondemand.com/latest`.
3. Select **ABAP Development Tools**, accept the license and finish.
4. Restart Eclipse when prompted.

After the restart, open the ABAP perspective: **Window → Perspective → Open Perspective → Other → ABAP**.

## Step 3 — Get an ABAP Trial System

SAP offers two free ways to get an ABAP Cloud system ([BTP ABAP environment FAQ](https://pages.community.sap.com/topics/btp-abap-environment/faq)):

| | Trial | Free tier |
|---|---|---|
| System | **Shared** with other trial users | Your own private system |
| Account | SAP BTP trial account | Consumption-based BTP account only |
| Time limit | Time-limited | [90 days](https://blogs.sap.com/t5/technology-blogs-by-sap/important-update-changes-to-the-free-tier-option-for-sap-btp-abap/ba-p/13592731) (since April 2024) |

This course uses the trial. Following [SAP's onboarding tutorial](https://developers.sap.com/tutorials/abap-environment-trial-onboarding.md):

1. Open the SAP BTP trial cockpit and choose **Go To Your Trial Account**. On first access you pick a region; your user is set up automatically.
2. In the global account, open **Boosters** and start **Prepare an Account for ABAP Trial**.
3. When the booster finishes, choose **Go to instance**, select the instance and copy its link. Save it — this is your **service instance URL**.

The booster creates that service instance for you. There's no system of your own to provision and no service key to create: the instance gives you access to an existing shared system.

## Step 4 — Connect ADT

As in [SAP's tutorial](https://developers.sap.com/tutorials/abap-environment-create-abap-cloud-project.html):

1. Choose **File → New → Other → ABAP Cloud Project** and **Next**.
2. Paste the service instance URL.
3. Choose **Open Logon Page in Browser** and log on with the same user as your BTP trial account. (If your browser is signed in as someone else, copy the logon URL into a private window.)
4. Back in ADT, choose **Finish**.

The system appears in the Project Explorer. Under **Favorite Packages** you'll find **`ZLOCAL`**, which ADT adds automatically for trial projects.

## Naming Rule for This Course: Your Two-Character Code

The trial is a **shared system**, and [two repository objects can't have the same name](https://blogs.sap.com/2020/10/20/how-do-i-find-out-if-the-suffix-of-my-choice-is-already-used-in-an-abap-trial-system/). If you create `ZI_TM_Product` and another learner already did, your activation fails. SAP's own tutorials solve this by adding a suffix like `_###` to every name.

This course writes names with `TM` (TechMart): `ztm_product`, `ZI_TM_Product`, `ZCL_TM_HELLO_CLOUD`. **On the trial, replace `TM` with a two-character code of your own** — letters or digits, for example `K7`:

| Course writes | You create |
|---|---|
| `ztm_product` | `zk7_product` |
| `ZI_TM_Product` | `ZI_K7_Product` |
| `ZCL_TM_HELLO_CLOUD` | `ZCL_K7_HELLO_CLOUD` |
| `zbp_i_tm_salesorder` (behavior pool, Lesson 14) | `zbp_i_k7_salesorder` |
| `ZUI_TM_SALESORDER_O4` (service binding, Lesson 15) | `ZUI_K7_SALESORDER_O4` |
| `Z_TM_ORD`, `ZTM_REGION` (authorization object and field, Lesson 12) | `Z_K7_ORD`, `ZK7_REGION` |

The rule covers every object you create, not only classes and views: tables, draft tables, behavior pools, service definitions and bindings, authorization objects and fields, number range objects. Replace `TM` inside the source code too, wherever one of your objects names another (`select from ztm_product`, `persistent table ztm_salesorder`). Aliases such as `SalesOrder` and element names such as `OrderUUID` aren't repository objects, so they stay as written.

Swapping two characters for two keeps every name the same length, which matters because database table names are limited to 16 characters. To check that your code is free, do what SAP's blog describes: right-click `ZLOCAL`, choose **Open ABAP Development Object**, and search for `Z*K7*` (with your code). No hits means it's yours.

## Step 5 — Create Your Package

1. Right-click `ZLOCAL` → **New → ABAP Package**.
2. Name: `ZTM_MODERN` (with your code: `ZK7_MODERN`). Description: `TechMart Modern ABAP`. Tick **Add to favorite packages**.
3. If the wizard asks for a transport request, create a new one, as SAP's [console tutorial](https://developers.sap.com/tutorials/abap-environment-console-application/) does.

## Step 6 — Your First ABAP Cloud Class

1. Right-click your package → **New → ABAP Class**.
2. Name `ZCL_TM_HELLO_CLOUD` (with your code), description `TechMart Hello Cloud`, and add the interface `IF_OO_ADT_CLASSRUN`.
3. Finish (pick the same transport request if asked).

`IF_OO_ADT_CLASSRUN` is a released interface that lets you run a class from ADT and write to the console — the ABAP Cloud replacement for a quick test report.

```abap
CLASS zcl_tm_hello_cloud DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
ENDCLASS.

CLASS zcl_tm_hello_cloud IMPLEMENTATION.
  METHOD if_oo_adt_classrun~main.
    out->write( |Welcome to ABAP Cloud, TechMart developer!| ).
    out->write( |Today (UTC): { cl_abap_context_info=>get_system_date( ) DATE = ISO }| ).
    out->write( |Your user: { cl_abap_context_info=>get_user_technical_name( ) }| ).
  ENDMETHOD.
ENDCLASS.
```

Activate with **Ctrl+F3**, then run with **F9** (or right-click → **Run As → ABAP Application (Console)**).

### Output (illustrative; not executed)

```text
Welcome to ABAP Cloud, TechMart developer!
Today (UTC): 2026-12-23
Your user: CB0000000123
```

Your date and user ID will differ. `get_system_date( )` returns the current date in UTC, not the user's local date.

## Which `sy` Fields Still Work?

A common myth is that system fields are gone in ABAP Cloud. They aren't. SAP's [released-classes cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/22_Released_ABAP_Classes.md) lists the `sy` components that are usable in ABAP for Cloud Development, including `sy-subrc`, `sy-dbcnt`, `sy-tabix`, `sy-index`, `sy-langu` and `sy-uname`. Checking `sy-subrc` after a `SELECT` is exactly what [SAP's own ABAP course](https://learning.sap.com/courses/basic-abap-programming/implementing-basic-select-statements_a6d4effa-f6b0-4ef8-96c8-b79baa2da157) teaches:

```abap
SELECT SINGLE FROM i_timezone
  FIELDS TimeZoneID
  WHERE TimeZoneID = 'EST'
  INTO @DATA(lv_timezone).

IF sy-subrc = 0.
  out->write( |Found time zone { lv_timezone }| ).
ELSE.
  out->write( |No such time zone| ).
ENDIF.
```

What you must avoid are the **date and time** fields such as `sy-datum`, `sy-uzeit` and `sy-timlo`: they reflect the server's clock, which means little in a cloud system. Use `cl_abap_context_info=>get_system_date( )` and `get_system_time( )`, or `utclong_current( )` for a UTC time stamp ([date and time cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/23_Date_and_Time.md)).

## ADT Tips for SE80 Veterans

From SAP Learning's [ADT basics lessons](https://learning.sap.com/courses/basic-abap-programming/taking-a-first-look-at-abap_deb518e7-5030-48b9-9389-6507b48cf524) and [editing lesson](https://learning.sap.com/learning-journeys/learn-the-basics-of-abap-programming-on-sap-btp/editing-a-repository-object_f260e947-98ef-4d32-a35c-2a1f0da075d2):

| What you want | ADT |
|---|---|
| Open any object by name (SE80/SE11/SE24 search) | **Ctrl+Shift+A** |
| Keyword help | **F1** |
| Information about the element under the cursor | **F2** |
| Navigate to a definition (double-click in SE80) | **F3**; **Alt+←** to go back |
| Code completion | **Ctrl+Space** |
| Syntax check / activate | **Ctrl+F2** / **Ctrl+F3** |
| Pretty Printer | **Shift+F1** ([SAP Community](https://community.sap.com/t5/application-development-and-automation-blog-posts/useful-keyboard-shortcuts-for-abap-in-eclipse/ba-p/13072397)) |
| Run a console class | **F9** |

**Ctrl+Shift+L** shows every shortcut. Learn Ctrl+Shift+A first; it alone makes ADT faster than SE80.

## Common Mistakes

- **Not switching to the ABAP perspective** — ABAP menus only appear there.
- **Forgetting your two-character code** — on the shared trial, "already exists" on activation almost always means someone else took the name.
- **Using `sy-datum` out of habit** — use `cl_abap_context_info`. But keep using `sy-subrc`.
- **Looking for SAP GUI transactions** — SE11, SE37 and SE80 don't exist in the BTP ABAP environment. Everything happens in ADT.

## Practice

**1. Extend `ZCL_TM_HELLO_CLOUD` so it also prints the current UTC time.**

<details><summary>Show answer</summary>

```abap
CLASS zcl_tm_hello_cloud IMPLEMENTATION.
  METHOD if_oo_adt_classrun~main.
    out->write( |Welcome to ABAP Cloud, TechMart developer!| ).
    out->write( |Today (UTC): { cl_abap_context_info=>get_system_date( ) DATE = ISO }| ).
    out->write( |Time (UTC): { cl_abap_context_info=>get_system_time( ) TIME = ISO }| ).
    out->write( |Your user: { cl_abap_context_info=>get_user_technical_name( ) }| ).
  ENDMETHOD.
ENDCLASS.
```

`get_system_time( )` is the released replacement for `sy-uzeit`.

</details>

**2. Write a check that prints "TechMart supports EST" only if the time zone `EST` exists in `I_Timezone`, using `sy-subrc`.**

<details><summary>Show answer</summary>

```abap
METHOD if_oo_adt_classrun~main.
  SELECT SINGLE FROM i_timezone
    FIELDS TimeZoneID
    WHERE TimeZoneID = 'EST'
    INTO @DATA(lv_timezone).

  IF sy-subrc = 0.
    out->write( |TechMart supports { lv_timezone }| ).
  ENDIF.
ENDMETHOD.
```

`sy-subrc` is 0 when a row was found and 4 when the result is empty.

</details>

**3. You try to create the package `ZTM_MODERN` on the trial and ADT reports that it already exists. What do you do?**

<details><summary>Show answer</summary>

Pick a two-character code, check it's unused (right-click `ZLOCAL` → Open ABAP Development Object → search `Z*<code>*`), and create `Z<code>_MODERN` instead. Use the same code in every object name for the rest of the course.

</details>

## Key Takeaways

- ADT for Eclipse is the course IDE and the exam IDE; ADT for VS Code (since Q2 2026) is an ABAP Cloud-focused alternative, and both work with the ABAP MCP server.
- The BTP ABAP trial is a shared system, set up with the "Prepare an Account for ABAP Trial" booster. Replace `TM` in every name with your own two-character code.
- In ABAP Cloud, avoid date/time `sy` fields, but `sy-subrc` and friends are fine.

## Next Lesson

Now that your environment is ready, let's learn the **modern ABAP syntax** — inline declarations, string templates, constructor operators and table expressions. We'll convert TechMart code from Classic to Modern style side by side, all inside one runnable console class.
