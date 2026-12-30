---
title: "Make Sense of a Table"
description: "Ask AI about a small table of figures, make it show every sum, and find the wrong number that somebody typed in."
order: 8
module: "work-a-junior-is-given"
module_title: "Work a Junior Is Given"
tags: ["ai for data", "spreadsheet basics", "checking numbers", "ai at work", "students"]
prev_slug: "read-something-long"
next_slug: "write-in-your-own-voice"
---

# Make Sense of a Table

## What You'll Learn
- How to ask questions about a table and get the working, not only the result
- How to find a wrong number that somebody else typed in
- How to tell what a table can't answer

**You need:** Gemini, and the calculator on your phone. About 20 minutes.

## See It First

| What was reported | What it was built on |
|---|---|
| "The stall made ₹3,882 and wasted 4 cups a day." | The totals as they came |
| "The stall should have ₹3,900. Thursday's figure looks mistyped. Waste was 4.8 cups a day over five days, because Saturday wasn't counted." | The same table, checked |

The second person didn't use harder maths. They checked three sums.

## The Table

A student tea stall ran for six days. Tea costs ₹15 a cup. The figures are made up, and one of them is wrong on purpose.

| Day | Cups sold | Money received (₹) | Cups thrown away |
|---|---|---|---|
| Mon | 42 | 630 | 3 |
| Tue | 38 | 570 | 2 |
| Wed | 51 | 765 | 6 |
| Thu | 45 | 657 | 4 |
| Fri | 60 | 900 | 9 |
| Sat | 24 | 360 | |

Look at it for one minute before you ask anyone. Which day sold the most? Does anything look strange? What is missing?

## Step 1. Let It Tell You What It Sees (2 minutes)

<div class="cw-prompt" data-cw-label="Copy this">

```text
Here is a table from a student tea stall. Tea costs ₹15 a cup. Before you calculate anything, tell me what each column means, how many rows there are, and whether anything is missing.

Day, Cups sold, Money received in rupees, Cups thrown away
Mon, 42, 630, 3
Tue, 38, 570, 2
Wed, 51, 765, 6
Thu, 45, 657, 4
Fri, 60, 900, 9
Sat, 24, 360,
```

</div>

**You should see** four columns, six rows, and a note that Saturday has no figure for cups thrown away. If the number of rows is wrong, stop there and paste it again. Nothing after that would be right.

## Step 2. Ask for the Working (4 minutes)

<div class="cw-prompt" data-cw-label="Copy this">

```text
Answer these four questions. Show the sum you used for each one, with the numbers in it.
1. How many cups were sold in total, and how much money was received in total?
2. For each day, does cups sold times ₹15 match the money received?
3. On which day was the biggest share of the tea thrown away? Count the share as thrown away, divided by sold plus thrown away.
4. How many cups were thrown away on an average day? Say which days you counted.
```

</div>

**You should see** numbers inside each sum, such as "45 × 15 = 675". If you only see results, send "Show the sums."

## Step 3. Check with Your Calculator (5 minutes)

Do at least one sum from every answer yourself. Then open the key.

<details class="cw-key"><summary>Open the answer key</summary>

1. **260 cups and ₹3,882**, adding the figures as they're written.
2. **Thursday doesn't match.** 45 × 15 = 675, and the table says 657. The last two digits were probably swapped. And 657 can't be divided evenly by 15, so it can't be right for full-price cups. At ₹15 a cup, 260 cups should bring in ₹3,900, which is ₹18 more than the table.
3. **Friday, 13%.** 9 ÷ (60 + 9) = 0.13. Wednesday is next with 10.5%. Saturday can't be judged.
4. **4.8 cups**, counting five days: 24 ÷ 5. If you got 4, Saturday was counted as zero. An empty box doesn't mean zero. It means that nobody wrote it down.

</details>

Two things here catch people all the time: **a mistyped figure** and **an empty box treated as zero**. AI can make the second one. So can a spreadsheet, if someone tells it to divide by six, and so can you.

## Step 4. Ask What It Can't Know (3 minutes)

<div class="cw-prompt" data-cw-label="Copy this">

