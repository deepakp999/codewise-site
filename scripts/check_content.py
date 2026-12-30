#!/usr/bin/env python3
"""Structural checks for Codewise course content. Standard library only.

Run from the repo root:  python3 scripts/check_content.py
Exit code 1 if any error is found. Warnings never fail the run.
"""
import datetime as dt
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(ROOT, "content")
REQUIRED = ["title", "description", "order", "module", "module_title", "tags", "prev_slug", "next_slug"]
REVIEW_DAYS = 183

errors, warnings, due = [], [], []


def frontmatter(text):
    m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    if not m:
        return None
    fm = {}
    for line in m.group(1).splitlines():
        km = re.match(r"^([A-Za-z_]+):\s*(.*)$", line)
        if km:
            v = km.group(2).strip()
            if v in ("null", "~", ""):
                v = None
            elif len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
                v = v[1:-1]
            fm[km.group(1)] = v
    return fm


def valid_date(value):
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return None
    try:
        return dt.date.fromisoformat(value)
    except ValueError:
        return None


def main():
    today = dt.date.today()
    with open(os.path.join(CONTENT, "courses.json"), encoding="utf-8") as f:
        courses = json.load(f)
    for course in courses:
        if course.get("status") not in ("active", "unlisted"):
            continue
        cid = course["id"]
        meta_path = os.path.join(CONTENT, cid, "_meta.json")
        if not os.path.exists(meta_path):
            errors.append(f"{cid}: missing _meta.json")
            continue
        with open(meta_path, encoding="utf-8") as f:
            meta = json.load(f)

        reviewed = meta.get("lastReviewed")
        if reviewed is None:
            due.append(f"{cid}: no lastReviewed date")
        else:
            d = valid_date(reviewed)
            if d is None:
                errors.append(f"{cid}: lastReviewed '{reviewed}' is not a real YYYY-MM-DD date")
            elif d > today:
                errors.append(f"{cid}: lastReviewed {reviewed} is in the future")
            elif (today - d).days > REVIEW_DAYS:
                due.append(f"{cid}: last reviewed {reviewed}, more than 6 months ago")
        author = meta.get("author")
        if author is not None and not (isinstance(author, dict) and author.get("name")):
            errors.append(f"{cid}: author must be an object with a name")

        lessons = [l for m in meta.get("modules", []) for l in m.get("lessons", [])]
        module_of = {l["slug"]: m for m in meta.get("modules", []) for l in m.get("lessons", [])}
        if course.get("lessonCount") != len(lessons):
            errors.append(f"{cid}: courses.json says {course.get('lessonCount')} lessons, _meta.json lists {len(lessons)}")
        slugs = [l["slug"] for l in lessons]
        if len(set(slugs)) != len(slugs):
            errors.append(f"{cid}: duplicate slugs in _meta.json")

        unsourced = 0
        for i, lesson in enumerate(lessons):
            where = f"{cid}/{lesson.get('file')}"
            path = os.path.join(CONTENT, cid, lesson.get("file", ""))
            if not os.path.isfile(path):
                errors.append(f"{where}: file listed in _meta.json does not exist")
                continue
            if not lesson["file"].endswith(f"-{lesson['slug']}.md"):
                errors.append(f"{where}: file name does not end with the slug '{lesson['slug']}'")
            with open(path, encoding="utf-8") as f:
                text = f.read()
            fm = frontmatter(text)
            if fm is None:
                errors.append(f"{where}: no frontmatter")
                continue
            for key in REQUIRED:
                if key not in fm:
                    errors.append(f"{where}: frontmatter missing '{key}'")
            mod = module_of[lesson["slug"]]
            if fm.get("module") != mod.get("id"):
                errors.append(f"{where}: module '{fm.get('module')}' should be '{mod.get('id')}' as in _meta.json")
            if fm.get("module_title") != mod.get("title"):
                warnings.append(f"{where}: module_title differs from _meta.json ('{mod.get('title')}')")
            if str(fm.get("order")) != str(i + 1):
                warnings.append(f"{where}: order {fm.get('order')} but position {i + 1} in _meta.json")
            want_prev = slugs[i - 1] if i > 0 else None
            want_next = slugs[i + 1] if i + 1 < len(slugs) else None
            if fm.get("prev_slug") != want_prev:
                errors.append(f"{where}: prev_slug '{fm.get('prev_slug')}' should be '{want_prev}'")
            if fm.get("next_slug") != want_next:
                errors.append(f"{where}: next_slug '{fm.get('next_slug')}' should be '{want_next}'")
            if fm.get("last_reviewed") is not None and valid_date(fm["last_reviewed"]) is None:
                errors.append(f"{where}: last_reviewed '{fm['last_reviewed']}' is not a real YYYY-MM-DD date")
            if re.search(r"\b20\d\d\b", fm.get("title") or ""):
                warnings.append(f"{where}: title contains a year, which dates fast")

            body = text.split("\n---\n", 1)[-1]
            in_code = False
            for line in body.splitlines():
                if line.lstrip().startswith("```"):
                    in_code = not in_code
                    continue
                if not in_code and re.search(r"\d+(\.\d+)?%", line) and "](" not in line:
                    unsourced += 1
        if unsourced:
            warnings.append(f"{cid}: {unsourced} lines with a percentage and no link (check each has a source)")

    for label, items in (("ERROR", errors), ("WARN", warnings), ("REVIEW DUE", due)):
        for item in items:
            print(f"{label}: {item}")
    print(f"\n{len(errors)} errors, {len(warnings)} warnings, {len(due)} courses due for review")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
