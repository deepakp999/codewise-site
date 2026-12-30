---
title: "Read Something Long"
description: "Get answers out of a long document, each with the rule number and the exact words, so that you can check every one of them in seconds."
order: 7
module: "work-a-junior-is-given"
module_title: "Work a Junior Is Given"
tags: ["ai for documents", "summarise pdf", "checking sources", "ai at work", "students"]
prev_slug: "when-youre-stuck"
next_slug: "make-sense-of-a-table"
---

# Read Something Long

## What You'll Learn
- How to get answers from a long document without trusting a summary
- How to make the AI show where each answer comes from
- How to catch the answer that misses a rule two pages later

**You need:** Gemini, a pen and paper. About 35 minutes.

## See It First

At your first job, someone will hand you a long document and ask a short question about it. Here the document is a hostel's rules, and the question is: **can a final-year student come back at 10 pm in exam week?**

| Answer | What your manager can do with it |
|---|---|
| "Yes, final-year students can come back until 10:30 pm." | Believe you, or read the whole thing again |
| "No, not in exam weeks. Rule 6 allows 10:30 pm, but rule 20 says that rule 6 doesn't apply then." | Check it in ten seconds |

The first answer has a rule behind it and is still wrong. You'll see how that happens, and how to stop it.

## The Document

This is a made-up handbook with 22 rules. It's short enough for a phone. The method is the same for 200 pages.

> **Marutham Hostel: rules for residents**
>
> **Fees.** 1. The hostel fee is ₹18,000 a term, due by day 10 of the term. 2. After day 10, a late fee of ₹100 is added for each day, up to day 20. 3. A student who hasn't paid by day 20 must meet the warden before staying on. 4. Every student pays a deposit of ₹5,000 once, on joining.
>
> **Gates.** 5. The gates close at 9:30 pm. 6. Final-year students may return until 10:30 pm if they sign the late register before 6 pm. 7. Nobody may use rule 6 more than four times a month.
>
> **Guests and leave.** 8. Guests may visit from 4 pm to 7 pm, in the common room only. 9. Parents may stay in the guest room for up to two nights, at ₹300 a night, if it is free. 10. For a night away, a form must be handed in by noon on the day before.
>
> **Mess.** 11. Breakfast is from 7 am to 8:45 am. 12. A student who is away for five days or more in a row can claim a mess refund of ₹90 a day. 13. The refund form must reach the mess office at least two days before the student leaves.
>
> **Rooms.** 14. Kettles, irons and heaters may not be used in rooms. There is an ironing room on each floor. 15. Damage to a room is shared equally by the students who live in it. 16. Rooms can be changed only in the first two weeks of a term.
>
> **Leaving.** 17. A student who leaves the hostel must give 30 days' written notice. 18. The deposit is returned within 45 days of leaving, after unpaid fees and damage are taken off. 19. If the notice is shorter than rule 17 asks for, the hostel keeps half of the deposit.
>
> **Other.** 20. In exam weeks, the gates close at 8:30 pm and rule 6 does not apply. 21. Complaints go in the complaints book, and the warden replies within three working days. 22. These rules may be changed with seven days' notice on the board.

## Step 1. Ask for the Map First (3 minutes)

Don't begin with "summarise this". A summary decides for you what matters, as you saw in lesson 1. Ask what is in there:

<div class="cw-prompt cw-prompt--long" data-cw-label="Copy this, then paste it into Gemini">

```text
Below are the rules of a hostel. Don't summarise them. List the topics they cover, one line for each, with the rule numbers.

The rules:
Marutham Hostel: rules for residents

Fees. 1. The hostel fee is ₹18,000 a term, due by day 10 of the term. 2. After day 10, a late fee of ₹100 is added for each day, up to day 20. 3. A student who hasn't paid by day 20 must meet the warden before staying on. 4. Every student pays a deposit of ₹5,000 once, on joining.

Gates. 5. The gates close at 9:30 pm. 6. Final-year students may return until 10:30 pm if they sign the late register before 6 pm. 7. Nobody may use rule 6 more than four times a month.

Guests and leave. 8. Guests may visit from 4 pm to 7 pm, in the common room only. 9. Parents may stay in the guest room for up to two nights, at ₹300 a night, if it is free. 10. For a night away, a form must be handed in by noon on the day before.

Mess. 11. Breakfast is from 7 am to 8:45 am. 12. A student who is away for five days or more in a row can claim a mess refund of ₹90 a day. 13. The refund form must reach the mess office at least two days before the student leaves.

Rooms. 14. Kettles, irons and heaters may not be used in rooms. There is an ironing room on each floor. 15. Damage to a room is shared equally by the students who live in it. 16. Rooms can be changed only in the first two weeks of a term.

Leaving. 17. A student who leaves the hostel must give 30 days' written notice. 18. The deposit is returned within 45 days of leaving, after unpaid fees and damage are taken off. 19. If the notice is shorter than rule 17 asks for, the hostel keeps half of the deposit.

Other. 20. In exam weeks, the gates close at 8:30 pm and rule 6 does not apply. 21. Complaints go in the complaints book, and the warden replies within three working days. 22. These rules may be changed with seven days' notice on the board.
```

</div>

