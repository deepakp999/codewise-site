---
title: "What's Next — Certification, New Platform Features, and Your Career"
description: "Your path after this course: the facts about SAP's C_ABAPD ABAP Cloud certification, recent ABAP platform features with their releases, ADT for VS Code, the ABAP MCP server and Joule for developers, and where modern ABAP skills are needed."
order: 25
module: "real-world-next-steps"
module_title: "Real-World Patterns & Next Steps"
tags: ["abap certification", "c_abapd", "abap cloud", "joule for developers", "abap career"]
prev_slug: "rap-extensibility"
next_slug: null
---

# What's Next — Certification, New Platform Features, and Your Career

## What You'll Learn
- The verified facts about SAP's ABAP Cloud certification (C_ABAPD) and how to prepare
- Recent ABAP platform features, with the release that brought them
- The new tooling: ADT for VS Code, the ABAP MCP server and Joule for developers
- Where modern ABAP skills are needed, and resources for the next step

Everything product-related below was checked against SAP pages on 23 December 2026. SAP changes these quickly, so check the linked page before you rely on a detail.

## What You've Built

Over 25 lessons, TechMart's Sales Order went from a classic table to a complete RAP application:

- CDS view entities with associations, compositions, annotations and access control
- A managed, draft-enabled RAP BO with validations, determinations, actions, side effects and feature control
- An unmanaged BO and a managed BO with unmanaged save around legacy data
- A custom query, an ABAP Unit test with SAP's RAP test double, and ATC checks
- A BO extension done the way another team, or SAP, would expect

That covers most of what SAP's ABAP Cloud certification tests.

## The ABAP Cloud Certification: C_ABAPD

SAP's certification page lists it as **SAP Certified – Backend Developer – ABAP Cloud (Beta Version)**, exam code **C_ABAPD** ([SAP Learning, certification page](https://learning.sap.com/certifications/sap-certified-associate-back-end-developer-abap-cloud)).

What the page said on 23 December 2026:

