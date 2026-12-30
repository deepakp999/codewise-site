---
title: "Do It Twice"
description: "Turn a good request into a recipe you can use every week, and test it on three sets of notes before you rely on it."
order: 11
module: "work-a-junior-is-given"
module_title: "Work a Junior Is Given"
tags: ["reusable prompts", "prompt template", "meeting notes", "ai at work", "students"]
prev_slug: "find-out-and-check"
next_slug: "your-first-piece-to-show"
---

# Do It Twice

## What You'll Learn
- How to turn a request that worked into a recipe you can use again
- How to test it on more than one example
- Where to keep it so that you'll find it next week

**You need:** Gemini, and the notes app on your phone. About 25 minutes.

## See It First

Your club meets every week, and somebody has to turn the notes into a list of who does what.

| Week 1 | Week 5, with a recipe |
|---|---|
| Write a request, fix it four times, 15 minutes | Paste the notes under the recipe, check, 3 minutes |

The times are our estimate, and yours will differ. The point is that the thinking is done once, and the checking is done every time.

## Is It Worth Saving?

Not everything is. A job is worth a recipe when you can say yes to all three:

1. **It comes back,** every week or with every project.
2. **It has the same shape each time.** Only the contents change.
3. **You can check the result quickly.**

Meeting notes pass. "Help me decide what to study" doesn't, because it's different every time.

## Step 1. Start with a Simple Version (4 minutes)

These are the notes from the first meeting. All the names are made up.

> Irfan will print 20 posters by 7 August. Somebody has to book the hall. Meera is asking the canteen about tea, she'll tell us on 6 August. We dropped the T-shirt idea. Next meeting 11 August.

<div class="cw-prompt" data-cw-label="Copy this">

```text
Turn these meeting notes into an action list. Make a table: Who, What, By when.

Notes:
Irfan will print 20 posters by 7 August. Somebody has to book the hall. Meera is asking the canteen about tea, she'll tell us on 6 August. We dropped the T-shirt idea. Next meeting 11 August.
```

</div>

Now be strict with the result. Did it invent a person for the hall? Did it put the T-shirts or the next meeting in as a task?

<details class="cw-key"><summary>What the list should be</summary>

| Who | What | By when |
|---|---|---|
| Irfan | Print 20 posters | 7 August |
| Not said | Book the hall | Not said |
| Meera | Tell the group what the canteen says about tea | 6 August |

Three tasks. If it made two lines for Meera, one for asking the canteen and one for telling the group, that's right too. The T-shirts were dropped, and the next meeting isn't a task. The empty places are useful, because they show the group what it forgot to decide.

</details>

## Step 2. Turn Your Corrections into Rules (4 minutes)

Every correction you'd make twice belongs in the recipe. Here is ours after the first test:

<div class="cw-prompt" data-cw-label="Copy this into your notes app">

```text
ACTION LIST RECIPE
You turn meeting notes into an action list.
Make a table: Who, What, By when.
Rules:
- One line for each thing that still has to be done.
- If the notes don't say who or when, write "not said". Don't guess.
- Leave out things that are finished and ideas that were dropped. Name them in one line under the table.
- If the notes point to something you can't see, such as "same date", don't fill it in. Ask me.
- Use only what is in the notes.
Notes:
[paste the notes here]
```

</div>

It has a job, a shape, rules and one place to paste. Give it a name that you'd search for.

## Step 3. Test It on Notes It Hasn't Seen (6 minutes)

First run the recipe on the notes from step 1, to see that nothing broke. Then try two sets of notes that it hasn't seen, because a recipe that works once may only fit that one example. Start a **new chat** for each test, so that the AI isn't helped by the last one. Before you send each one, write down how many tasks **you** find.

**Test A**

> Hall is booked, thanks Dev. The posters came out too dark, so Irfan prints them again by 12 August. Tea is ₹8 a cup. Latha tells Meera how many cups we need, by 13 August. If it rains we go indoors, Dev checks the forecast on 14 August.

**Test B**

> Latha can't come, so Irfan takes over the cup count, same date. Dev and Meera put out the chairs at 8 am on the day. We still need a first aid box.

<details class="cw-key"><summary>Check test A</summary>

