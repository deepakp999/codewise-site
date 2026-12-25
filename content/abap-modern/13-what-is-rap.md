---
title: "What Is RAP? The ABAP RESTful Application Programming Model"
description: "Understand the RAP architecture: data model, behavior and service layers, managed and unmanaged implementations, read-only queries, and every artifact TechMart's Sales Order app will need."
order: 13
module: "rap-fundamentals"
module_title: "RAP Fundamentals"
tags: ["rap", "abap rap", "restful application programming", "managed", "business object"]
prev_slug: "cds-access-control"
next_slug: "rap-managed-bo"
---

# What Is RAP? The Big Picture

## What You'll Learn
- What problem RAP solves and where it runs
- The three layers: data model, behavior, service
- Managed vs unmanaged implementations, and read-only queries
- The interaction phase and the save sequence, in one picture
- Every artifact of TechMart's Sales Order app, with the names used in Lessons 14 to 24

## The Problem RAP Solves

The CDS views from Module 2 describe TechMart's data well, but a view only reads. Users also need to create an order, change its status, add items, and get a clear error when something is wrong.

In classic ABAP that meant BAPIs or function modules for the updates, lock objects, update tasks, dynpro or Web Dynpro screens, and an OData service built by hand in SAP Gateway. Each application solved locking, authorization, error messages and transaction handling slightly differently.

The ABAP RESTful Application Programming Model (RAP) standardises all of that. You declare *what* a business object can do: which operations, which fields are read-only, which checks run on save. The RAP runtime handles *how*: the transactional buffer, locking, ETags, draft, the OData protocol. You write ABAP only for business logic.

