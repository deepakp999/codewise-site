---
title: "When You're Stuck"
description: "Five ways to rescue an AI chat that is going badly, tried on a study plan that you can check by adding up the hours."
order: 6
module: "first-steps"
module_title: "First Steps"
tags: ["ai tips", "fixing bad ai answers", "study plan", "ai for beginners", "students"]
prev_slug: "what-never-to-paste"
next_slug: "read-something-long"
---

# When You're Stuck

## What You'll Learn
- Why "no, better" makes an AI chat worse
- Five ways to rescue a bad chat, and when to use each
- When to stop, and do it yourself

**You need:** Gemini, a pen and paper. About 20 minutes.

## See It First

Here is a chat that is going badly. We wrote it, but you may recognise it.

> **You:** Make me a study plan.
>
> **AI:** Here's a 7-day plan! Morning: revise. Afternoon: practise. Evening: relax...
>
> **You:** Not like that.
>
> **AI:** Sorry! Here's an improved plan with more structure...
>
> **You:** No, better.
>
> **AI:** I apologise for the confusion. Here is a detailed 12-point plan...

Three answers, and each one is longer. None of them is closer. Before you read on, what did the AI learn from "not like that"?

Nothing it could use. It learned that you're unhappy, and not why. So it changed something, and it was the wrong thing. **Most bad chats are saved by telling it something new, and not by telling it again.**

## The Situation

You need a study plan for one week. These are the rules. They're made up, and they fit together exactly, which makes the plan easy to check.

- Maths 4 hours, Physics 3 hours, the lab report 2 hours, English 1 hour
- You can study from Monday to Saturday, but never on Wednesday
- At most 2 hours a day
- The lab report is due on Friday morning, so it has to be finished by the end of Thursday

Add up the hours and count the days before you go on. You'll use both numbers to check the AI.

<details class="cw-key"><summary>Check your numbers</summary>

The hours are 4 + 3 + 2 + 1 = **10**. The days are Monday, Tuesday, Thursday, Friday and Saturday, so **5 days**, and 5 days of 2 hours is also 10. Every day has to be full. There's no room for a mistake.

</details>

Now start a new chat and begin badly, on purpose:

<div class="cw-prompt" data-cw-label="Copy this">

```text
Make me a study plan.
```

</div>

**You should see** a general plan that knows nothing about you, or some questions. Keep this chat open. You're going to rescue it.

## Way 1. Let It Ask You

**Use it when** you don't know what to tell it.

<div class="cw-prompt" data-cw-label="Copy this">

```text
Before you write anything, ask me the questions you need to make this plan fit my week. Ask them one at a time.
```

</div>

Answer from the rules above. **You should see** questions about subjects, hours and days. Did it ask about deadlines? If it didn't, you know something it forgot to ask. After four or five questions, send "That's enough. Write the plan."

## Way 2. Say Exactly What Is Wrong

**Use it when** most of the answer is good.

Look at the plan and find one rule that it breaks. Name the line, the problem and what must not change:

<div class="cw-prompt" data-cw-label="Copy this and change it to fit">

```text
Wednesday has study time in it, and I'm never free on Wednesday. Move those hours to another day. Keep at most 2 hours a day, and change nothing else.
```

</div>

If your plan breaks a different rule, write your own sentence in the same way. If it breaks none, well done, and read on. You'll need this one soon.

## Way 3. Show It One

**Use it when** the content is right and it looks wrong.

One example does more than a paragraph of description:

<div class="cw-prompt" data-cw-label="Copy this">

```text
Write each day on one line, like this:
Mon: Maths 2 h
If a day has two subjects, write it like this:
Sat: Physics 1 h, English 1 h
No other text.
```

</div>

**You should see** five short lines. This works for almost anything: a table, a caption, a mail in your own style.

## Way 4. Make the Job Smaller

**Use it when** it keeps dropping one thing while it repairs another.

You've asked for too much at once. Take one step, check it, then take the next:

<div class="cw-prompt" data-cw-label="Copy this">

```text
Let's do this in steps. Step 1 only: list the days I can study and the hours each subject needs, with the total. Then stop and wait.
```

</div>

Check the total. It should be 10 hours over 5 days. Then send "Step 2: place the lab report so that it's finished by the end of Thursday." Then "Step 3: fill in the rest." A mistake is easy to see in a small step, and hard to see in a big answer.

## Way 5. Start Again

**Use it when** the chat is long and messy, or it keeps going back to an old mistake.

Everything in the chat is still in front of the AI, the wrong turns too. A new chat clears them away. You haven't lost anything, because you now know what to ask for. Put it all in one message:

<div class="cw-prompt" data-cw-label="Copy this into a new chat">

