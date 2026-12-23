---
title: "Why Modern ABAP? Classic vs Cloud Development Explained"
description: "Understand why SAP moved from Classic ABAP to ABAP Cloud, what changed, and why every ABAP developer needs to learn the modern stack."
order: 1
module: "modern-abap-landscape"
module_title: "The Modern ABAP Landscape"
tags: ["abap modern", "abap cloud", "classic vs modern abap", "s4hana", "clean core"]
prev_slug: null
next_slug: "abap-cloud-development-model"
---

# Why Modern ABAP? Classic vs Cloud Development Explained

## What You'll Learn
- Why SAP created a new development model
- What "ABAP Cloud" and "clean core" actually mean
- The key differences between Classic ABAP and Modern ABAP
- What happens to your existing Classic ABAP skills
- The TechMart migration story that drives this entire course

## The World Changed — And ABAP Changed With It

If you've completed the ABAP Classic course, you know how to write reports, build function modules, create DDIC objects, and use Open SQL. Those skills got you through decades of SAP R/3 and ECC projects.

Then SAP released S/4HANA. Then S/4HANA Cloud. And the rules changed.

Here's what happened at TechMart — the fictional company we've been working with since the Classic course. TechMart's CIO sends this email to the development team:

```text
Subject: S/4HANA Cloud Migration — What This Means for Development

Team,

We are moving to SAP S/4HANA Cloud Public Edition. For development this means:

1. No SAP GUI development (SE80, SE38, SE11). We work in ABAP development
   tools (ADT), in Eclipse or VS Code.
2. No reports, dynpros or selection screens. Code lives in classes.
   Function modules are no longer our main tool: we call released APIs,
   and remote function modules in other systems through RFC.
3. Only "released APIs" can be used. No direct access to SAP's own tables.
4. New apps are built with CDS view entities and the RAP framework.
5. SAP Fiori replaces SAP GUI as the user interface.

If you're thinking "my old skills are useless" — they're not. ABAP is still
ABAP. But HOW you write it changes significantly.

Please prioritize upskilling.

— CIO, TechMart
```

This course is your response to that email.

## What Exactly Changed?

Here's what you knew from Classic ABAP and what replaces it in ABAP Cloud:

| Classic ABAP (previous course) | Modern ABAP (this course) |
|---|---|
| DDIC views in SE11 for joining tables | **CDS view entities**, written in ADT, with annotations, associations and compositions (Lessons 6–12) |
| Function modules and BAPIs as the reuse and integration layer | **RAP business objects** with built-in create, update, delete, draft, validations and actions (Lessons 13–22); classes and released APIs for reuse |
| Reports, selection screens, module pools | **SAP Fiori elements** apps built on CDS + RAP; console classes for quick tests |
| SE80 / SAP GUI | **ADT** in Eclipse, or ADT for VS Code (Lesson 3) |
| `AUTHORITY-CHECK` scattered through code | **CDS access control (DCL)** for read access, RAP authorization for changes (Lessons 12, 22) |
| Manual testing in the GUI | **ABAP Unit** with RAP test doubles (Lesson 23) |

The language is still ABAP. The database still has tables. The logic is still SELECT, LOOP and IF. What changes is the **architecture** around it.

## Why Did SAP Do This?

Three reasons, and they all matter.