**You should see** about seven topics with their numbers. Now you know where things are, and you know if a part went missing on the way in. Is rule 22 there?

## Step 2. Ask, and Ask for the Place (6 minutes)

In the same chat, send all five questions with this pattern:

<div class="cw-prompt" data-cw-label="Copy this">

```text
Answer these questions using only the rules above.
For each one, give me three lines:
Answer:
Rule numbers:
Exact words from the rules:
If the rules don't say, write "The rules don't say." Check whether a later rule changes the answer.

1. A student pays the term fee on day 15. How much do they pay in total?
2. It is an exam week. A final-year student signs the late register at 5 pm. Can they come back at 10 pm?
3. A student is away for six days and hands in the refund form one day before leaving. How much mess refund do they get?
4. A student leaves after giving 12 days' notice. Nothing is unpaid or damaged. How much of the deposit do they get back?
5. Can a student keep a small fridge in the room?
```

</div>

While it works, find the answers yourself. You have the map, so it's quick.

## Step 3. Check the Places, Not Only the Answers (5 minutes)

Take each "exact words" line and find it in the handbook. On a phone, open your browser's menu and choose **Find in page** (in Safari, **Find on Page**). Then compare with the key.

<details class="cw-key"><summary>Open the answer key</summary>

| Question | Answer | Rules |
|---|---|---|
| 1 | ₹18,500. Days 11 to 15 are five late days, so ₹18,000 + 5 × ₹100 | 1 and 2 |
| 2 | No. In exam weeks the gates close at 8:30 pm, and rule 6 doesn't apply | 20, which switches off 6 |
| 3 | Nothing. Six days is long enough, but the form came too late | 12 and 13 |
| 4 | ₹2,500. The notice is shorter than 30 days, so half of ₹5,000 is kept | 4, 17, 18 and 19 |
| 5 | The rules don't say. Rule 14 names kettles, irons and heaters. Ask the warden | None |

</details>

Look at the pattern. **For all of the first four, the first rule you find isn't enough.** An answer that stops there sounds complete and is wrong.

## Step 4. Hunt for Exceptions (3 minutes)

<div class="cw-prompt" data-cw-label="Copy this">

```text
Which rules change, limit or switch off another rule? List them as pairs, with one line on what changes.
```

</div>

**You should see** pairs such as 6 and 7, 12 and 13, 17 and 19, and 20 with 5 and 6. This is a question worth asking of any contract, tender or regulation, because the exceptions are where people get hurt.

## Check Yourself

An answer from a document is ready to pass on when:

1. **It has a place:** a rule, page or section number.
2. **The words are really there.** You found them yourself.
3. **You looked for a later rule** that changes it.

If the quoted words aren't in the document, throw the answer away, even if you like it.

## Why It Worked

You put the document in front of the AI, as in lesson 4. Then you made every answer point back to it. A **quotation** can be checked in seconds. "Trust me" can't.

Long files have a limit of their own. An AI can only keep so much text in view at once. Google says that responses can miss details in large files, and suggests uploading smaller files with less content ([Gemini Apps Help on files](https://support.google.com/gemini/answer/14903178)). So for a 200-page report, find the right chapter first, and work on that.

## Now Yours (10 minutes)

Find a real document of about 20 pages that anyone may read, such as your university's exam regulations, a public tender, or the annual report of a company you'd like to work for. Then:

1. In Gemini, tap **Add files** and attach it. You have to be signed in. If the file is very long, use one chapter.
2. Ask for the map, with page numbers.
3. Ask three questions that you'd really want answered, with the page and the exact words.
4. Open each page and find the words.

Page numbers go wrong more often than words do, because the number printed on the page and the page of the file can differ. If the words aren't on that page, search for them before you decide they were made up.

## Keep This

<div class="cw-prompt" data-cw-label="Copy this into your notes">

```text
The document, and my three questions:
Which answer was wrong or had the wrong place:
The later rule or exception I found:
```

</div>

## If Something Went Wrong

| What happened | What to do |
|---|---|
| The quoted words are close, but not the same | Send "Copy the exact words, don't rewrite them" and search again |
| It answered question 5 with yes or no | Send "Which rule says that?" |
| It won't take your file | Try a smaller file, or paste the pages you need as text |
| The PDF is a scan and the answers are strange | Type out the paragraph you need, and ask about that |

## Got Stuck?

If a step confused you, the lesson is at fault, not you. Please send this to the person who shared the course with you. Leave out anything private.

<div class="cw-prompt" data-cw-label="Copy this, fill it in and send it">

```text
AI at Work, lesson 7
The step where I got stuck:
What I expected to happen:
What happened:
```

</div>

## Common Mistakes
- **Passing on a summary as if you had read it:** the first question will be about the part that it left out.
- **Checking the answer and not the words:** a right-looking answer with an invented quotation is a warning about all the others.
- **Uploading a document that isn't yours to share:** lesson 5 applies to whole files too.

## Key Takeaways
- Map first, then questions, then places.
- "Rule number and exact words" turns an answer into something you can check.
- The rule that matters is often the second one.

## Next Lesson
Words are only half of what a junior gets. In **Make Sense of a Table**, you'll do the same with numbers, and find the mistake that someone typed in.
