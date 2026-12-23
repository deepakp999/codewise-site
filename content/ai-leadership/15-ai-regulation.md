---
title: "AI Regulation — EU AI Act, US Policy, and the Rest of the World"
description: "A dated, plain-language guide to AI regulation for leaders: the EU AI Act after the Digital Omnibus, US federal and state rules, India, China, South Korea and the UK, and the standards that make compliance practical."
order: 15
module: "ai-governance"
module_title: "AI Governance, Risk, and Ethics"
tags: ["eu ai act", "ai regulation", "compliance", "ai policy", "ai law"]
prev_slug: "responsible-ai"
next_slug: "shadow-ai"
---

# AI Regulation — EU AI Act, US Policy, and the Rest of the World

> **Law as of 23 December 2026.** AI rules change fast, so this lesson is reviewed every six months. It explains the landscape for leaders; it is not legal advice for your situation.

## What You'll Learn
- The EU AI Act's risk tiers, its banned practices, and its timeline as amended by the Digital Omnibus
- What US federal policy can and can't do, and which state laws create real duties
- How India, China, South Korea and the UK approach AI, in one table
- Which standards turn regulation into a workable management system — applied to Meridian's resume screener

## The Meridian Story

Elena (General Counsel) opened her briefing with one slide: Meridian's three regions — the US, the EU and India — and one AI system that touches all of them, HR's resume screening tool.

"We don't build AI models," she said, "but the EU AI Act regulates *deployers*, not just builders. In the US, the obligations come from states and sector regulators. India has its own labeling rules. So the question isn't whether regulation applies to us. It's which rules, from which date, for which system."

David (CFO) asked: "What's the deadline, and what does it take to be ready?" Her answer is the worked example at the end.

## The EU AI Act

### Who it covers

The Act applies to **providers** (who develop an AI system or put it on the market) and **deployers** (organizations using one under their authority). It also reaches companies outside the EU: a provider or deployer based in the US or India is covered where the system's output is used in the EU ([Article 2(1)(c)](https://artificialintelligenceact.eu/article/2/)).

### The four risk tiers

Classification depends on the **use case**, not the technology: the same model is minimal risk summarizing meetings and high risk ranking job applicants.