| Who | What | By when |
|---|---|---|
| Irfan | Print the posters again | 12 August |
| Latha | Tell Meera how many cups are needed | 13 August |
| Dev | Check the weather forecast | 14 August |

Three tasks. The hall is finished, so it goes under the table. If "book the hall" shows up as a task, the rule about finished things isn't clear enough.

</details>

<details class="cw-key"><summary>Check test B</summary>

| Who | What | By when |
|---|---|---|
| Irfan | Give the cup count | Not clear: "same date" |
| Dev and Meera | Put out the chairs | 8 am on the day. The date isn't said |
| Not said | Get a first aid box | Not said |

Three tasks and two questions for you: which date is "same date", and which day is "the day"? The first is in the notes from the meeting before, 13 August. If the AI filled in a date, it guessed, or your app let it use an earlier chat (lesson 4). Either way, check it.

</details>

## Step 4. Repair the Recipe, Not the Answer (3 minutes)

When a test fails, you'll want to correct the answer in the chat. That helps you today only. **Change the rule in your notes app,** then run the same test again in a new chat. If a rule keeps being ignored, make it shorter, or add one example line under it.

Stop when all three sets of notes come out right. Then write under the recipe: "Tested on 3 notes, [date]". You'll thank yourself in a month.

## Check Yourself

1. The recipe is saved **outside the chat**, with a name.
2. It passed on **three different** sets of notes.
3. It says what to do when something is **missing**.
4. You know what you'll still check by eye each time: **the number of tasks, the names and the dates.**

## Why It Worked

A recipe is lesson 2 written down: goal, shape and limits stay the same, and only the facts change. The testing comes from lesson 3. You decided what was right before you looked at the answer, so you couldn't be talked into a wrong one.

People who write software work like this. They keep examples with known answers and run them again after every change. You've just done the same without any code.

Remember that a recipe makes the work faster, and it doesn't make it safe. The day you stop checking is the day that it leaves out the first aid box.

## If You'd Like to Save It Inside Gemini

This part is optional. The notes app works everywhere, and it keeps working if you change to another AI.

Gemini calls saved instructions **skills**. You have to be signed in and 18 or older. Google's steps are: open the menu, tap **Customize**, then **Skills**, then **Add** or **Create**, then **Create manually**. Give it a name and a one-line description, paste your recipe without its last two lines as the instructions, and tap **Create**. Later, type "/" in a chat, pick it, and paste your notes after it ([Gemini Apps Help](https://support.google.com/gemini/answer/17094296?hl=en&co=GENIE.Platform%3DAndroid)). Names of buttons change, so look for something close.

## Now Yours (8 minutes)

Look through your "Keep this" notes from lessons 1 to 10. Which job will come back? Write a recipe for it with a job, a shape, rules and a place to paste. Test it on three different examples, with your own answers written down first. If you can only find one example, it may not be a job for a recipe.

## Keep This

<div class="cw-prompt" data-cw-label="Copy this into your notes">

```text
The recipe, and the job it does:
What failed in the first test, and the rule I added:
What I still check by eye every time:
```

</div>

## If Something Went Wrong

| What happened | What to do |
|---|---|
| It works in this chat and fails in a new one | The first chat remembered your corrections. Put them in the recipe |
| The recipe has grown to twenty rules | Two jobs got mixed. Make two recipes |
| It asks questions when you wanted a list | Add "Make the table first, then ask" |
| A test comes out right once and wrong the next time | That happens, as you saw in lesson 4. Run it twice before you trust it |

## Got Stuck?

If a step confused you, the lesson is at fault, not you. Please send this to the person who shared the course with you. Leave out anything private.

<div class="cw-prompt" data-cw-label="Copy this, fill it in and send it">

```text
AI at Work, lesson 11
The step where I got stuck:
What I expected to happen:
What happened:
```

</div>

## Common Mistakes
- **Saving it before testing it:** you'd repeat the same mistake every week, only faster.
- **Testing only with the example you built it on:** of course that one works.
- **Real names in the test notes:** use made-up ones, and check whether your group is fine with its notes going into an AI.

## Key Takeaways
- Job, shape, rules, one place to paste.
- Three tests, with your own answers written first.
- Repair the recipe and not the answer.

## Next Lesson
You have eleven small notes about how you work. In **Your First Piece to Show**, you'll turn one of them into a page that you can put in front of an employer.
