---
title: "Finding High-Value AI Use Cases — The Opportunity Matrix"
description: "A practical framework for finding and prioritizing AI use cases: a weighted scoring rubric for impact and feasibility, a rule for the middle of the matrix, and a fully sized example."
order: 7
module: "ai-strategy"
module_title: "Building Your AI Strategy"
tags: ["ai use cases", "prioritization framework", "opportunity matrix", "ai investment", "feasibility"]
prev_slug: "strategy-not-tools"
next_slug: "data-readiness-assessment"
---

# Finding High-Value AI Use Cases — The Opportunity Matrix

## What You'll Learn
- How to generate a long list of potential AI use cases
- The two-axis Opportunity Matrix, with a weighted rubric so scores mean the same thing to everyone
- How to size a use case's value, cost and payback before you commit
- How to narrow many ideas to a first wave of two or three

## The Meridian Story

With the activity audit done, Sarah (CEO) asked the team: "Where could AI create the most value at Meridian?"

In 90 minutes the leadership team generated 28 ideas, from predictive maintenance on factory equipment to a GenAI support assistant to automated compliance monitoring. The energy was high.

Then David (CFO) asked: "We can't fund 28. How do we pick three? And when Priya scores something a 4 and I score it a 2, who's right?"

Priya introduced the Opportunity Matrix. David added the condition that made it work: a written rubric, so a "4" meant the same thing to everyone in the room.

## The Opportunity Matrix

Score each use case from 1 to 5 on two axes.

**Business Impact:** how much value it creates if it works.
**Feasibility:** how realistic it is to make it work, here, now.

```
                      HIGH IMPACT (4–5)
                            │
         ┌──────────────────┼──────────────────┐
         │  STRATEGIC BETS  │   START HERE     │
         │  High value,     │   High value,    │
         │  needs ground-   │   ready now      │
         │  work first      │                  │
 LOW     ├──────────────────┼──────────────────┤   HIGH
FEASIBLE │  DEPRIORITIZE    │   EASY WINS      │ FEASIBLE
 (1–2)   │  Low value,      │   Modest value,  │  (4–5)
         │  hard to do      │   quick to do    │
         └──────────────────┼──────────────────┘
                            │
                      LOW IMPACT (1–2)

   A score of 3 on either axis = REVISIT: sharpen the use case
   or fix the weak factor, then score it again.
```

- **Start Here (impact 4–5, feasibility 4–5):** first investments. The data is there, the approach is proven, the value is clear.
- **Easy Wins (impact 1–2, feasibility 4–5):** quick and low-risk. Useful for building confidence and skills, but don't bet the strategy on them.
- **Strategic Bets (impact 4–5, feasibility 1–2):** worth pursuing after groundwork in data, talent or technology. Many become Start Here items a year later.
- **Deprioritize (impact 1–2, feasibility 1–2):** not now. Revisit when conditions change.
- **Revisit (a 3 on either axis):** the middle of the matrix is where scoring is least certain. A 3 usually means the use case is vaguely defined ("a chatbot for customers") or one factor is unresolved. Tighten the definition, then rescore. Don't force a 3/3 into a quadrant.

## The Scoring Rubric

A rubric turns opinions into a shared scale. Weight the factors, score each one against written anchors, and take the weighted average (round to the nearest whole number; .5 rounds up).

**Impact factors**

| Factor (weight) | 1 | 3 | 5 |
|---|---|---|---|
| Annual value (50%) | Under $50K | $150K–$300K | Over $1M |
| Strategic fit (30%) | Not linked to a stated priority | Supports a priority indirectly | Directly delivers a top-3 priority |
| Reach (20%) | One small team | One department or process | Several departments, or customers directly |

