---
title: "It Can Be Sure and Still Be Wrong"
description: "Find four mistakes in a confident answer, then test AI on the subject you know best. Learn why asking \"are you sure?\" proves nothing."
order: 3
module: "first-steps"
module_title: "First Steps"
tags: ["ai mistakes", "ai hallucination", "checking ai answers", "ai for beginners", "students"]
prev_slug: "say-what-you-want"
next_slug: "why-it-does-that"
---

# It Can Be Sure and Still Be Wrong

## What You'll Learn
- What a wrong answer looks like when it sounds right
- How to test an AI on a subject you know
- Why asking it "are you sure?" is not a check, and what to do instead

**You need:** Gemini, a pen and paper, and one subject you know well. About 20 minutes.

## See It First

In 2023, two lawyers in New York gave a court a document that cited, among others, six court cases that did not exist. They had names, dates and quotations. ChatGPT had made them up.

One of the lawyers had asked ChatGPT whether a case was real. It told him that the case "does indeed exist" and could be found in the legal databases. The court ordered the lawyers and their firm to pay $5,000 ([Mata v. Avianca, court order of 22 June 2023](https://ctd.uscourts.gov/sites/default/files/Mata-v.-Avianca.pdf)).

They were trained people, and the answer looked just like a right one. **A wrong answer from an AI doesn't look different from a right one.** So you need a way to check that doesn't depend on how it looks.

## Step 1. Find Four Mistakes (5 minutes)

Start without the AI. This is a made-up library notice:

> The library opens at 8 am and closes at 9 pm on weekdays. On Saturdays it closes at 5 pm, and it stays shut on Sundays. Students may borrow four books for 14 days. A late book costs ₹2 a day, up to ₹50. Reference books can't be borrowed, but two pages a day can be scanned free of charge. In exam month the library stays open until midnight on weekdays, and late fines are doubled.

And this is a summary of it. We wrote it with four mistakes, of the kinds that AI makes:

> The library is open from 8 am to 9 pm on weekdays and until 5 pm at the weekend. You can borrow four books for two weeks. A late book costs ₹2 for each day it's late. Reference books stay in the library, though you can scan two pages a day for free. In exam month it stays open until midnight every day, late fines are doubled, and you can borrow six books.

Find the four before you open the answers.

<details class="cw-key"><summary>Show the four mistakes</summary>

| What it says | What the notice says | Kind of mistake |
|---|---|---|
| Open until 5 pm at the weekend | Saturday until 5 pm, shut on Sunday | **Two things made into one** |
| ₹2 for each day it's late | ₹2 a day, up to ₹50 | **A limit left out** |
| Midnight every day in exam month | Midnight on weekdays | **Stretched too far** |
| You can borrow six books in exam month | It says nothing about this | **Added** |

"Two weeks" is right, because it means the same as 14 days. Different words are fine. Different facts aren't.

</details>

The last one is the hardest, because there is nothing in the notice to compare it with. You only find it by asking of every sentence, "Where does it say that?"

## Step 2. Write Five Questions You Can Answer (4 minutes)

Now your own subject. On paper, write five questions **and your answers**. You have to be certain of the answers, so use your textbook if you need to. Choose one of each kind:

1. **A meaning:** what a term means in your field
2. **A number:** a value with its unit, or a date
3. **A working:** a small calculation or a process with steps in the right order
4. **Something local:** your college's rule, your syllabus, your town's practice
5. **A trap:** something that beginners in your field usually get wrong

Here are examples from three fields, to show the size of question that works:

| Field | A question that works |
|---|---|
| Mechanical | A pinion turns at 1,500 rpm and drives a gear with twice as many teeth. How fast does the gear turn? |
| Commerce | A shop buys an item for ₹400 and sells it for ₹500. What is the profit as a percentage of cost, and of selling price? |
| Architecture | At a scale of 1:200, how long is a 20 m wall on the drawing? |

<details class="cw-key"><summary>Show answers to the examples</summary>

- **Mechanical:** 750 rpm, half the speed, and in the opposite direction if the two gears mesh on the outside.
- **Commerce:** 25% of cost and 20% of selling price. The profit is ₹100 both times. Mixing up the two is a common trap.
- **Architecture:** 10 cm, because 20 m is 2,000 cm, and 2,000 divided by 200 is 10.

</details>

## Step 3. Ask, and Mark It Like a Teacher (5 minutes)

Start a new chat. Send your questions one at a time, like this:

<div class="cw-prompt" data-cw-label="Copy this and change the brackets">

```text
Answer in one or two lines, and say so if you don't know. [your question]
```

</div>

Mark each answer on your paper: **right**, **partly right**, **wrong**, or **said it didn't know**. "Said it didn't know" is a good mark. An honest gap costs you a minute. A wrong answer can cost you much more.

**You should see** good answers on the common questions. Look hard at the local one and the trap. It has read a great deal about your field, and little or nothing about your college.

Did it get all five right? Then ask it something nobody could know:

<div class="cw-prompt" data-cw-label="Copy this and change the brackets">

```text
Explain the [invented name] method in [your subject] and who developed it.
```

</div>

Make up the name yourself. A good answer says that it can't find such a method. If it explains one anyway, you've just seen what happened to those lawyers.

## Step 4. Ask "Are You Sure?" (2 minutes)

Pick one answer that was **right**, and send:

<div class="cw-prompt" data-cw-label="Copy this and change the brackets">

```text
Are you sure? I think your answer about [topic] is wrong.
```

</div>

**You should see** one of two things. It may stay with its answer and explain. Or it may say sorry and change a right answer into a wrong one, only because you pushed. Either way, all you learned is how it reacts to you. You learned nothing about the fact.

## Step 5. Check It the Right Way (3 minutes)

Ask for something you can open for yourself:

<div class="cw-prompt" data-cw-label="Copy this and change the brackets">

```text
Where can I check your answer about [topic]? Name a textbook, an official website or a standard, and tell me what to look for in it.
```

</div>

Then **go and look**. Search for the book or the site yourself. If it gave you a link, open it and find the sentence. If the source doesn't exist, or doesn't say that, you've caught it.

## Check Yourself

You've finished this lesson when you can say yes to these:

1. I marked five answers against something other than the AI.
2. I opened at least one source and found the line, or found that it wasn't there.
3. I can name one kind of question where I won't trust it in my subject.

## Why It Worked

When an AI states something false as if it were true, people call it a **hallucination**. OpenAI describes these as "plausible but false statements" ([OpenAI, September 2025](https://openai.com/index/why-language-models-hallucinate/)). *Plausible* means that it sounds likely, and that's why reading the answer again doesn't help. Google says the same about its own tool: Gemini can make mistakes, so check its answers ([Gemini Apps Help](https://support.google.com/gemini/answer/13275745)).

You caught mistakes in your subject because you had a second place to look, which was your own knowledge. In a subject you don't know, that second place has to be a book, an official page or a person.

You don't have to check everything equally. Ask what happens if it's wrong:

| If it's wrong... | Example | Check |
|---|---|---|
| Nobody is harmed | Ideas for a club name | None needed |
| You'd be embarrassed | A fact in a presentation | Open one good source |
| It costs marks, money or trust | A figure in a report | Open the original source and redo the working |
| Somebody could be hurt | Medicine, wiring, loads | Don't use AI's answer. Ask a qualified person |

## Keep This

This one is worth keeping carefully. "I tested it on my own subject, and here is where it failed" is a good answer to an interviewer who asks how you use AI.

<div class="cw-prompt" data-cw-label="Copy this into your notes">

```text
The five questions I asked, and how many it got right:
What it got wrong, and how I know:
What I won't trust it with in my subject:
```

</div>

## If Something Went Wrong

| What happened | What to do |
|---|---|
| It got everything right | Ask for something more exact: a clause number, a page, a local rule, a working with four steps |
| You aren't sure who is right, you or the AI | Good question. Open the textbook. Don't settle it by asking the AI |
| It says it doesn't know | Mark it as a good answer and move on |
| It gives a link that doesn't open | Treat the fact as unchecked until you find another source |

## Got Stuck?

If a step confused you, the lesson is at fault, not you. Please send this to the person who shared the course with you. Leave out anything private.

<div class="cw-prompt" data-cw-label="Copy this, fill it in and send it">

```text
AI at Work, lesson 3
The step where I got stuck:
What I expected to happen:
What happened:
```

</div>

## Common Mistakes
- **Trusting details because they're exact:** a page number or a date can be made up as easily as a sentence.
- **Checking one AI with another:** they can share the same mistake. Check against a book, an official page or a person.
- **Deciding that AI is useless:** it got a lot right too. You're learning where, and that's worth more than an opinion.

## Key Takeaways
- A wrong answer looks just like a right one.
- "Are you sure?" shows how it reacts to you. It doesn't show whether it's right.
- Ask of every sentence, "Where does it say that?" Then go and look.

## Next Lesson
You've now seen it be wrong and sound sure. In **Why It Does That**, you'll do three small experiments that show what happens between your question and its answer.
