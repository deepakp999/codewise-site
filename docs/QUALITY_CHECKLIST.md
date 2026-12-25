# Codewise quality checklist

Every change to lesson content goes through this list: new lessons, fixes, and the 6-month course reviews.
A pull request is ready for the owner only when every item below is ticked in its description.
Merging publishes to codewise.lumivoxx.com, so only the owner merges.

## A. Accuracy

- [ ] Every statistic links inline to the original publisher (not a blog quoting it), and the linked page, opened during this review, shows that exact figure.
- [ ] Statistics name their edition, for example "Deloitte, Jan 2026", because survey links often move to newer editions.
- [ ] Every product, model, version, price, law and deadline was checked against an official source opened during this review.
- [ ] Regulations give dates and the jurisdiction, and say what changed since the last review.
- [ ] Nothing is credited to a source that doesn't say it. If a claim can't be sourced, it is marked as the course's own view or removed.
- [ ] The PR description lists the sources checked.

## B. Code

- [ ] Every code block runs as shown on the version the lesson names (SQLite, Python and PySpark are run for real).
- [ ] ABAP that can't be run in the review environment is checked against SAP's documentation and listed in the PR as "not executed", so the owner can activate it on a trial system.
- [ ] Every "Expected output" block is pasted from a real run, not written by hand.
- [ ] Install and setup steps were followed from scratch on the current release.

## C. Depth and originality

- [ ] Each lesson has at least one worked example specific to its topic.
- [ ] Code lessons have practice exercises with answers.
- [ ] No padding: template sections (Common Mistakes, Key Takeaways) appear only where they add something.
- [ ] Running examples (Meridian Corp, TechMart, the store database) use the same numbers in every lesson.

## D. Structure and dates

- [ ] `python3 scripts/check_content.py` passes with no errors.
- [ ] `lastReviewed` in `content/<course>/_meta.json` is set to the date the whole course passed this checklist (YYYY-MM-DD).
- [ ] A lesson reviewed on its own gets `last_reviewed: "YYYY-MM-DD"` in its frontmatter instead.
- [ ] Titles carry no year unless the content is genuinely about that year.

## E. Second pass

- [ ] Someone other than the author (a person, or a fresh AI session given only this checklist and the changed files) re-read every changed lesson against sections A to D, and their findings are fixed.

## F. Build

- [ ] `npm run build` passes, locally or in the Cloudflare preview build for the PR branch.

## 6-month review

A course is due for review when its `lastReviewed` is more than six months old, or missing.
`python3 scripts/check_content.py` lists courses that are due.
The review re-runs this whole checklist on every lesson of the course, opens a PR with the fixes, and sets a new `lastReviewed` date.