(Score 2 for $50K–$150K and 4 for $300K–$1M. Set the value bands to your own scale: these suit a company of Meridian's size, with about $500M in revenue.)

**Feasibility factors**

| Factor (weight) | 1 | 3 | 5 |
|---|---|---|---|
| Data readiness (40%) | Data isn't captured | Data exists but needs integration or cleanup | Clean, governed data already flows in a pipeline |
| Technical complexity (20%) | Novel; no proven approach | Configure a proven approach to our case | Off-the-shelf product |
| Organizational readiness (20%) | No owner, team resistant | Owner named, skills partly there | Owner and team eager and skilled |
| Time to value (10%) | Over 12 months | 4–12 months | Under 3 months |
| Regulatory exposure (10%) | Regulated decisions about people | Some sensitive data, manageable | Internal, low-sensitivity data |

**The data cap:** if data readiness scores 1 or 2, overall feasibility cannot exceed 2, whatever the other factors say. The best model cannot rescue data that isn't there. (Lesson 8 gives a full data readiness assessment.)

## Meridian's Use Case Scores

| Use case | Impact | Feasibility | Data readiness | Decision |
|---|---|---|---|---|
| Expand demand forecasting to all product lines | 5 | 4 | Strong on 3 lines; gaps on others (Lesson 8) | **Start Here** |
| Automate invoice processing (document AI) | 4 | 4 | Moderate: invoices are structured | **Start Here** |
| Predictive maintenance on factory equipment | 5 | 2 | Low: sensor data not collected yet (data cap applies) | **Strategic Bet** |
| AI-driven dynamic pricing | 5 | 2 | Low: pricing data fragmented (data cap applies) | **Strategic Bet** |
| GenAI customer support assistant | 3 | 3 | Moderate: knowledge base exists but is out of date | **Revisit** |
| Meeting summarization in the existing office suite | 2 | 5 | Not applicable: uses an approved SaaS feature | **Easy Win** |

The support assistant is the instructive case. Scored as "a chatbot for customers," it landed in the middle. When the team rescoped it to "answer order-status and returns questions for distributors, grounded in the order system," impact clarified (a measurable share of call volume) but feasibility dropped until the knowledge base is cleaned up. It went onto the Year 2 list with a named owner for the content clean-up.

**Meridian's first wave:** two Start Here initiatives (demand forecasting expansion and invoice processing) and one Easy Win (meeting summarization, to build familiarity and an approved pattern for GenAI use). The Strategic Bets went on the Year 2 roadmap, with data work starting now so they would be feasible when their turn came. This is the first wave that appears in Meridian's strategy document in Lesson 11.

## Sizing a Use Case: Invoice Processing

A score gets an idea onto the shortlist. A sized business case gets it funded. Here is how Meridian sized invoice processing before committing.

**Baseline.** Accounts payable handles about 8,000 invoices a month. Manual handling (checking, keying, chasing mismatches) averages about 4.5 minutes an invoice: 36,000 minutes, or about 600 staff hours, a month.

**Expected value.** Vendors' reference customers reported cutting manual handling by roughly two-thirds to four-fifths. Meridian planned on 70%, which saves about 3.15 minutes an invoice, or about 420 hours a month. At a fully loaded cost of $45 an hour, that is about $18.9K a month, or roughly $227K a year (420 × $45 × 12). Faster payment could also reduce late-payment penalties, but David left that out as upside.

**Cost.** The shortlisted SaaS platform quoted about $60K a year, with inference included in the flat fee. Implementation (connecting three source systems, ERP approval workflow, training) could not be priced until after a pilot. David's rule: show what happens if it is expensive.

| Scenario | Year 1 cost | Year 1 net | Year 2 net |
|---|---|---|---|
| Implementation $50K | ~$110K | ~+$117K | ~+$167K |
| Implementation $100K | ~$160K | ~+$67K | ~+$167K |

**Payback and risk.** Even in the expensive case, payback is about eight to nine months (about $160K of cost against about $18.9K of value a month). The main risk is volume and format variety: the pilot would use clean sample invoices, but production means three source systems and many formats. Lesson 22 shows what implementation actually cost, and Lesson 23 checks the value against this baseline.

Sizing does two things a score can't. It shows whether the use case is worth the effort at all, and it sets the baseline the team will need to prove results later.

## Generating the Long List

Use several approaches, because each finds different ideas.

1. **Business-back:** for each strategic priority, ask where better predictions, faster processing or automated steps would speed it up.
2. **Pain points:** ask each department which processes are the most time-consuming, repetitive or error-prone.
3. **Data-forward:** ask the data team where the richest, cleanest data sits. The best first use case is often where data readiness is highest.
4. **Benchmarks:** look at what peers in your industry have put into production, and talk to them. Vendor case studies help, but discount their headline numbers.

## What This Means for Your Organization

- Agree the rubric before anyone scores. Most scoring arguments are really arguments about undefined terms.
- Score as a group, then discuss the items where scores differ most. Those discussions surface what each leader knows that the others don't.
- Size every Start Here item with a baseline, a conservative value estimate, full cost and payback before funding it.
- Limit the first wave to two or three initiatives, including one Easy Win.

## Common Mistakes

- **Scoring without anchors** — "4 out of 5" means nothing unless everyone knows what a 4 is.
- **Forcing the middle into a quadrant** — A 3/3 is a signal to sharpen the use case, not a verdict.
- **Ignoring the data cap** — High impact plus poor data is a Strategic Bet, not a Start Here item.
- **Funding on a score instead of a business case** — Size value, cost and payback first, and use conservative numbers.

## Key Takeaways

- The Opportunity Matrix plots impact against feasibility. A written, weighted rubric makes the scores comparable.
- Data readiness carries the most weight in feasibility, and poor data caps feasibility at 2.
- Scores of 3 go to a Revisit band: tighten the use case, then rescore.
- Size each shortlisted use case with a baseline, conservative value, full cost and payback.
- Meridian's first wave: demand forecasting expansion and invoice processing (Start Here), plus meeting summarization (Easy Win).

## Next Lesson

The matrix showed data readiness as the deciding factor. In Lesson 8, **Data Readiness — Why This Comes Before Everything Else**, we'll go deep on how to assess whether your data foundation can support AI, including the documents and knowledge that GenAI depends on.