```text
Why were so few cups sold on Saturday? Tell me what the table shows, and separately what you're only guessing.
```

</div>

**You should see** two parts. The table shows 24 cups, and that's all. Everything else, such as holidays, rain or fewer students, is a guess. A good guess is useful, because it tells you what to ask next. It becomes a problem when it's passed on as a finding.

## Check Yourself

Before you hand on a number, ask:

1. **Did I redo at least one sum?** Choose the one your conclusion depends on.
2. **What was counted, and what wasn't?** Five days or six? With the gap or without it?
3. **Is my sentence in the table, or is it my guess?** Say which.

## Why It Worked

In lesson 4 you saw that an AI writes what is likely. For "45 × 15 =", the likely answer is usually the right one, but likely isn't the same as calculated. Some AI chats run a real calculation in the background, and some don't, and you can't always tell. **Asking for the working** helps with both, because you can see each step and check it with your calculator.

It also shows you the choices hidden in the answer. "Waste per day" sounds like one number. It's 4 or 4.8, and the difference is a decision about Saturday that somebody has to make. That somebody should be you.

What to do about Thursday? Don't quietly correct it. It was probably typed for ₹675, but you weren't there, and somebody may have given wrong change. Write "Thursday's money looks ₹18 too low, please check" and ask the person who filled in the table.

## Practice

Use the same table. Work these out without the AI, then compare.

1. The stall wants to open on Sunday, because "weekends must be good for tea". What does the table say about that?
2. Someone says "Friday was the worst day, 9 cups wasted." Someone else says "Friday was the best day." Who is right?
3. Milk for the week cost ₹1,300. Did the stall make a profit of ₹2,600?

<details class="cw-key"><summary>Show answers</summary>

1. **It says nothing about Sunday.** The one weekend day in it, Saturday, was the weakest of the six. That's a reason to be careful, and one Saturday is not enough to prove anything.
2. **Both.** Friday had the most sales and the most waste, and also the biggest share of waste. "Best" and "worst" need a measure: best at what?
3. **You can't say.** ₹3,900 minus ₹1,300 is ₹2,600 (or ₹2,582 with the table's own total), but tea, sugar, cups and gas aren't in the table. ₹2,600 is what's left after milk.

</details>

## Now Yours (5 minutes)

Take a small table from your own field, up to ten rows: lab readings, a materials list, expenses, survey counts. If it has people's names, replace them with Person 1, Person 2, as in lesson 5. Do steps 1 to 4 again. Find one thing in the table that's missing, mistyped or easy to misread. There often is one.

## Keep This

<div class="cw-prompt" data-cw-label="Copy this into your notes">

```text
The table, and the question I asked:
What was missing or mistyped:
The sum I redid by hand, and whether it matched:
```

</div>

## If Something Went Wrong

| What happened | What to do |
|---|---|
| Its total differs from yours | Send "List the numbers you added, one by one" and compare them with the table |
| It corrected Thursday without telling you | Send "Don't change any figures. Tell me where one looks wrong" |
| A photo of a table was read wrongly | Check every figure against the photo first, or type the table |
| It drew conclusions you didn't ask for | Send "Only what the table shows" |

## Got Stuck?

If a step confused you, the lesson is at fault, not you. Please send this to the person who shared the course with you. Leave out anything private.

<div class="cw-prompt" data-cw-label="Copy this, fill it in and send it">

```text
AI at Work, lesson 8
The step where I got stuck:
What I expected to happen:
What happened:
```

</div>

## Common Mistakes
- **Checking the total and not the rows:** a total can be added up perfectly from a wrong figure.
- **Asking for "insights":** you'll get sentences that sound clever. Ask a question that has an answer.
- **Too many digits:** 13% is enough. "13.0435%" says that you know more than you do.

## Key Takeaways
- Rows first, then sums, then conclusions.
- Ask for the working every time.
- An empty box isn't zero, and a guess isn't a finding.

## Next Lesson
You have facts and numbers that you trust. In **Write It in Your Own Voice**, you'll turn rough notes into a mail and a one-page report that still sound like you.
