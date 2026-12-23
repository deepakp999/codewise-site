---
title: "Agentic AI, Sovereign AI, and What's Coming — A Leader's Horizon Scan"
description: "Where AI agents really stand in the enterprise, the open standards behind them (MCP and A2A), the controls a leader should insist on before an agent can act, and why sovereign AI matters for companies working in the EU and India."
order: 25
module: "ai-execution"
module_title: "Execution, Measurement, and Scaling"
tags: ["agentic ai", "ai agents", "mcp", "a2a", "agent governance", "sovereign ai", "ai trends"]
prev_slug: "scaling-ai"
next_slug: "your-first-90-days"
---

# Agentic AI, Sovereign AI, and What's Coming — A Leader's Horizon Scan

## What You'll Learn
- What an AI agent is, and how far enterprises have actually got with them
- The two open standards (MCP and A2A) that let agents reach your systems and each other, explained without jargon
- Six controls to put in place before any agent is allowed to act on its own
- Why sovereign AI is becoming a practical question for companies in the EU and India

## The Meridian Story

With invoice processing in production, the accounts payable team came to Priya (CTO) with a bigger idea. "The tool reads invoices well. What it can't do is chase the exceptions: the invoice that doesn't match its purchase order, the supplier who quoted the wrong order number. Could an agent look up the order in SAP, draft the email to the supplier, and close the case when the answer comes back?"

Priya brought it to the leadership meeting. Sarah (CEO) liked the ambition. David (CFO) asked the question he always asks: "What does it cost us if it goes wrong?" Elena (General Counsel) asked a newer one: "When it sends an email, whose name is on it, and who answers for it?"

A chatbot answers; an agent acts. That shift changes what leaders need to decide.

## What an Agent Is (and Isn't)

An **AI agent** is software that takes a goal, breaks it into steps, uses tools to carry them out (search a system, update a record, send a message), checks the result and carries on. Three things separate it from the AI covered earlier in this course:

| | Chatbot or assistant | Agent |
|---|---|---|
| What it produces | An answer or a draft | A completed task |
| Who acts | A person, after reading the output | The software, inside your systems |
| Main risk | A wrong answer someone might believe | A wrong action that has already happened |

That last row is why agents need their own governance: a wrong draft is caught when someone reads it, but a wrong payment or email may not be.

## Where Adoption Actually Stands

The honest picture at the end of 2026 is "growing fast in larger firms, still early for most."

- McKinsey's *The state of AI in 2026* (August 2026) found that the share of large organizations (over $1 billion in revenue) scaling agents in at least one function rose from 27% to 40% in a year, while smaller organizations stayed flat at 22% ([McKinsey, Aug 2026](https://www.mckinsey.com/capabilities/quantumblack/our-insights/the-state-of-ai)).
- Deloitte's *State of AI in the Enterprise* (January 2026) found 23% of companies using agentic AI at least moderately, with 74% expecting to within two years. Only 21% said they had a mature governance model for autonomous agents ([Deloitte, Jan 2026](https://www.deloitte.com/content/dam/assets-shared/docs/about/2025/state-of-ai-2026-global.pdf)).
- By Deloitte's October 2026 edition, 40% of enterprises allowed AI systems to take decisions or actions without human approval, at least to a moderate degree, and 23% said accountability is unclear when an AI system causes a negative outcome ([Deloitte, Oct 2026](https://www.deloitte.com/us/en/about/press-room/enterprise-ai-enters-an-roi-reckoning.html)).

Together they show the gap this lesson is about: autonomy is arriving faster than the governance around it.

## The Plumbing: MCP and A2A in Plain Language

Agents need to reach your systems, and sometimes other agents. Until recently every connection was custom-built; two open standards now do most of that job.

**MCP (Model Context Protocol): agent to tools and data.** Think of it as a universal adapter. A system that offers an "MCP server" can be used by any AI application that speaks MCP, instead of needing a separate integration for each one. Anthropic created MCP and contributed it to the Linux Foundation's **Agentic AI Foundation (AAIF)** when the foundation launched on 9 December 2025, alongside Block's goose agent framework and OpenAI's AGENTS.md convention. At launch the Linux Foundation counted more than 10,000 published MCP servers, with MCP supported in Claude, ChatGPT, Gemini, Microsoft Copilot, Cursor and VS Code ([Linux Foundation, Dec 2025](https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation)).