```text
Make a study plan for one week.
Subjects: Maths 4 hours, Physics 3 hours, lab report 2 hours, English 1 hour.
Days: Monday to Saturday, but never Wednesday.
At most 2 hours a day.
The lab report must be finished by the end of Thursday.
Write each day on one line, like this: Mon: Maths 2 h
After the plan, list the total hours for each subject.
```

</div>

Compare this with "Make me a study plan." That's lesson 2 again: facts, shape and limits.

## Check Yourself

Don't ask the AI whether the plan follows the rules. Check it with your pen:

1. Maths adds up to 4 hours, Physics to 3, the lab report to 2 and English to 1.
2. No day has more than 2 hours.
3. Wednesday and Sunday are empty.
4. The lab report is on Monday, Tuesday or Thursday.

<details class="cw-key"><summary>One plan that passes all four</summary>

| Day | Plan |
|---|---|
| Mon | Maths 2 h |
| Tue | Lab report 2 h |
| Thu | Physics 2 h |
| Fri | Maths 2 h |
| Sat | Physics 1 h, English 1 h |

Maths 2 + 2 = 4. Physics 2 + 1 = 3. Lab report 2. English 1. The total is 10. Other plans can be right too.

</details>

A plan can say "Total: 10 hours" at the bottom and still not add up to 10. You learned why in lesson 4: it writes what is likely, and "10" is likely there.

## Why It Worked

All five ways do the same thing. They give the AI something it didn't have, or take away something that was in its way.

| Way | What it changes |
|---|---|
| 1. Let it ask you | Adds facts you didn't think of |
| 2. Say exactly what is wrong | Adds the reason, and protects what is good |
| 3. Show it one | Adds the shape |
| 4. Make the job smaller | Takes away the load |
| 5. Start again | Takes away the old mistakes |

"No, better" does neither.

## When to Stop

Try three times. If the third answer isn't close, stop. That isn't failing. It's a decision that experienced people make every day. Then pick one:

- **Do it yourself.** For a one-week plan, a pen takes five minutes.
- **Ask a person.** Someone who has done the job knows things that no chat does.
- **Use the parts that work.** Keep the list, throw away the rest.

And don't start a chat at all when the thinking is what you're there to learn. If your teacher wants to know how you'd solve it, a perfect answer from an AI teaches you nothing.

## Practice

Which way would you use? More than one can work.

1. The mail is good, but the second paragraph sounds rude.
2. You want help with an application, and you don't know where to begin.
3. You've sent 20 messages, and it has gone back to the version you rejected an hour ago.
4. It summarised six chapters at once and missed something in each.
5. The facts are right, but you wanted a table with two columns.

<details class="cw-key"><summary>Show answers</summary>

1. **Way 2.** Point at the paragraph, say how it should sound, and keep the rest.
2. **Way 1.** Let it interview you. Leave out private details, as in lesson 5.
3. **Way 5.** Copy the best version into a new chat and carry on from there.
4. **Way 4.** One chapter at a time, and check each one.
5. **Way 3.** Type the heading and the first row yourself, and ask it to continue.

</details>

## Now Yours (5 minutes)

Think of an AI answer that disappointed you, perhaps in lessons 1 to 5. Go back to it, choose one of the five ways, and see how far you get in three tries.

## Keep This

<div class="cw-prompt" data-cw-label="Copy this into your notes">

```text
The chat that went badly:
The way I used to rescue it:
What I did when it still wasn't right:
```

</div>

## If Something Went Wrong

| What happened | What to do |
|---|---|
| It asks ten questions at once | Send "One at a time, please" |
| It writes the plan before you've finished answering | Finish answering, then ask for the plan again |
| Your correction broke another rule | Use way 4 and check after every step |
| It says that the plan follows every rule, and it doesn't | Trust your own count |

## Got Stuck?

If a step confused you, the lesson is at fault, not you. Please send this to the person who shared the course with you. Leave out anything private.

<div class="cw-prompt" data-cw-label="Copy this, fill it in and send it">

```text
AI at Work, lesson 6
The step where I got stuck:
What I expected to happen:
What happened:
```

</div>

## Key Takeaways
- Tell it something new, not the same thing again.
- Five ways: let it ask, say what's wrong, show it one, make it smaller, start again.
- Three tries, then a pen or a person.

## What You Can Do Now

You've finished First Steps. Look at what you can do that you couldn't do six lessons ago:

1. Give an AI a page and find what it left out
2. Ask for what you want, with the five details
3. Catch it when it's sure and wrong
4. Explain to a friend why that happens
5. Get help without giving away anything private
6. Rescue a bad chat, or walk away from it

You also have six short notes about your own work. Read them together. They're the beginning of an honest answer to "How do you use AI?"

This week, use what you've learned on **one real piece of work** in your own field, and write a seventh note about it.

## Next Lesson
You know the tool now. The next six lessons use it for the work that beginners are given in their first job. In **Read Something Long**, you'll get answers out of a long document and show where each one comes from.
