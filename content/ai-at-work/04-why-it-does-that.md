---
title: "Why It Does That"
description: "Three small experiments that show how an AI chat makes its answers, why it guesses, and why giving it the right page changes everything."
order: 4
module: "first-steps"
module_title: "First Steps"
tags: ["how ai works", "language models explained", "ai context", "ai for beginners", "students"]
prev_slug: "sure-and-still-wrong"
next_slug: "what-never-to-paste"
---

# Why It Does That

## What You'll Learn
- What an AI chat does between your question and its answer
- Why it guesses, and why the guess sounds good
- One change that makes answers far more reliable: giving it the page

**You need:** Gemini and about 15 minutes. There's no maths.

## See It First

One question, asked in two ways:

| What you send | What it has to work with | What you can expect |
|---|---|---|
| "When does my college library close on Saturdays?" | Nothing about your college | It says it doesn't know, or it guesses |
| The same question, with the library notice pasted under it | The notice | "5 pm", which you can check in the notice |

It's the same AI and the same question. By the end of this lesson you'll be able to explain the difference to a friend.

## Experiment 1. You Be the AI (3 minutes)

Finish these three sentences. Write down the first word that comes to you.

1. Once upon a ...
2. At sea level, water boils at 100 degrees ...
3. A shopkeeper in Nagpur has a cat called ...

<details class="cw-key"><summary>Now compare</summary>

1. Almost everyone writes **time**. You've seen that sentence so often that nothing else fits.
2. **Celsius**. It's a fact, and you've also seen those words together many times.
3. You've never met the cat. But a name still came to you, perhaps Mini or Kitty, because cats often have names like that.

</details>

The third one matters most. You weren't lying. You were asked to finish the sentence, so you wrote something **likely**. If someone read your answer without knowing you had guessed, it would look just as good as the first two.

An AI chat works in a similar way. It was trained on a huge amount of text, and it writes its answer in small pieces, each time choosing a likely next one. Google explains that its models "predict the next probable word or words in a sequence", and that they aren't databases that look facts up ([Google, An overview of the Gemini app](https://gemini.google/us/overview/)).

So sentence 2 and sentence 3 come out of the same process. One is a fact and the other is a guess, and nothing in the writing tells you which.

## Experiment 2. Ask the Same Thing Three Times (4 minutes)

Start a **new chat** and send this. Write down the answer. Then do it twice more, with a new chat each time.

<div class="cw-prompt" data-cw-label="Copy this">

```text
Suggest a name for a small tea stall outside a college. Give only the name.
```

</div>

**You should see** names that aren't all the same. There may be one repeat. When several words are likely, it doesn't always take the same one.

For a tea stall that's useful, because you can ask ten times and get ten ideas. For a fact it's a warning. If you ask the same factual question in three new chats and get three different answers, it's guessing. The reverse isn't proof, though. Three answers that agree can all be wrong.

## Experiment 3. Give It the Page (4 minutes)

Start a new chat and send this:

<div class="cw-prompt" data-cw-label="Copy this">

```text
When does my college library close on Saturdays? Answer in one line.
```

</div>

**You should see** one of these. It says that it doesn't know, it asks which college you mean, it gives a usual closing time as if it were yours, or it searches the web and picks some college. In none of these has it seen your library's notice.

Now send the same question with the page:

<div class="cw-prompt" data-cw-label="Copy this">

```text
Use only the notice below to answer. If the notice doesn't say, reply "The notice doesn't say."

Question 1: When does the library close on Saturdays?
Question 2: How much is the fine for a book that is 40 days late, outside exam month?
Question 3: Can I bring a visitor?

Notice: The library opens at 8 am and closes at 9 pm on weekdays. On Saturdays it closes at 5 pm, and it stays shut on Sundays. Students may borrow four books for 14 days. A late book costs ₹2 a day, up to ₹50. Reference books can't be borrowed, but two pages a day can be scanned free of charge. In exam month the library stays open until midnight on weekdays, and late fines are doubled.
```

</div>