**1. Prohibited practices.** Banned since 2 February 2025 under [Article 5](https://artificialintelligenceact.eu/article/5/):
- **Social scoring** that leads to unjustified or disproportionate detrimental treatment. The ban names no type of actor, so it covers private companies as well as governments.
- **Emotion recognition in the workplace and in education**, except for medical or safety reasons. The Commission's guidelines extend "workplace" to [candidates in a recruitment cycle](https://www.lewissilkin.com/insights/2025/02/17/understanding-the-eu-ai-acts-prohibited-practices-key-workplace-and-advertising-102k011), not only employees. Detecting physical states such as fatigue is not emotion recognition.
- **Real-time remote biometric identification in public spaces for law enforcement**, with narrow exceptions (specific victims, imminent threats, suspects of serious crimes) — not a general ban on biometrics.
- **Untargeted scraping** of facial images from the internet or CCTV to build recognition databases.
- **Biometric categorization** to infer sensitive traits such as race, political opinions or sexual orientation.
- **Predicting criminal behavior based solely on profiling** or personality traits.
- **Manipulative techniques**, or exploiting vulnerabilities such as age or disability, that cause significant harm.
- **New from 2 December 2026:** AI systems that generate non-consensual intimate images of identifiable people ("nudifier" apps) or child sexual abuse material ([Steptoe, July 2026](https://www.steptoe.com/en/news-publications/steptechtoe-blog/eu-ai-act-amendments-enter-into-force.html)).

**2. High risk.** Annex III uses — employment (recruiting, promotion, termination, monitoring), creditworthiness, education, essential services, critical infrastructure — plus AI that is a safety component of products already regulated by EU law (Annex I, e.g. machinery, medical devices). Providers need risk management, documentation, conformity assessment and registration; deployers have their own duties (see the worked example).

**3. Transparency (Article 50).** From 2 August 2026, people must be told when they are dealing with an AI system, deepfakes must be disclosed, and generative AI providers must mark outputs in a machine-readable way. Emotion recognition used *outside* work and education is not banned, but people exposed to it must be informed.

**4. Minimal risk.** Spam filters, demand forecasting, inventory optimization, most internal productivity tools. No specific duties beyond AI literacy.

### The timeline, with the Digital Omnibus changes

Dates come from the Commission's [AI Act Service Desk timeline](https://ai-act-service-desk.ec.europa.eu/en/ai-act/eu-ai-act-implementation-timeline), which already reflects the Omnibus.

| Date | What applies | Status |
|---|---|---|
| 1 Aug 2024 | AI Act enters into force | Done |
| 2 Feb 2025 | Article 5 bans; Article 4 AI-literacy duty | In force |
| 2 Aug 2025 | Duties for general-purpose AI (GPAI) model providers; national authorities and penalty rules | In force |
| 2 Aug 2026 | Most remaining rules, including Article 50 transparency; enforcement begins | In force |
| 2 Dec 2026 | New bans on nudifier and CSAM generators; grace period ends for marking synthetic content from systems already on the market | Applies now |
| 2 Aug 2027 | At least one AI regulatory sandbox per Member State | Coming |
| **2 Dec 2027** | **Annex III high-risk rules** (hiring, credit, education…), moved from 2 Aug 2026 | Coming |
| **2 Aug 2028** | **Annex I high-risk rules** (AI embedded in regulated products) | Coming |

### What changed in 2026: the Digital Omnibus

The Digital Omnibus on AI is now law as **Regulation (EU) 2026/1744** ([EUR-Lex](https://eur-lex.europa.eu/eli/reg/2026/1744/oj?locale=en)), published in the Official Journal on 24 July and in force since **27 July 2026** ([Lewis Silkin, July 2026](https://www.lewissilkin.com/insights/2026/07/27/the-digital-omnibus-on-ai-enters-into-force-today-102nedo)). The changes that matter most to leaders:

- **High-risk deadlines moved** and **new Article 5 bans** added (dates in the table above) ([Orrick, July 2026](https://www.orrick.com/en/Insights/2026/07/EU-AI-Act-Update-Digital-Omnibus-Finalizes-8-Compliance-Changes)).
- **AI literacy softened:** providers and deployers must take measures supporting staff AI literacy, with no specific level required; the Commission and Member States must support those efforts ([Steptoe, July 2026](https://www.steptoe.com/en/news-publications/steptechtoe-blog/eu-ai-act-amendments-enter-into-force.html)).
- **Short grace period** for marking AI-generated content: generative systems already on the market before 2 August 2026 had until 2 December 2026 ([Law & Technology](https://lawandtechnology.eu/en/digital-omnibus-on-ai-official-journal-regulation-2026-1744/)).
- **SME relief extended to small mid-caps** (under 750 employees and turnover up to €150 million or balance sheet up to €129 million) ([Orrick](https://www.orrick.com/en/Insights/2026/07/EU-AI-Act-Update-Digital-Omnibus-Finalizes-8-Compliance-Changes)).
- **More AI Office powers** over AI built on a provider's own GPAI model and AI inside very large online platforms and search engines ([Orrick](https://www.orrick.com/en/Insights/2026/07/EU-AI-Act-Update-Digital-Omnibus-Finalizes-8-Compliance-Changes)).

Unchanged: the 2025 bans and GPAI obligations.

### General-purpose AI: what it means if you buy rather than build

Since 2 August 2025, providers of GPAI models (the large models behind assistants and copilots) must keep technical documentation, inform companies building on them, have a copyright policy and publish a training-content summary ([Article 53](https://artificialintelligenceact.eu/article/53/)). Models trained with more than 10^25 FLOP are presumed to carry systemic risk and face extra safety duties ([Commission GPAI Q&A](https://digital-strategy.ec.europa.eu/en/faqs/general-purpose-ai-models-ai-act-questions-answers)). A voluntary [GPAI Code of Practice](https://digital-strategy.ec.europa.eu/en/news/general-purpose-ai-code-practice-now-available) (10 July 2025) gives providers one way to show compliance.

For most enterprises these are the vendor's duties: ask for the documentation and keep it on file. Substantially modifying a model can make you a provider for that change.

### AI literacy and penalties

Since 2 February 2025, providers and deployers must support AI literacy among staff who operate AI systems. After the Omnibus there is no set level or certification, but you should be able to show what training you provide — Lesson 17 ([AI talent strategy](/ai-leadership/ai-talent-strategy)) covers how.

Fines for banned practices reach €35 million or 7% of worldwide turnover; most other breaches, including deployer and transparency duties, reach €15 million or 3%, and SMEs pay the lower of the two figures ([Article 99](https://artificialintelligenceact.eu/article/99/)).

## The United States

### Federal: pre-emption pressure, not compliance duties

- **EO 14179 (23 January 2025)** treats the Biden-era safety order (EO 14110) as revoked and directs agencies to unwind actions taken under it ([Federal Register](https://www.govinfo.gov/content/pkg/FR-2025-01-31/html/2025-02172.htm)).
- **EO 14365 (11 December 2025)** sets up a DOJ AI Litigation Task Force to challenge state AI laws, asks Commerce to list "onerous" state laws, ties remaining BEAD broadband funds to states not having them, asks the FCC and FTC to act, and calls for legislation to pre-empt state laws — with carve-outs for child safety, data-center infrastructure and state procurement ([Federal Register](https://www.federalregister.gov/documents/2025/12/16/2025-23092/ensuring-a-national-policy-framework-for-artificial-intelligence)).

**What EO 14365 can't do:** it puts no duties on companies that use AI, and an executive order cannot itself override state law — only Congress or the courts can ([Baker Botts via Legal 500](https://www.legal500.com/intelligence/united-states/technology/us-artificial-intelligence-law-update-navigating-the-evolving-state-and-federal-regulatory-landscape)). As of mid-December 2026 Congress had passed no pre-emption statute; the FRONTIER Act (H.R. 9925) is pending ([Vals AI, 17 Dec 2026](https://www.vals.ai/content/state-of-ai-regulation-us)). State laws stand, and sector regulators still apply existing consumer, lending, employment and health law to AI.

### State and city laws that create real duties

| Law | Who it affects | Key duties | Effective |
|---|---|---|---|
| **Colorado SB 26-189** (repeals SB 24-205) | Developers and deployers of automated decision-making technology; no small-business exemption | Notice at interaction; plain-language explanation within 30 days of an adverse outcome; right to meaningful human review; data correction; 3-year records. Impact assessments dropped ([Carpe Datum Law](https://www.carpedatumlaw.com/2026/05/colorados-ai-reset-two-weeks-a-white-house-callout-and-a-pivot-away-from-the-eu-model/)) | 1 Jan 2027 |
| **Texas TRAIGA** (HB 149) | Developers and deployers in Texas | Bans AI built for restricted purposes (e.g. unlawful discrimination); following NIST AI RMF is an affirmative defence | 1 Jan 2026 |
| **Illinois HB 3773** | Employers using AI in hiring, promotion, discipline | Notice; no discriminatory effect; no ZIP codes as proxies; private right of action | 1 Jan 2026 |
| **California SB 53** | Large frontier model developers | Safety frameworks, critical-incident reporting, whistleblower protection | 1 Jan 2026 |
| **California CCPA ADMT rules** | Businesses using automated decisions for significant decisions | Pre-use notice, opt-out, risk assessments | 1 Jan 2027 |
| **NYC Local Law 144** | Employers using automated hiring tools for NYC roles | Bias audit within a year before use, public summary, notice 10 business days ahead ([NYC DCWP](https://www.nyc.gov/site/dca/about/automated-employment-decision-tools.page)) | Enforced since 5 Jul 2023 |

Texas, Illinois and California details: [Baker Botts via Legal 500](https://www.legal500.com/intelligence/united-states/technology/us-artificial-intelligence-law-update-navigating-the-evolving-state-and-federal-regulatory-landscape).

## The Rest of the World

| Country | Approach | What companies must do | Key date |
|---|---|---|---|
| **India** | Principle-based [AI Governance Guidelines](https://pib.gov.in/PressReleasePage.aspx?PRID=2186639) ("do no harm"; use existing laws first) | Amended IT Rules: platforms label synthetic content and remove unlawful content within 3 hours of an order (2 hours for intimate or morphed imagery) ([Freshfields](https://www.freshfields.com/en/our-thinking/blogs/technology-quotient/india-targets-deepfakes-and-ai-generated-content-key-changes-under-meitys-2026-102mjwn)) | Guidelines 5 Nov 2025; IT Rules 20 Feb 2026 |
| **China** | Targeted rules per technology | Visible labels plus embedded metadata on AI-generated content; platforms detect and flag it ([Inside Privacy](https://insideprivacy.com/international/china/china-releases-new-labeling-requirements-for-ai-generated-content)) | 1 Sep 2025 |
| **South Korea** | Comprehensive AI Basic Act | High-impact AI (hiring, healthcare, energy…) needs explanation and human oversight; advance notice of AI use; generative output labeled; large foreign firms appoint a local agent; one-year grace on fines signalled ([Cooley](https://www.cooley.com/news/insight/2026/2026-01-27-south-koreas-ai-basic-act-overview-and-key-takeaways)) | 22 Jan 2026 |
| **United Kingdom** | No AI Act; sector regulators. No AI bill in the May 2026 King's Speech ([Lewis Silkin](https://www.lewissilkin.com/en/insights/2026/05/13/kings-speech-2026-commercial-technology-and-regulatory-developments-102msjh)) | Data (Use and Access) Act 2025: solely automated significant decisions need notice, representations, human intervention and a way to contest ([Travers Smith](https://www.traverssmith.com/knowledge/knowledge-container/uks-data-protection-reforms-take-effect-a-new-era-for-automated-decision-making/)) | 5 Feb 2026 |

The common thread: scrutiny for decisions about people, disclosure when AI is involved, labeling of synthetic content, and a named human accountable.

## Standards — The Practical Route

| Standard | What it is | Why a leader cares |
|---|---|---|
| [ISO/IEC 42001](https://www.iso.org/standard/42001) (2023) | Requirements for an AI management system (policies, roles, risk processes, Plan-Do-Check-Act) | Gives your governance framework from [Lesson 12](/ai-leadership/ai-governance-framework) an auditable structure |
| [ISO/IEC 42005](https://www.iso.org/standard/42005) (May 2025) | Guidance on AI system impact assessment | A ready method for the impact reviews regulators and customers ask for |
| [NIST AI RMF 1.0](https://www.nist.gov/itl/ai-risk-management-framework) (2023) | Voluntary US framework: Govern, Map, Measure, Manage | Still the final version; a defence under Texas TRAIGA |
| [Draft SI RMF 2.0](https://www.nist.gov/news-events/news/2026/12/nist-drafts-updated-super-intelligence-risk-management-framework-seeks) (9 Dec 2026) | NIST's draft successor, backward-compatible with 1.0, adding agentic and generative systems | Draft only; comments close 8 Feb 2027. Track it, don't rebuild around it yet |

## Worked Example — Meridian's Resume Screener

**1. Classify.** Screening applicants is an Annex III employment use: **high risk**. As the organization using the tool, Meridian is a **deployer**.

**2. Check for banned features — today.** The vendor offered an optional video-interview "engagement score" read from candidates' facial expressions. That is emotion recognition in a workplace setting, prohibited since February 2025. Meridian switched it off in every region rather than run two configurations.

**3. Set the deadline.** Deployer duties apply from **2 December 2027**; Elena's plan finishes by mid-2027 to leave time for testing.

**4. Assign the deployer duties** ([Article 26](https://artificialintelligenceact.eu/article/26/)):

| Duty | Owner | Action |
|---|---|---|
| Use per the provider's instructions | HR operations | Instructions and technical documentation written into the contract |
| Human oversight by trained, empowered people | Marcus (CHRO) | Recruiters review every rejection the tool recommends; training logged |
| Relevant, representative input data | HR + data team | Check the job-requirement fields Meridian feeds in |
| Monitor; suspend and report if a risk appears | Priya (CTO) | Monthly drift and disparity report |
| Keep logs at least six months | IT | Logs retained under Meridian's control |
| Inform workers' representatives and affected workers | Marcus | Before the expanded rollout |
| Tell candidates AI assists decisions about them | HR | Notice in the application flow |
| Data protection impact assessment | Elena | Updated using vendor documentation |

**5. Add the US layer.** NYC roles: bias audit and 10-business-day notice (LL144). Illinois candidates: notice (HB 3773). Colorado: notice and adverse-decision explanations from 1 January 2027. Because these overlap with the EU duties, Elena built one global process — notice, human review, bias testing, logs — with local wording where required.

**6. India.** The screener publishes no synthetic content, so the IT Rules labeling duties don't apply.

David's answer: most of the work was already in the responsible-AI plan from [Lesson 14](/ai-leadership/responsible-ai). The regulation set the deadline, not a new program.

## What This Means for Your Organization

| Step | Action | Timing |
|---|---|---|
| 1 | Inventory AI systems; classify each by EU tier and by the local rules where you operate | Now |
| 2 | Find and switch off banned practices, especially workplace emotion recognition | Now — bans apply |
| 3 | Confirm AI-literacy measures and Article 50 disclosures | Now |
| 4 | For high-risk uses, map deployer duties to named owners; get vendor documentation | Well before 2 Dec 2027 |
| 5 | Choose a management-system backbone (ISO/IEC 42001 or NIST AI RMF) | Next 6–12 months |
| 6 | Review regulatory changes in every jurisdiction | Every six months |

Questions for your team: Do we have a current AI inventory by jurisdiction? Which systems touch decisions about people? Who owns each deployer duty, and by what date?

## Common Mistakes

- **Planning to the old dates.** Annex III moved to 2 December 2027, but the bans and AI literacy have applied since February 2025. A delay in one part is not a pause for all of it.
- **Assuming "we only use AI" means no obligations.** Deployers have duties, and non-EU firms are covered when their AI's output is used in the EU.
- **Reading EO 14365 as compliance relief.** It targets state laws through litigation and funding pressure; it doesn't remove them.

## Key Takeaways

- The EU AI Act is risk-based and use-case driven. Bans (including workplace emotion recognition and social scoring by anyone) and AI literacy apply now; high-risk rules start 2 December 2027 (Annex III) and 2 August 2028 (Annex I) after the Digital Omnibus.
- US federal policy aims to pre-empt state AI laws but creates no duties for AI users; obligations come from states such as Colorado, Illinois, Texas and California, and from NYC LL144.
- India, China, South Korea and the UK regulate differently but converge on disclosure, labeling and human accountability.
- ISO/IEC 42001, ISO/IEC 42005 and the NIST AI RMF let you build one process that satisfies many regimes.

## Next Lesson

Regulation assumes you know which AI tools your organization uses. In Lesson 16, we'll look at **Shadow AI** — the tools employees adopt without oversight — and how to move from prohibition to productive governance.
