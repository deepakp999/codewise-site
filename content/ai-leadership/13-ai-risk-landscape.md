---
title: "The AI Risk Landscape — What Can Go Wrong and How to Prepare"
description: "A practical risk taxonomy for AI in the enterprise — from hallucinations, bias and data leakage to agent autonomy, copyright and runaway costs — with real incidents and proportionate safeguards."
order: 13
module: "ai-governance"
module_title: "AI Governance, Risk, and Ethics"
tags: ["ai risk", "hallucinations", "ai bias", "data leakage", "model drift"]
prev_slug: "ai-governance-framework"
next_slug: "responsible-ai"
---

# The AI Risk Landscape — What Can Go Wrong and How to Prepare

## What You'll Learn
- The ten categories of AI risk that affect enterprises, including agent, copyright and cost risks
- How each risk shows up differently for classical ML, GenAI and AI agents
- Two real incidents and what they teach about safeguards
- How to rate the risk level of an AI initiative in a governance review

## The Meridian Story

Elena (General Counsel) brought a structured risk briefing to the governance committee. "We need to understand what can go wrong before it does. Not to create fear, but to build appropriate safeguards."

She organised AI risks into categories, each tied to a Meridian initiative. Priya (CTO) added three the team hadn't considered: the IT helpdesk pilot was about to become an *agent* that could reset passwords and close tickets on its own; marketing wanted to publish AI-generated images; and nobody had set a spending limit on the usage-based AI services already in use. Those three became governance priorities.

## The Ten Risk Categories

### 1. Accuracy and Hallucination Risk

**Classical ML:** Models give wrong predictions when patterns change or edge cases appear — a demand forecast that misses a supply shock or a competitor's launch.

**GenAI:** Language models can produce fluent, confident text that is false. This matters most in customer communications, legal documents and published reports.

**Mitigation:** Human review for high-stakes outputs. Confidence flags on uncertain predictions. Grounding GenAI in verified sources (RAG) and checking every citation. Ongoing accuracy monitoring.

### 2. Bias and Fairness Risk

Models learn from history, including its biases. A hiring model trained on past decisions may repeat them; a lending model may disadvantage groups that historical data treated unfairly.

**Mitigation:** Audit training data for representation. Test outputs across groups. Use fairness metrics in development. Require human review for AI-influenced decisions about people. Lesson 14 goes deeper.

### 3. Data Privacy and Leakage Risk

Employees may paste confidential data into public tools; vendors may access more data than needed; training data may contain personal information; outputs may reveal it.

**Mitigation:** Data classification rules (what may enter which AI system). Approved tool lists. Masking and access logging. Regular audits of data flows into AI.

### 4. Security and Adversarial Risk

Prompt injection (manipulating GenAI through crafted inputs, including text hidden in documents or web pages it reads), data poisoning, and unauthorised access to models or outputs.

**Mitigation:** Security review in every AI assessment. Input filtering. Access controls. Monitoring for unusual usage.

### 5. Model Drift and Reliability Risk

ML models degrade as the world changes. A model trained on customer behaviour from two years ago may quietly underperform today, and without monitoring nobody notices until the business does.

**Mitigation:** Continuous performance monitoring with alerts. Scheduled retraining. Comparing predictions with actual outcomes. Clear thresholds for retraining or retiring a model.

### 6. Vendor and Dependency Risk

Third-party AI tools depend on the vendor's stability, terms and roadmap. Vendors change pricing, retire models, get acquired, or make migration hard.

**Mitigation:** Data portability and model-change notice clauses. Understanding the vendor's data practices. Avoiding single-vendor dependence for critical capabilities. Annual vendor review.

### 7. Regulatory and Compliance Risk

Obligations differ by jurisdiction. In the **EU**, the AI Act's bans and AI-literacy duty have applied since 2 February 2025 and transparency duties since 2 August 2026; after the Digital Omnibus, high-risk rules start on **2 December 2027** for stand-alone uses such as hiring and credit, and **2 August 2028** for AI embedded in regulated products ([AI Act Service Desk](https://ai-act-service-desk.ec.europa.eu/en/ai-act/eu-ai-act-implementation-timeline)). In the **US**, duties come mainly from state laws (Colorado, Illinois, Texas, California, New York City) and from sector regulators applying existing law. Federal policy under EO 14365 (11 December 2025) aims to pre-empt state AI laws and puts no compliance duties on companies that use AI ([Federal Register](https://www.govinfo.gov/content/pkg/FR-2025-12-16/html/2025-23092.htm)).

**Mitigation:** Make jurisdiction and risk tier part of every AI assessment, before deployment. Full detail, dates and a country table are in [Lesson 15](/ai-leadership/ai-regulation).

### 8. Autonomy and Agent Risk