**A2A (Agent2Agent): agent to agent.** Where MCP connects an agent to tools, A2A lets agents from different vendors find each other, hand off tasks and work together. A2A, which now has a stable v1.0 specification, joined the AAIF as a growth-stage project in August 2026, backed by more than 150 organizations ([A2A project, Aug 2026](https://a2a-protocol.org/latest/blog/2026/08/27/a-new-chapter-for-a2a-joining-the-agentic-ai-foundation/)).

**The foundation keeps growing.** In October 2026 the AAIF added four more projects (Agent Skills from Anthropic, Open Responses from OpenAI, OpenEnv from Hugging Face and OpenSandbox from Alibaba), bringing it to ten ([Linux Foundation, Oct 2026](https://www.linuxfoundation.org/press/agentic-ai-foundation-announces-four-new-projects-agent-skills-open-responses-openenv-and-opensandbox)).

**Why a leader should care:** open, neutral standards mean less lock-in, which matters in build-buy-partner decisions ([Lesson 10](/ai-leadership/build-buy-partner)). But every MCP connector is also a doorway into a company system, and connectors employees add themselves are the newest form of shadow AI ([Lesson 16](/ai-leadership/shadow-ai)). A useful vendor question: "Does your agent use open standards such as MCP and A2A, or only your own connectors?"

## Agent Products You Will Meet

This is not a recommendation list; it makes the categories concrete. Each example was checked on the vendor's own page in December 2026, and names in this space change often.

| Category | What it does | Examples available today |
|---|---|---|
| Agents inside business applications | Prebuilt agents that work inside the CRM, ERP or service desk you already run | [Salesforce Agentforce](https://www.salesforce.com/Agentforce) (service, sales and HR agents); [SAP Joule Agents](https://www.sap.com/products/artificial-intelligence/ai-agents/agent-use-cases.html) (for example a dispute resolution agent in finance and a sourcing events agent in procurement); [ServiceNow AI Agents](https://www.servicenow.com/products/ai-agents.html) (IT, customer service, HR) |
| No-code and low-code agent builders | Let business teams build their own agents on approved data | [Microsoft Copilot Studio](https://www.microsoft.com/en-us/copilot/products/copilot-studio), which supports MCP servers and routing work between several agents |
| Coding agents | Take a task, change code in a sandbox and propose the result for a developer to review | [GitHub Copilot](https://docs.github.com/copilot/concepts/coding-agent/about-copilot-coding-agent) working in the cloud, which edits code in a cloud development environment, proposes changes for a person to review, and can be blocked by branch protection rules |
| Agent identity and control | Give each agent its own identity, access policy and audit trail | [Microsoft Entra Agent ID](https://learn.microsoft.com/en-us/entra/agent-id/what-is-microsoft-entra-agent-id), which logs agent sign-ins and activity for audit |

Meridian runs SAP, Salesforce and Microsoft 365, so its first agents will likely arrive inside tools it already pays for. That is a good reason to set governance before vendors switch agent features on.

## A Reality Check

Agents are real, but so is the hype.

- **Many projects will be stopped.** Gartner predicts that over 40% of agentic AI projects will be canceled by the end of 2027 because of rising costs, unclear business value or weak risk controls. The same release expects 33% of enterprise software applications to include agentic AI by 2028, up from less than 1% in 2024 ([Gartner, June 2025](https://www.gartner.com/en/newsroom/press-releases/2025-06-25-gartner-predicts-over-40-percent-of-agentic-ai-projects-will-be-canceled-by-end-of-2027)). Both can be true: agents become common inside software while many custom projects fail.
- **"Agent washing" is widespread.** Gartner describes vendors relabeling assistants, RPA and chatbots as agents, and estimates that only about 130 of the thousands of vendors claiming agentic AI offer the real thing (same Gartner release).
- **Trusted agents are an insider risk.** PwC argues in its *2027 AI Business Predictions* (December 2026) that agents could become insider threats "not because they're malicious but because they're trusted", and suggests a "know your agent" check for third-party agents, much like know-your-customer checks ([PwC, Dec 2026](https://www.pwc.com/us/en/tech-effect/ai-analytics/ai-predictions.html)). This is a prediction, not survey data, but it is a useful framing for a risk committee.

**Three questions that separate real agents from relabeled ones:** Can it take an action in a system, or only suggest one? What can it do without a person approving each step? Can you see a log of everything it did?

## Governing Agents: Six Controls Before an Agent Acts

The framework from [Lesson 12](/ai-leadership/ai-governance-framework) still applies; agents add six controls. These are the course's own recommendations, consistent with the sources above.

| Control | What it means in practice | Question to ask |
|---|---|---|
| **1. Its own identity** | The agent signs in as itself, not with a shared or human account, so every action is traceable to it | "If this agent did something, could we prove it was the agent?" |
| **2. Least privilege** | It gets only the access the task needs: read-only where possible, a few named systems, spending and volume limits | "What is the worst thing it could do with the access it has?" |
| **3. Human approval for irreversible actions** | Payments, deletions, external emails, contract changes and anything affecting a person's job or credit wait for a person to approve | "Which of its actions can't be undone, and who approves them?" |
| **4. Complete action logs** | Every step, tool call and result is recorded and kept, and someone reviews them | "Where can we see what it did last Tuesday?" |
| **5. A kill switch** | A named person can pause the agent at once and revoke its access, and has practiced doing it | "Who can stop it, and how fast?" |
| **6. An accountable owner** | A named business owner (not only IT) answers for what the agent does, which PwC also argues for | "Whose name goes on the incident report?" |

Data readiness ([Lesson 8](/ai-leadership/data-readiness-assessment)) matters even more here: an assistant that reads a stale record gives a wrong answer, but an agent may send the wrong invoice.

**Regulation applies to agents too.** Under the EU AI Act, transparency rules (Article 50) have applied since 2 August 2026, and the rules for high-risk uses listed in [Annex III](https://ai-act-service-desk.ec.europa.eu/en/ai-act/annex-3), which include hiring and access to essential services such as credit, apply from 2 December 2027 ([EU AI Act Service Desk](https://ai-act-service-desk.ec.europa.eu/en/ai-act/eu-ai-act-implementation-timeline)). An agent used in one of those areas inherits those duties. [Lesson 15](/ai-leadership/ai-regulation) covers the details.

## Sovereign AI: Who Controls the Model and the Data

**Sovereign AI** means running AI on infrastructure, models and data that an organization or country controls, so that data stays where the law or the business needs it and dependence on any single foreign provider is reduced. For a company like Meridian, which works in the US, the EU and India, this is becoming a practical design question rather than a political slogan.

**In the EU:** The AI Act sets rules for how AI is used, and EU data protection law restricts transfers of personal data outside the EU, which shapes where AI workloads can run. The EU is also investing in its own capacity: the Commission's AI Continent Action Plan aims for at least 13 operational AI factories by 2026 and up to five larger AI gigafactories, and plans a Cloud and AI Development Act to triple EU data center capacity in five to seven years ([European Commission](https://digital-strategy.ec.europa.eu/en/factpages/ai-continent-action-plan)).

**In India:** The India AI Governance Guidelines (5 November 2025) take a principle-based approach and favor existing laws over a new AI act where possible ([PIB, Nov 2025](https://pib.gov.in/PressReleasePage.aspx?PRID=2186639)). Under the IndiaAI Mission, more than 38,000 GPUs had been made available as shared compute by March 2026, and the government was supporting twelve organizations and consortia to build sovereign foundation models ([PIB, Mar 2026](https://pib.gov.in/PressReleasePage.aspx?PRID=2245063)). Separately, amended IT Rules in force since 20 February 2026 require AI-generated content on platforms to be clearly labeled ([Freshfields, Feb 2026](https://www.freshfields.com/en/our-thinking/blogs/technology-quotient/india-targets-deepfakes-and-ai-generated-content-key-changes-under-meitys-2026-102mjwn)).

**What it means for enterprise choices:** sensitive workloads (HR, health, customer financial data) may need models hosted in-region or in your own environment. Open-weight models and in-country compute make that more practical, but need more in-house skill to run, so most firms end up hybrid: private deployment for sensitive cases, commercial services for the rest.

## Two More Trends to Watch

**Multimodal AI** (models that handle text, images, audio and video together) can unlock data that sat unused, such as call recordings and inspection photos. **Physical AI** (AI that controls robots, warehouse systems and vehicles on controlled sites) matters on Meridian's factory floor, with stricter safety demands than any digital system. Both need what agents need: well-governed data and clear human accountability.

## Meridian's Decision

The leadership team approved the accounts payable agent as a contained pilot, with Elena's and David's questions built into the design:

- **Scope:** It may read purchase orders and supplier records in SAP and draft emails. It may not change supplier bank details, approve payments or send anything without a person's approval.
- **Identity, logs and stop:** It has its own identity, every action is logged and reviewed weekly by the AP lead, and the AP lead can pause it and revoke its access at once.
- **Owner:** The finance operations director, not IT, is accountable for its work.
- **Exit test:** After 90 days the team decides to scale, adjust or stop it, using the measures from [Lesson 23](/ai-leadership/measuring-ai-roi). Stopping counts as a valid result, not a failure.

Bank detail changes stayed out of scope because a request to change where a supplier is paid is a classic fraud pattern.

## What This Means for Your Organization

- Which tools you already pay for have switched on agent features, and who can add MCP connectors to company systems?
- Which one repetitive, multi-step workflow could an agent handle while every irreversible step waits for a person?
- Which data must stay in-region or in-house? That answer shapes which agent products you can use.
- If your data or governance isn't ready, spending the next six months on them is a sound strategy, not a delay.

## Common Mistakes

- **Treating an agent like a chatbot.** Governance written for tools that only answer questions doesn't cover tools that act.
- **Giving agents a person's login.** It makes every action untraceable and grants far more access than the task needs.
- **Buying the label.** Ask the three reality-check questions before accepting that a product is an agent.

## Key Takeaways

- Agents act rather than answer, which shifts the main risk from wrong information to wrong actions.
- Adoption is growing quickly in large firms, while mature agent governance remains rare.
- MCP (agent to tools) and A2A (agent to agent), both now under the Linux Foundation's Agentic AI Foundation, are becoming the common plumbing. They reduce lock-in and open new access paths that need governing.
- Before any agent acts: its own identity, least privilege, human approval for irreversible steps, full logs, a kill switch and an accountable owner.

## Next Lesson

The course ends with action. In Lesson 26, we'll build **your first 90 days as an AI-ready leader**: a week-by-week plan that includes a regulatory checkpoint and an optional, tightly limited agent pilot.