Work out the three answers yourself first, then compare.

<details class="cw-key"><summary>Show the right answers</summary>

1. **5 pm.** It's in the second sentence.
2. **₹50.** 40 days at ₹2 is ₹80, but the fine stops at ₹50. If it said ₹80, it did the sum and missed the limit.
3. **The notice doesn't say.** If it answered yes or no, it guessed.

</details>

## Check Yourself

You've understood this lesson if you can explain these to a friend in your own words:

1. Why can a guess sound as good as a fact?
2. Why did the three tea stall names differ?
3. Why were the answers with the notice easier to trust than the one without it?

<details class="cw-key"><summary>Compare with ours</summary>

1. Because both are made the same way, by choosing likely words. The writing is good even when there's nothing behind it.
2. Because many names were likely, and it doesn't always pick the same one.
3. Because they came from a page that I could see too. I could check them in ten seconds.

</details>

## Why It Worked

The text an AI has in front of it while it answers is called its **context**: your question, the pages you pasted and what was said earlier in the chat. When the fact is in the context, the likely answer and the right answer are usually the same. When it isn't, a likely answer is all you get.

Why doesn't it simply say "I don't know" every time? OpenAI's researchers compare it to a multiple-choice test with no negative marking: a blank gets nothing and a guess might get a mark, so systems that are scored that way learn to guess ([OpenAI, September 2025](https://openai.com/index/why-language-models-hallucinate/)).

Many AI chats, Gemini included, can also search the web before they answer and show you links. That puts real pages into the context, and it helps. It can still read a page wrongly or choose a poor one, so lesson 3 still holds: open the link and find the line.

Here is what to do with all this:

| Because it... | You should... |
|---|---|
| writes what is likely | give it the page, and say "use only this" |
| would rather guess than stop | tell it what to say when the answer isn't there |
| gives different answers each time | ask again when you want ideas, and look it up when you want a fact |
| sounds the same when it's wrong | check in a place that isn't the AI |

## Now Yours (5 minutes)

Paste one page of your own notes, or type ten lines of them. Under it, write three questions: two that the page answers and one that it doesn't. Tell it to use only the page and to say so when the page doesn't answer. Did it admit the third one?

## Keep This

<div class="cw-prompt" data-cw-label="Copy this into your notes">

```text
The page I gave it, and my three questions:
Did it admit what the page doesn't say?
How I'd explain context to a friend, in one sentence:
```

</div>

## If Something Went Wrong

| What happened | What to do |
|---|---|
| All three tea stall names were the same | It happens. Ask for a caption or a short poem and compare those |
| It knew something about you in a new chat | Some AI apps can use your earlier chats. Use a temporary chat for the experiment if you see that choice |
| It answered question 3 with yes or no | Send "Which sentence in the notice says that?" and see what it does |

## Got Stuck?

If a step confused you, the lesson is at fault, not you. Please send this to the person who shared the course with you. Leave out anything private.

<div class="cw-prompt" data-cw-label="Copy this, fill it in and send it">

```text
AI at Work, lesson 4
The step where I got stuck:
What I expected to happen:
What happened:
```

</div>

## Common Mistakes
- **Thinking that it looks things up:** unless it searched and shows you the page, it's writing from what it learned.
- **Thinking that it understands you like a person would:** it's very good with words. It doesn't know your college, your week or what's at stake.
- **Pasting everything you have:** one right page beats ten loose ones, and more pages mean more places to go wrong.

## Key Takeaways
- It writes what is likely. Often that's true, and sometimes it isn't.
- Its context is what it can see right now. Put the facts there.
- "Use only this page, and say when it doesn't answer" is the most useful sentence in this lesson.

If you'd like to go further into how these systems are built, [How AI Actually Works](/ai-leadership/how-ai-actually-works) goes deeper. It's written for managers, and you don't need it for this course.

## Next Lesson
Giving it the page works so well that you'll want to paste everything. Some pages aren't yours to paste. **What Never to Paste** shows you how to tell, and how to get help anyway.