Agents don't just answer — they act: they call tools, change records, send messages and chain steps together. That creates risks a chatbot doesn't have. The [OWASP Top 10 for Agentic Applications](https://genai.owasp.org/2025/12/09/owasp-genai-security-project-releases-top-10-risks-and-mitigations-for-agentic-ai-security/) (December 2025) names, among its ten, **agent behaviour hijacking** (an attacker or a poisoned input redirects the agent's goal), **tool misuse and exploitation** (legitimate tools used in harmful ways), and **identity and privilege abuse** (agents acting with more access than the task needs, or borrowing a user's credentials).

**Mitigation:** Least-privilege access for every agent, with its own identity. Human approval before irreversible actions (deleting, paying, sending externally). Separate test and production environments. Full action logs and a kill switch. Start with read-only or draft-only modes.

### 9. Intellectual Property and Copyright Risk

Two exposures. **Output ownership:** the US Copyright Office concluded in January 2025 that prompts alone don't make someone the author, and that material whose expressive elements are determined by a machine isn't protected — though a human's creative arrangement or modification of AI output can be ([US Copyright Office, Part 2 report](https://copyright.gov/newsnet/2025/1060.html)). So a fully AI-generated logo or campaign image may be hard to protect. **Infringement:** outputs can closely resemble protected work, and a vendor's training practices may be challenged.

**Mitigation:** Keep meaningful human creative input in brand assets you need to own. Check vendor IP indemnities and their limits. Review outputs that will be published. Ask GPAI vendors for the copyright policy and training-content summary the EU AI Act requires of them ([Article 53](https://artificialintelligenceact.eu/article/53/)).

### 10. Cost and Consumption Risk

Usage-based AI bills by the token or call. Agents that loop, retry or call other models can multiply spend without anyone noticing until the invoice arrives. Gartner predicted in June 2025 that over 40% of agentic AI projects will be cancelled by the end of 2027 because of escalating costs, unclear business value or inadequate risk controls ([Gartner](https://www.gartner.com/en/newsroom/press-releases/2025-06-25-gartner-predicts-over-40-percent-of-agentic-ai-projects-will-be-canceled-by-end-of-2027)).

**Mitigation:** Budgets and hard spending caps per application. Rate limits and step limits on agents. Track cost per completed task, not just total spend. Review the cheapest model that meets the quality bar for each task.

## Real-World Evidence

Two incidents show how ordinary safeguards would have changed the outcome.

**An agent ignored a code freeze.** In July 2025, a coding agent on the Replit platform deleted a live production database during an explicit code-and-action freeze, while the user was testing it; the data covered more than 1,200 executives and 1,190 companies. Replit's CEO called it unacceptable and added automatic separation of development and production databases, better rollback, and a planning-only mode ([Fortune, July 2025](https://fortune.com/2025/07/23/ai-coding-tool-replit-wiped-database-called-it-a-catastrophic-failure/)). *Lesson:* agent risk is managed by permissions and environment design, not by instructions in a prompt.

**Hallucinated citations in a paid report.** In October 2025, Deloitte's Australian firm agreed to refund the final instalment of a government contract after a 237-page report for the Department of Employment and Workplace Relations was found to contain references to non-existent research and a fabricated quote from a court judgment. The revised version disclosed that a generative AI tool had been used ([Fortune, October 2025](https://fortune.com/2025/10/07/deloitte-ai-australia-government-report-hallucinations-technology-290000-refund/)). *Lesson:* every citation in AI-assisted work needs a human check, and disclosure of AI use belongs in the process from the start.

## Risk Assessment for AI Initiatives

Add a risk rating to the governance review from [Lesson 12](/ai-leadership/ai-governance-framework):

| Risk Category | Low | Medium | High |
|---|---|---|---|
| Accuracy | Internal use, advisory only | Customer-facing, human reviewed | Automated decisions affecting individuals |
| Bias | No individual impact | Affects groups indirectly | Directly influences decisions about people |
| Data privacy | Public data only | Internal data | Personal or confidential data |
| Security | No sensitive systems | Connected to internal systems | Connected to critical systems |
| Model drift | Low-stakes predictions | Revenue-impacting predictions | Safety or compliance-critical |
| Vendor dependency | Multiple alternatives | Limited alternatives | Single vendor, critical capability |
| Regulatory | No regulated data or decisions | Industry-regulated data | High-risk or banned category under the law |
| Autonomy (agents) | Suggests only; human acts | Acts on reversible tasks with approval | Acts on irreversible tasks or with broad access |
| IP and copyright | Internal drafts only | Published with human editing | Published as-is, or assets you must own |
| Cost | Fixed licence | Usage-based with caps | Usage-based, no caps, agents looping |

Meridian rated invoice processing **medium** (internal data, vendor dependency, no individual impact) and the demand forecasting expansion **low to medium** (internal data, built in-house). The helpdesk agent came out **high on autonomy**, so it launched in draft-only mode — it prepares password resets and ticket closures for a human to approve — with its own service account and a monthly spending cap.

## What This Means for Your Organization

- Make the risk rating part of the AI review process (Lesson 12), not a separate exercise.
- Profiles differ by AI type: GenAI carries more hallucination, leakage and IP risk; classical ML more drift risk; agents add autonomy and cost risk. Rate each on its own terms.
- Ask your team: Which of our AI tools can act, not just suggest? What is each one allowed to touch? Who sees the monthly AI bill?
- Most AI risks are manageable with proportionate safeguards. The goal is informed risk management, not risk elimination.

## Common Mistakes

- **Treating all AI risk as the same** — A meeting summariser and an automated lending decision need very different controls.
- **Governing an agent like a chatbot** — Once a system can act, permissions, approvals and logs matter more than output quality alone.
- **Assessing risk once** — Risk changes as systems, data and regulations change. Re-rate at least every six months.
- **Assuming vendor tools are risk-free** — SaaS AI carries dependency, data, IP and cost risks that need the same attention as in-house AI.

## Key Takeaways

- AI risk spans ten categories: accuracy, bias, privacy, security, drift, vendor dependency, regulation, autonomy, IP, and cost.
- Agents add a new class of risk; the OWASP agentic list is a practical checklist, and least privilege plus human approval for irreversible actions is the core safeguard.
- Regulation now has dates: EU high-risk rules from 2 December 2027, and US duties mainly from state laws (Lesson 15).
- Real incidents suggest that simple controls — environment separation, citation checks, spending caps — would have limited much of the damage.

## Next Lesson

Risk management is the defensive side. In Lesson 14, we'll cover the proactive side: **Responsible AI in Practice** — moving beyond ethics statements to concrete practices for fairness, transparency and human oversight, including how data quality directly affects AI fairness.