| Item | Detail |
|---|---|
| Format | A **system-based assessment**: you build things in a system, there are no multiple-choice questions |
| Status | Beta version of the practical exam |
| Duration | 3 hours |
| Pass mark | 67% ([certification page](https://learning.sap.com/certifications/sap-certified-associate-back-end-developer-abap-cloud)) |
| Language | English |
| Tools | Your **own** installation of Eclipse and ABAP Development Tools for Eclipse, both at the latest available release |
| Booking | Through a Learning Hub subscription that includes certification attempts; each attempt uses one |

Topic areas and weights on the same page:

- Using ABAP and Building Data Models: 61% ([certification page](https://learning.sap.com/certifications/sap-certified-associate-back-end-developer-abap-cloud))
- Designing Effective Object-Oriented Code: 21–30% ([certification page](https://learning.sap.com/certifications/sap-certified-associate-back-end-developer-abap-cloud))
- Applying Basic Techniques and Concepts: 11–20% ([certification page](https://learning.sap.com/certifications/sap-certified-associate-back-end-developer-abap-cloud))

The biggest block is data modelling and ABAP itself, not RAP. Lessons 4 to 12 of this course deserve a second pass, and so does object-oriented ABAP (Lesson 5).

### How to prepare

1. **Do SAP's own learning journey.** The certification page recommends *Acquiring Core ABAP Skills* and its practice system, plus SAP's introduction video on system-based assessments.
2. **Install Eclipse and ADT now**, at the latest release, and make sure they connect. The exam runs in your installation. Lesson 3 covers the setup.
3. **Build more BOs under time pressure.** Take a different domain (leave requests, inventory) and build the stack from table to Fiori preview in under an hour. SAP's free [RAP100 workshop](https://github.com/SAP-samples/abap-platform-rap100) is a good second exercise set.
4. **Use the generators and quick fixes.** ADT's quick fixes (Ctrl+1) create behavior pool methods and draft tables; knowing them saves time.

## Recent ABAP Platform Features

Here are concrete features SAP has shipped recently, each with its release and source.

**SAP S/4HANA 2025** (released 8 October 2025), from SAP's release overview ([SAP Community, ABAP platform in S/4HANA 2025](https://community.sap.com/t5/enterprise-resource-planning-blog-posts-by-sap/abap-platform-in-sap-s-4hana-cloud-private-edition-and-sap-s-4hana-2025/ba-p/14289979)):

- **CDS table entities** can be the persistence of managed RAP BOs **without draft**, in place of classic dictionary tables.
- **CDS updatable view entities** can wrap existing DDIC database tables.
- **Collaborative draft** lets several users work on the same draft at once (Lesson 21).
- Cross-BO associations, editable tree views, event-driven side effects, and new generators for OData UI services.
- ATC supports the clean core levels A–D with new checks (Lesson 23).

**CDS simple types** are user-defined elementary types in CDS and the successor artifacts of DDIC data elements ([ABAP Dictionary cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/26_ABAP_Dictionary.md)).

Together these move more of the data model from the ABAP Dictionary into CDS. Draft tables are still separate tables you create (Lesson 21), and table entities don't yet cover draft BOs, so check the feature list of your target release before you plan around them.

## New Tooling

### ADT for VS Code and the ABAP MCP server

In an interview published on 18 August 2026, SAP's head of the ABAP platform said ABAP development in **VS Code** became possible with a first release in Q2 2026 ([SAP News, 18 August 2026](https://news.sap.com/2026/08/with-agentic-ai-abap-takes-evolution-to-the-next-level/)):

- The first release covers the **ABAP Cloud** scope, including Fiori app development. More object types are to follow, and classic ABAP support is a goal.
- AI assistants such as **GitHub Copilot** and **Amazon Q** can be used, as part of an open IDE strategy.
- An **ABAP MCP server** (MCP is an open standard for AI agents to use tools) is available for Eclipse as of Q2 2026, so third-party AI agents can work with your ABAP system through ADT.

Eclipse ADT isn't going away: the C_ABAPD exam explicitly requires it, and it's still where the full feature set lives.

### Joule for developers, ABAP AI capabilities

SAP's name for its built-in AI help is **Joule for developers, ABAP AI capabilities**. SAP's announcement of its availability for Private Edition 2025 (S/4HANA 2025 shipped on 8 October 2025) lists these features ([SAP Community, Joule for developers expands to private cloud](https://community.sap.com/t5/technology-blog-posts-by-sap/sap-joule-for-developers-expands-to-private-cloud-accelerating-abap/ba-p/14237958)):

- inline code completion
- explanation of ABAP and CDS code
- unit test generation for ABAP and CDS
- RAP business object generation
- help for custom code migration, such as explaining ATC findings

Availability, per that post: the BTP ABAP environment and S/4HANA Cloud Public Edition, plus S/4HANA Cloud Private Edition 2025. The August 2026 interview adds that ABAP AI will extend to Private Edition releases from 2021 onward, and that SAP delivered a first **Custom Code Assistant** for code migration in Q2 2026 and a custom code management agent in June 2026.

**Licensing is changing.** In that Private Edition announcement, SAP said Joule for developers "remains free of charge" under an extended promotion. In the August 2026 interview, SAP said billing for its AI solutions is moving from users per month to **usage-based billing in AI units**; the interview doesn't name Joule for developers or give prices or a start date. Ask your SAP account team which terms apply to your contract before you plan on it.

Whatever tool generates code, you're still responsible for it. Everything in this course, from `%tky` to the save sequence, is what lets you judge whether generated RAP code is right.

## Where Modern ABAP Skills Are Needed

SAP committed to mainstream maintenance for the core applications of SAP Business Suite 7 (including SAP ERP 6.0) until the end of 2027, with optional extended maintenance until the end of 2030 ([SAP News, 4 February 2020](https://news.sap.com/2020/02/sap-s4hana-maintenance-2040-clarity-choice-sap-business-suite-7/)). Every customer still on ECC has to decide what happens to its custom code before then. That's where most demand for modern ABAP comes from. Four typical roles:

- **Migration developer.** Analyse classic code with ATC (`ABAP_CLOUD_READINESS`, clean core checks), replace unreleased APIs, wrap what must stay (Lesson 17).
- **RAP application developer.** New Fiori apps on CDS and RAP, the core of this course.
- **Extension developer.** BO extensions and BAdIs on S/4HANA Cloud (Lesson 24), or side-by-side apps on SAP Business AI Platform.
- **Architect.** Clean core governance: which level is allowed where, which ATC variants gate transports, how extensions are reviewed.

These are this course's view of the market, not SAP statistics.

## Resources

**From SAP, free:**
- [ABAP cheat sheets](https://github.com/SAP-samples/abap-cheat-sheets) (SAP-samples on GitHub), including the executable RAP examples on the `rap` branch used throughout Lessons 17 to 24
- [RAP100](https://github.com/SAP-samples/abap-platform-rap100) and [RAP630](https://github.com/SAP-samples/abap-platform-rap630) workshops
- SAP Learning journeys, starting with *Acquiring Core ABAP Skills*
- The SAP Business Accelerator Hub and the Released Objects tree in ADT for released APIs ([SAP Learning: Exploring Released APIs](https://learning.sap.com/courses/practicing-clean-core-extensibility-for-sap-s-4hana-cloud/exploring-released-apis_d80ce197-097e-4e7b-8696-b960738089c7))
- The ABAP Keyword Documentation and the RAP development guide on SAP Help Portal

**On Codewise:** the ABAP Classic course, if you want to revisit the foundations this course built on.

## Key Takeaways

- The certification is **C_ABAPD** (beta, system-based, 3 hours, English, in your own Eclipse with ADT). Data modelling and ABAP carry the most weight.
- Recent platform features (table entities, updatable view entities, collaborative draft, simple types) each have a release; check yours.
- ADT for VS Code and the ABAP MCP server open ABAP to more tools; Joule for developers adds AI help, and its licensing is moving to AI units.
- Demand is driven by custom code that has to move before ECC maintenance ends.

## Thank You

You've finished the ABAP Modern course. You went from SE80, function modules and dynpros to CDS, RAP, draft, tests and extensions. Build a second app on your own, sit the exam when you're ready, and come back to this course when a lesson's topic turns up at work.