SAP describes RAP as its long-term strategic model for transactional Fiori apps, Web APIs and local APIs. It is available in SAP BTP ABAP environment, SAP S/4HANA Cloud Public Edition, and in Private Edition and on-premise SAP S/4HANA since release 1909 ([SAP RAP100 workshop](https://github.com/SAP-samples/abap-platform-rap100/blob/main/README.md)).

## The Three Layers

```
┌──────────────────────────────────────────────┐
│ SERVICE                                      │
│ Service definition: which entities           │
│ Service binding: which protocol              │
│   (OData V2/V4, UI or Web API)               │
├──────────────────────────────────────────────┤
│ BEHAVIOR                                     │
│ Behavior definition (BDEF): operations,      │
│   field control, validations, actions        │
│ Behavior pool (ABAP class): the logic        │
├──────────────────────────────────────────────┤
│ DATA MODEL                                   │
│ CDS view entities: root + children           │
│ (composition tree), projections              │
└──────────────────────────────────────────────┘
```

You built most of the data-model layer in Lessons 9 to 12. Lesson 14 adds behavior; Lesson 15 adds the service.

A RAP **business object (BO)** is one composition tree plus its behavior: for TechMart, the `SalesOrder` root and its `SalesOrderItem` children. The BO is consumed in two ways: from outside through OData, and from ABAP code through EML, the Entity Manipulation Language (Lesson 16).

## Implementation Types

The first line of a behavior definition decides who does the database work.

**Managed.** The RAP runtime provides the transactional buffer and the save: create, update and delete work out of the box, and so do locking, ETag handling and draft. You add business logic: validations, determinations, actions, authorization. This is the usual choice for new applications, and TechMart's Sales Order uses it.

```
You declare:  create; update; delete; validation validateCustomer ...
RAP does:     buffer, INSERT/UPDATE/DELETE, locks, draft tables
You write:    the validation, determination and action methods
```

**Managed with additional or unmanaged save.** As managed, but you take over (or add to) the final save, for example to write a change log or call existing persistence code. Lesson 17 covers it.

**Unmanaged.** You implement every operation yourself, including the transactional buffer, locking and the save methods of a saver class. RAP still provides the OData protocol and orchestrates the phases. This suits wrapping existing application logic that already owns its buffer and persistence (Lesson 17).

**Read-only queries.** Not every service changes data. A projection without behavior gives a read-only service on CDS data. When the data isn't in CDS at all, for example from an HTTP API, a **custom entity** with a query implementation class supplies it (Lesson 18).

## Two Phases of a Transaction

Every RAP request runs in two phases:

```
Interaction phase                       Save sequence
───────────────────────────────         ──────────────────────────────
create / update / delete / actions  →   finalize (determinations on save)
held in the transactional buffer        check_before_save (validations)
locks taken, draft written              save → database, COMMIT
```

If a validation fails in the early part of the save, nothing is written and the transaction returns to the interaction phase, so the user can fix the data. In a Fiori app the OData request triggers the commit. In your own ABAP code it's `COMMIT ENTITIES` (Lesson 16). Inside behavior methods you never commit yourself. SAP's [EML cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/08_EML_ABAP_for_RAP.md) describes each saver method of the save sequence.

## The Artifact Map

Every object of TechMart's Sales Order app, with the lesson that creates it. On the shared trial, replace `TM` in every name with your two-character code (Lesson 3).

| Layer | Object | Name | Lesson |
|---|---|---|---|
| Data | Tables | `ztm_customer`, `ztm_salesorder` (admin columns added in 9), `ztm_soitem` | 7, 9 |
| Data | Reference view | `ZI_TM_Customer` | 7 |
| Data | Interface views (root, child) | `ZI_TM_SalesOrder` (first version in 7), `ZI_TM_SalesOrderItem` | 10 |
| Data | Projection views | `ZC_TM_SalesOrder`, `ZC_TM_SalesOrderItem` | 10 |
| Data | Access controls | `ZI_TM_SalesOrder`, `ZC_TM_SalesOrder`, ... | 12 |
| Behavior | Behavior definition | `ZI_TM_SalesOrder` | 14 |
| Behavior | Draft tables | `ztm_so_d`, `ztm_soi_d` | 14 |
| Behavior | Behavior pool | `zbp_i_tm_salesorder` | 14 |
| Behavior | Behavior projection | `ZC_TM_SalesOrder` | 14 |
| Service | Metadata extensions (UI annotations) | `ZC_TM_SalesOrder`, `ZC_TM_SalesOrderItem` | 15 |
| Service | Service definition | `ZUI_TM_SALESORDER` | 15 |
| Service | Service binding (OData V4 UI) | `ZUI_TM_SALESORDER_O4` | 15 |

The service names follow SAP's convention of a `UI_` prefix and an `_O4` or `_O2` suffix ([SAP Learning: OData UI services](https://learning.sap.com/courses/building-transactional-apps-with-the-abap-restful-application-programming-model/defining-an-odata-ui-service)). For the CDS views this course keeps the `ZI_`/`ZC_` prefixes from Lesson 6; SAP's newer guidance often uses `R_` for the base BO view instead, as in its RAP100 workshop.

That looks like a lot, but each object is small, and ADT generates the draft tables, the behavior pool skeleton and the service binding from a few clicks. ADT also has a wizard that generates the whole stack from a table, which is worth trying *after* you've built one by hand.

## How It Connects to What You Know

| Already learned | Role in RAP |
|---|---|
| View entities (L06) | Entities of the BO |
| Associations (L07) | Navigation and value helps |
| Annotations (L08) | Fiori elements UI (metadata extensions) |
| Compositions (L10) | The BO's tree: root and children |
| Access control (L12) | Which rows a user may read |
| OOP (L05) | Behavior pool and handler classes |
| Modern syntax (L04) | All implementation code, EML |

## Misconceptions Worth Clearing Up

- **"RAP replaces ABAP."** RAP is a programming model on top of ABAP. The logic is still ABAP in classes.
- **"Unmanaged is the advanced version."** Unmanaged is for wrapping existing logic. Managed is the default for new code.
- **"The projection layer is optional decoration."** It is where each app chooses its fields and operations; one base BO can serve several apps through several projections.
- **"Fiori is the only consumer."** The same BO serves Web APIs and ABAP code through EML.

## Next Lesson

In Lesson 14 we **build TechMart's Sales Order BO**: the behavior definition with draft and strict mode, the behavior pool, and the behavior projection, on top of the views from Lesson 10.
