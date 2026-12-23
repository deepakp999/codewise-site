---
title: "Navigating SAP GUI and Transaction Codes"
description: "Learn how to use SAP GUI, essential transaction codes for ABAP development, and navigate the SAP system like a professional."
order: 3
module: "sap-orientation"
module_title: "SAP & ABAP Orientation"
tags: ["abap", "sap gui", "transaction codes", "se38", "se80", "beginner"]
prev_slug: "sap-system-landscape"
next_slug: "first-abap-program"
---

# Navigating SAP GUI and Transaction Codes

## What You'll Learn
- How to use the SAP GUI interface (it's not as scary as it looks)
- The transaction codes every ABAP developer uses daily
- How to navigate, search, and find things in SAP
- Keyboard shortcuts that save hours over a career

## Your First Look at SAP GUI

SAP GUI is a desktop program your company installs for you; on Windows, SAP GUI for Windows 8.00 is the oldest release that SAP's [ABAP Development Tools](https://tools.hana.ondemand.com/) still list as supported. Your company's IT team decides which release you get.

When you first open SAP GUI, it looks nothing like VS Code or PyCharm. There's no file tree, no terminal, no tabs. Instead, you see a single screen with a command field at the top and a menu bar.

This is intentional. SAP GUI was designed in the 1990s for business users, not developers. It uses a **transaction-based** model — instead of opening files, you type a transaction code (t-code) in the command field and press Enter to go somewhere.

Think of t-codes like URLs. Just as `github.com/settings` takes you to your GitHub settings, typing `SE38` in the command field takes you to the ABAP editor.

## The Command Field

The command field is the white input box at the top-left of every SAP screen. This is your primary navigation tool.

```
┌─────────────────────────────────────────────────┐
│ [SE38          ] ← Type t-code here, press Enter │
├─────────────────────────────────────────────────┤
│                                                 │
│              (Current screen content)            │
│                                                 │
└─────────────────────────────────────────────────┘
```

### Command Field Entries

From SAP's own [SAP GUI training unit](https://learning.sap.com/courses/technical-implementation-and-operation-i-of-sap-s-4hana-and-sap-business-suite/describing-sap-gui-functions-help-and-personalization):

```
SE38        → Start SE38 (works only from the SAP Easy Access start screen)
/n          → Cancel the current transaction
/nSE38      → Start SE38 from inside another transaction (cancels the current one)
/o          → Show an overview of your sessions
/oSE38      → Start SE38 in a new session (keeps the current one)
/i          → Delete (close) the session you're in
/nEND       → Log off, with a confirmation dialog
/nEX        → Log off without a confirmation dialog (unsaved data is lost)
```

The `/n` and `/o` prefixes are the ones you'll use all day. Pressing F4 in the command field lists your last 15 entries.

## The Transaction Codes You Need

As an ABAP developer, you'll use these constantly:

### Development Tools

```
SE38    ABAP Editor           Write and edit ABAP programs
SE80    Object Navigator      All-in-one development workbench (browser-like)
SE24    Class Builder         Create and edit ABAP classes (OOP)
SE37    Function Builder      Create and edit function modules
SE11    Data Dictionary       Tables, data elements, domains, structures
SE16    Data Browser          View table contents (read-only)
SE16N   General Table Display Extended table viewer with more filter options
```

### Debugging, Performance & Testing

```
SAT     Runtime Analysis      Performance profiling (successor of SE30)
ST05    Performance Trace     SQL trace: which database statements ran, how long
ST22    ABAP Dump Analysis    View runtime errors (short dumps)
SM21    System Log            System-level error messages
```

Older guides still say **SE30**. SAP introduced SAT as its [successor in NetWeaver 7.0 EhP2](https://community.sap.com/t5/application-development-and-automation-blog-posts/next-generation-abap-runtime-analysis-sat-introduction/ba-p/12898385), so use SAT on any current system. In Eclipse ADT, the ABAP profiler ([SAP's performance notes](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/32_Performance_Notes.md) point to it) does the same job.

### Transport & Deployment

```
SE09    Transport Organizer   Manage your transport requests
SE10    Transport Organizer   Same as SE09 (different view)
STMS    Transport Management  System-wide transport overview (usually Basis)
```

### Useful Utilities

```
SE93    Transaction Maintenance  Create custom transaction codes
SM36    Job Scheduling           Schedule background jobs
SM37    Job Overview             Monitor background jobs
```

You don't need to memorize all of these now. Bookmark this page and come back to it.

## SE38 — The ABAP Editor (Your Home)

SE38 is where you'll spend most of your time. Let's walk through it:

1. Type `SE38` in the command field and press Enter
2. You see a simple screen asking for a program name
3. Type a program name (e.g., `Z_MY_PROGRAM`)
4. Click "Create" or press F5

The editor opens with:
- **Source code area** — where you write ABAP code
- **Toolbar** — buttons for check (syntax), activate (compile), test (run)
- **Status bar** — bottom of screen, shows messages and system info

### Key Buttons in SE38

```
Check          (Ctrl+F2)  → Syntax check: finds errors before running
Activate       (Ctrl+F3)  → Generate the active version, so it can run
Execute        (F8)       → Run the program
Pretty Printer (Shift+F1) → Format the source (indentation, keyword case)
```

The keyword case Pretty Printer uses (upper, lower) is a user setting in the editor.

**Important:** In ABAP, you must **activate** (compile) your program before you can run it. Unlike Python, where you just run the file, ABAP requires an explicit compilation step. If you make changes and forget to activate, you'll run the old version.

## SE80 — The Object Navigator (The Big Picture)

SE80 is like VS Code's file explorer — it shows you a tree view of all objects in a package (SAP's version of a folder/project).

```
Package Z_MY_PACKAGE
├── Programs
│   ├── Z_SALES_REPORT
│   └── Z_CUSTOMER_CLEANUP
├── Function Groups
│   └── Z_HELPER_FUNCTIONS
├── Classes
│   └── ZCL_ORDER_PROCESSOR
├── Dictionary Objects
│   ├── ZCUSTOMERS (Table)
│   └── ZORDERS (Table)
└── Includes
    └── Z_COMMON_DEFINITIONS
```

SE80 is a better starting point than SE38 once you have multiple objects. You can browse, edit, create, and test everything from one screen.

## SE11 — The Data Dictionary

SE11 is where database tables, data types, and structures are defined. You'll use it to:

- View the structure of SAP standard tables (what columns does the customer table have?)
- Create custom tables for your programs
- Define reusable data types

```
Type SE11 → Enter table name (e.g., KNA1) → Click "Display"
```

KNA1 is SAP's customer master table. You'll see all its fields — customer number, name, address, country, etc. Understanding SAP's standard tables is a core skill for ABAP developers. In S/4HANA, customers are created and changed as business partners in [transaction BP](https://blogs.sap.com/2018/01/18/business-partner-approach-in-sap-s4hana/), but the customer data is still stored in KNA1, so reading it works the same way.

## SE16 / SE16N — View Table Data

Want to see what's actually in a table? SE16 lets you browse data:

```
Type SE16N → Enter table name → Execute (F8)
```

You can filter by specific fields, limit the number of records, and export data to a spreadsheet. This is invaluable for debugging — "What data is actually in the VBAK (sales order header) table for order 12345?"

## Keyboard Shortcuts

SAP GUI uses function keys heavily:

```
F1             Help for the current field (or, in the editor, the keyword under the cursor)
F3             Back to the previous screen
F4             Value help: valid values for an input field
F8             Execute / run
Ctrl+F2        Check (syntax check)
Ctrl+F3        Activate
Shift+F1       Pretty Printer (format the source)
Ctrl+<         Comment out the selected lines
Ctrl+>         Remove the comment from the selected lines
Ctrl+F         Find / replace
```

The editor keys for check, activate, Pretty Printer, comments and find are the same in Eclipse ADT; SAP lists them in its [ADT keyboard shortcuts](https://help.sap.com/doc/saphelp_nw75/7.5.5/en-US/4e/c299d16e391014adc9fffe4e204223/content.htm), and its [page on ABAP comments](https://help.sap.com/doc/saphelp_nw751abap/7.51.0/de-DE/8b/fff0210d7e46e081d3270f5daf7fab/content.htm) describes Ctrl+< and Ctrl+>. In ADT, F3 opens the source of the object under the cursor instead of going back.

F5 is "Create" on the SE38 start screen only; it isn't a general shortcut.

### The F4 Key — Your Best Friend

F4 (value help) works on almost every input field. If you don't know what values are valid, press F4 and SAP shows a searchable list of options: table names, program names, data types, plants and so on. The one exception is the command field, where F4 lists your last 15 entries instead.

## Sessions — SAP's Version of Tabs

SAP GUI doesn't have tabs like a browser. Instead, it has **sessions**: separate windows within the same logon. The maximum number of sessions per logon is a system setting maintained by the Basis team.

```
/oSE38     → Opens SE38 in a new session (new window)
/o         → Lists your sessions
/i         → Closes the current session
```

A typical working setup: Session 1 for your ABAP editor, Session 2 for debugging, Session 3 for viewing table data.

## Favorites — Bookmark Your T-Codes

You can add frequently used t-codes to your Favorites menu on the SAP Easy Access screen:

1. Choose **Favorites → Add** (or right-click **Favorites** and insert a transaction)
2. Type the t-code (e.g., SE38)
3. It appears in your Favorites list for quick access

Favorites are stored in the SAP system per user, so each system you log on to has its own list.

After a week, your Favorites will contain SE38, SE80, SE11, SE16N, SE37, SE24, SE09 — and you'll rarely use the menu system again.

## Common Mistakes

- **Not using the `/n` prefix.** A bare `SE38` only works from the SAP Easy Access start screen. From inside another transaction, use `/nSE38`: it ends the current transaction and starts the new one.
- **Forgetting to activate after changes.** You can save your code (Ctrl+S) without activating it. Saving stores the source code, but the program won't run with the new changes until you activate (Ctrl+F3). "I changed the code but it's still doing the old thing" — you forgot to activate.
- **Trying to navigate SAP like a web browser.** There's no "back" button that works like a browser. F3 goes back one screen. But if you've navigated through 5 screens, you often need to exit the whole transaction (/n) and start over. This is normal.

## Practice

Do these on a classic system (Lesson 5). Each takes a minute.

**1. You're in SE16N looking at table data and want to open the ABAP Editor without losing your SE16N screen. What do you type?**

<details><summary>Show answer</summary>

`/oSE38`. It opens SE38 in a new session and leaves SE16N where it is. `/nSE38` would end the SE16N transaction.

</details>

**2. In SE11, display table `KNA1` and find the field that holds the customer's country key. Then, without leaving SE11 open in this session, look at three rows of KNA1 data.**

<details><summary>Show answer</summary>

In SE11, choose **Database table**, enter `KNA1` and choose **Display**; the country key is field `LAND1`. Then type `/nSE16N`, enter `KNA1`, set the maximum number of hits to 3 and press F8.

</details>

**3. In SE38, you've marked five lines of code and want to comment them out, then undo that. Which keys do you press?**

<details><summary>Show answer</summary>

Ctrl+< comments out the marked lines (each gets a `*` in column 1); Ctrl+> removes the comments again.

</details>

## Key Takeaways

- SAP GUI uses transaction codes (t-codes) for navigation — type them in the command field.
- SE38 (ABAP Editor), SE80 (Object Navigator), SE11 (ABAP Dictionary), and SE16N (table display) are your four most-used t-codes. Use SAT, not the old SE30, for runtime analysis.
- Use `/nXXXX` to navigate in the same window, `/oXXXX` to open a new session.
- Always activate (Ctrl+F3) after making code changes — save alone isn't enough.
- F4 (value help) is available on almost every input field — use it when you're unsure what to enter.
- Set up your Favorites menu in the first week — it saves hundreds of mouse clicks.

## Next Lesson

You can navigate SAP. Time to write code. In **Lesson 4: Your First ABAP Program**, we'll create a program in SE38, understand the REPORT statement, learn how WRITE produces output, and run our first ABAP application.