**1. Cloud requires upgrade safety.** SAP upgrades its cloud systems on its own schedule, not yours. [SAP S/4HANA Cloud Public Edition gets two major releases a year, in February and August](https://learning.sap.com/courses/implementing-sap-s-4hana-cloud-public-edition/navigating-release-upgrades), with smaller feature deliveries in between. The [SAP BTP ABAP environment releases quarterly](https://pages.community.sap.com/topics/btp-abap-environment/faq) (February, May, August, November). If your custom code touches SAP internal tables or undocumented APIs, any of those upgrades can break it. ABAP Cloud restricts you to **released APIs**, which SAP keeps stable from release to release.

**2. Fiori needs a different backend.** Dynpro screens run in SAP GUI. Fiori apps run in the browser and talk to the backend through OData services. With CDS and RAP, you describe the data and the behavior, and the framework provides the OData service — you don't hand-code the service layer.

**3. SAP HANA changes how you think about data.** The old habit was "pull data into ABAP, then process it in loops." On HANA, you push the work to the database. CDS views run on the database, so less data has to travel to the application server (Lesson 6 shows how).

## The Clean Core Idea

You'll hear "clean core" everywhere. The idea: **don't modify SAP's standard code; extend it through stable, documented interfaces.**

Think of it like renting an apartment:
- **Classic ABAP** = you owned the house. You knocked down walls and rewired things. When the landlord (SAP) renovated, everything you built got in the way.
- **Clean core** = you rent. You furnish the place however you like (extensions), but you don't knock down walls (modifications). When the landlord renovates, your furniture survives.

SAP measures this with **clean core levels A to D**, which [replaced the earlier three-tier model in August 2025](https://news.sap.com/2025/08/extend-sap-s4hana-cloud-right-way-clean-clear/). Level A means only released APIs; level D means modifications and other techniques SAP doesn't recommend. Lesson 2 covers the levels in detail.

In practice, clean core means:
- Use only released SAP APIs (the compiler and the ABAP Test Cockpit check this)
- Build extensions with CDS and RAP, not modifications
- Use released BAdIs and extension points, not implicit enhancements
- Automate tests with ABAP Unit

## What Happens to Your Classic ABAP Skills?

Most of what you learned transfers directly.

| Classic Skill | Still Useful? | How It Maps |
|---|---|---|
| Data types (C, I, N, STRING, etc.) | Yes | Same types; inline declarations are more common |
| Internal tables | Yes | Same concept, plus expressions (VALUE, FOR, REDUCE) |
| Open SQL (SELECT, INSERT, etc.) | Yes | Now called "ABAP SQL"; host variables need `@` |
| OOP (classes, interfaces) | Critical | RAP behavior is implemented in classes |
| ABAP Debugger | Yes | Works in ADT |
| ALV reporting | Partially | Fiori elements list reports replace it for new apps |
| Function modules | Partially | Still everywhere in classic systems; in ABAP Cloud you call released ones, or remote ones through RFC |
| Dynpros / selection screens | No | Replaced by Fiori apps |
| SE80 / SAP GUI development | No | Replaced by ADT |

The bottom line: **your ABAP logic skills transfer. Your tooling and architecture knowledge needs updating.**

## Common Misconceptions

- **"I'll just keep using SE80."** ABAP Cloud objects — CDS view entities, behavior definitions, service definitions — are built in ADT. On SAP BTP and Public Edition there is no SAP GUI development at all.
- **"Classic ABAP is dead."** No. Existing SAP systems run large amounts of classic custom code, and on S/4HANA Private Edition and on-premise it remains supported. But on SAP BTP and S/4HANA Cloud Public Edition, [ABAP Cloud is mandatory](https://pages.community.sap.com/topics/abap/abap-cloud-faq), and SAP recommends it for new code everywhere else.
- **"I need to learn a new language."** No. The syntax is more expressive, but the core logic is the same. If you can write a LOOP and a SELECT, you can learn CDS and RAP.
- **"RAP is just another framework SAP will replace."** RAP is SAP's programming model for ABAP Cloud. CDS itself has evolved: the original DDIC-based CDS views are now [labelled obsolete in SAP's documentation](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/33_ABAP_Release_News.md) and superseded by CDS view entities, which is what this course uses. SAP keeps adding tooling around this stack, including AI assistance (Joule for developers) and ADT for VS Code — see Lessons 3 and 25.

## Key Takeaways

- SAP moved to ABAP Cloud because frequent cloud upgrades, Fiori and HANA need an architecture built on stable, released interfaces.
- Clean core is now measured in levels A–D; everything in this course is level A.
- Your ABAP logic skills transfer. The tools (ADT), the data layer (CDS) and the application framework (RAP) are what's new.

## Next Lesson

In Lesson 2, we'll look at the **ABAP Cloud development model** in detail: what released APIs and release contracts are, how the compiler and the ABAP Test Cockpit enforce the rules, and the exact boundaries of what you can and can't do. This is the rulebook for everything that follows.
