---
title: "Strings and String Operations in ABAP"
description: "Master ABAP string handling: concatenation, FIND, REPLACE, SUBSTRING, string templates, and comparisons — with Python equivalents."
order: 7
module: "abap-fundamentals"
module_title: "ABAP Language Fundamentals"
tags: ["abap", "strings", "string templates", "concatenation", "beginner"]
prev_slug: "variables-and-data-types"
next_slug: "control-flow"
---

# Strings and String Operations

## What You'll Learn
- String concatenation — classic and modern syntax
- Searching and replacing within strings
- Substrings and string length
- String templates (ABAP's f-strings)
- Case conversion, trimming, and splitting
- Why trailing blanks of `c` fields disappear, and how that bites the `&&` operator

Each code block is a separate example: paste it after a `REPORT` line in its own program (some reuse names like `lv_text`). Lesson 5 shows how to run them as a console class on the BTP trial.

## Two String Types

ABAP has two kinds of character data (from Lesson 6), and two kinds of literals to match:

```abap
DATA: lv_fixed   TYPE c LENGTH 20 VALUE 'Hello',        " Fixed length, padded with blanks
      lv_dynamic TYPE string VALUE `Hello World`.       " Variable length, no padding
```

- `'...'` (single quotes) is a **text field literal** of type `c`.
- `` `...` `` (backquotes) is a **text string literal** of type `string`.

The difference matters because of one rule from [SAP's string processing cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/07_String_Processing.md): for `c` fields, *trailing blanks are ignored in most operand positions*, even in literals. A `string` keeps every blank.

For most string work, use `string` and backquotes. Fixed-length `c` is for SAP fields such as material numbers and document IDs.

## Concatenation

### Classic ABAP — CONCATENATE

```abap
DATA: lv_first  TYPE string VALUE `Hello`,
      lv_second TYPE string VALUE `World`,
      lv_result TYPE string.

CONCATENATE lv_first lv_second INTO lv_result SEPARATED BY ` `.
WRITE / lv_result.
```

### Output (illustrative; not executed)
```
Hello World
```

### Modern ABAP — String Templates (The Better Way)

String templates use `|...|` with `{ }` for embedded expressions — like Python's f-strings:

```abap
DATA: lv_name   TYPE string VALUE `Alice`,
      lv_age    TYPE i VALUE 30,
      lv_salary TYPE p LENGTH 8 DECIMALS 2 VALUE '120000.00'.

DATA(lv_message) = |Employee { lv_name } is { lv_age } years old.|.
WRITE / lv_message.

* With a formatting option: no decimals
DATA(lv_report) = |Salary: { lv_salary DECIMALS = 0 }|.
WRITE / lv_report.

* Several expressions, and the user's number format
DATA(lv_greeting) = |Hello { lv_name }! You earn { lv_salary NUMBER = USER } per year.|.
WRITE / lv_greeting.
```

### Output (illustrative; not executed)
```
Employee Alice is 30 years old.
Salary: 120000
Hello Alice! You earn 120,000.00 per year.
```

By default a string template prints numbers with a period and no thousands separators. `NUMBER = USER` uses the separators from your user settings ([SAP cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/07_String_Processing.md)), so a German-style user sees `120.000,00`.

**Coming from Python:** Python f-strings use `f"Hello {name}"`. ABAP string templates use `|Hello { name }|`. Same concept, different delimiters.

### The && Operator and the Disappearing Blank

`&&` joins character operands into a `string`. Here's a classic trap:

```abap
DATA(lv_wrong) = 'Hello' && ' ' && 'World'.
WRITE / lv_wrong.
```

### Output (illustrative; not executed)
```
HelloWorld
```

The middle operand `' '` is a text field literal of type `c`, and `&&` ignores trailing blanks of `c` operands. A one-blank `c` field is all trailing blank, so it contributes nothing. SAP's cheat sheet shows the same effect: `'AB' && 'AP' && '           '` has length 4.

Two ways to get the space you meant:

```abap
DATA(lv_first) = `Hello`.
DATA(lv_second) = `World`.

* 1. Backquotes: a string literal keeps its blank
DATA(lv_right1) = lv_first && ` ` && lv_second.

* 2. A string template: the blank is part of the template text
DATA(lv_right2) = |{ lv_first } { lv_second }|.

WRITE / lv_right1.
WRITE / lv_right2.
```

### Output (illustrative; not executed)
```
Hello World
Hello World
```

The classic `CONCATENATE ... SEPARATED BY` above works too. For fixed text with no variables at all, a backquote literal (`` `Hello World` ``) is better than a template, which SAP's cheat sheet notes is evaluated at runtime.

## String Length

```abap
DATA lv_text TYPE string VALUE `Hello World`.

DATA(lv_len) = strlen( lv_text ).
WRITE / |Length: { lv_len }|.
```

### Output (illustrative; not executed)
```
Length: 11
```

**Watch out with fixed-length fields:**

```abap
DATA lv_fixed TYPE c LENGTH 20 VALUE 'Hello'.
DATA(lv_len_fixed) = strlen( lv_fixed ).
WRITE / |Fixed length: { lv_len_fixed }|.  " 5, not 20: trailing blanks of c are ignored

DATA(lv_len_str) = strlen( `Hello   ` ).
WRITE / |String length: { lv_len_str }|.   " 8: a string keeps its trailing blanks
```

## Searching in Strings

### FIND — locate a substring

```abap
DATA lv_text TYPE string VALUE `The quick brown fox jumps`.

* Find the position of a substring
FIND `brown` IN lv_text MATCH OFFSET DATA(lv_offset) MATCH LENGTH DATA(lv_match_len).

IF sy-subrc = 0.
  WRITE: / |Found 'brown' at position { lv_offset }, length { lv_match_len }|.
ELSE.
  WRITE: / 'Not found'.
ENDIF.
```

### Output (illustrative; not executed)
```
Found 'brown' at position 10, length 5
```

Offsets count from 0: `T` is at offset 0, and `b` of `brown` at offset 10.

### FIND with COUNT

```abap
DATA lv_text TYPE string VALUE `abcabcabc`.

FIND ALL OCCURRENCES OF `abc` IN lv_text MATCH COUNT DATA(lv_count).
WRITE: / |Found { lv_count } occurrences|.
```

### Output (illustrative; not executed)
```
Found 3 occurrences
```

### CS and CP — Comparison Operators

```abap
DATA lv_text TYPE string VALUE `Hello World`.

IF lv_text CS `world`.   " CS = contains string (not case-sensitive)
  WRITE / 'Contains "world"'.
ENDIF.

IF lv_text CP `*World`.  " CP = conforms to pattern (* = any characters)
  WRITE / 'Ends with "World"'.
ENDIF.
```

### Output (illustrative; not executed)
```
Contains "world"
Ends with "World"
```

## Replacing in Strings

```abap
DATA lv_text TYPE string VALUE `Hello World`.

* Replace the first occurrence
REPLACE `World` IN lv_text WITH `ABAP`.
WRITE / lv_text.

* Replace all occurrences
DATA lv_text2 TYPE string VALUE `aaa-bbb-ccc`.
REPLACE ALL OCCURRENCES OF `-` IN lv_text2 WITH `_`.
WRITE / lv_text2.
```

### Output (illustrative; not executed)
```
Hello ABAP
aaa_bbb_ccc
```

## Substrings

```abap
DATA lv_text TYPE string VALUE `Hello World`.

* The substring function: offset 6, length 5
DATA(lv_sub) = substring( val = lv_text off = 6 len = 5 ).
WRITE / |Substring: { lv_sub }|.

* Offset/length access on a fixed-length field: field+offset(length)
DATA lv_code TYPE c LENGTH 10 VALUE 'IN-MUM-001'.
WRITE / |City code: { lv_code+3(3) }|.
```

### Output (illustrative; not executed)
```
Substring: World
City code: MUM
```

You'll see `field+offset(length)` all over classic code, mostly on `c` fields such as document numbers. If the offset or length runs past the end, you get a runtime error, so check lengths first.

## Case Conversion

```abap
DATA lv_text TYPE string VALUE `Hello World`.

* Convert to uppercase
DATA(lv_upper) = to_upper( lv_text ).
WRITE: / 'Upper:', lv_upper.

* Convert to lowercase
DATA(lv_lower) = to_lower( lv_text ).
WRITE: / 'Lower:', lv_lower.

* Classic syntax (modifies in place)
TRANSLATE lv_text TO UPPER CASE.
WRITE: / 'Translated:', lv_text.
```

### Output (illustrative; not executed)
```
Upper: HELLO WORLD
Lower: hello world
Translated: HELLO WORLD
```

## Trimming

```abap
DATA lv_padded TYPE string VALUE `   Hello   `.

* Trim both sides
DATA(lv_trimmed) = condense( lv_padded ).
WRITE / |'{ lv_trimmed }'|.

* condense also collapses inner runs of blanks
DATA lv_spaced TYPE string VALUE `New    York`.
DATA(lv_condensed) = condense( lv_spaced ).
WRITE / |'{ lv_condensed }'|.

* Trim the edges only: from = `` keeps inner blanks
DATA(lv_edges_only) = condense( val = `  New    York  ` from = `` ).
WRITE / |'{ lv_edges_only }'|.
```

### Output (illustrative; not executed)
```
'Hello'
'New York'
'New    York'
```

By default `condense` removes leading and trailing blanks and replaces inner runs of blanks with one blank. Passing an empty string as `from` (two backquotes with nothing between them, as in the code) switches off the inner replacement, as in SAP's cheat sheet example.

## Splitting

```abap
DATA lv_csv TYPE string VALUE `Alice,30,Engineering,Mumbai`.

SPLIT lv_csv AT `,` INTO DATA(lv_name) DATA(lv_age) DATA(lv_dept) DATA(lv_city).
WRITE / |Name: { lv_name }|.
WRITE / |Age: { lv_age }|.
WRITE / |Dept: { lv_dept }|.
WRITE / |City: { lv_city }|.
```

### Output (illustrative; not executed)
```
Name: Alice
Age: 30
Dept: Engineering
City: Mumbai
```

### Split into an internal table

```abap
DATA: lv_text  TYPE string VALUE `one:two:three:four`,
      lt_parts TYPE TABLE OF string.

SPLIT lv_text AT `:` INTO TABLE lt_parts.

LOOP AT lt_parts INTO DATA(lv_part).
  WRITE: / lv_part.
ENDLOOP.
```

### Output (illustrative; not executed)
```
one
two
three
four
```

## String Comparison Quick Reference

| Operator | Meaning | Case-sensitive? |
|---|---|---|
| `=` / `<>` | Equal / not equal | Yes |
| `CS` / `NS` | Contains string / contains no string | No |
| `CP` / `NP` | Conforms to pattern / doesn't (`*` any sequence, `+` one character, `#` escapes) | No, except characters marked with `#` |
| `CA` / `NA` | Contains any / contains not any of the characters | Yes |
| `CO` / `CN` | Contains only / contains not only the characters | Yes |

After `CS`, `CP`, `CA` and `CO`, the system field `sy-fdpos` holds an offset (for example, where the substring was found). The case rules come from SAP's [string processing cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/07_String_Processing.md).

## Common Mistakes

- **Using `CONCATENATE` when string templates are cleaner.** `|Hello { lv_name }|` is more readable than `CONCATENATE 'Hello' lv_name INTO result SEPARATED BY ' '`. Use string templates for modern ABAP.
- **Forgetting that `condense` removes internal spaces too.** If you have `'New  York'` (two spaces) and condense it, you get `'New York'` (one space). Sometimes that's not what you want.
- **Expecting `' '` to be a blank in `&&`.** `'a' && ' ' && 'b'` gives `ab`. Use `` ` ` `` or a string template.
- **Off-by-one errors in offsets.** ABAP offsets are zero-based, like Python: in `'Hello'`, offset 0 is `H`. The `+offset(length)` syntax is ABAP's own.
- **Comparing strings without considering case.** `` `Hello` = `hello` `` is **false** (case-sensitive). Use `to_upper( )` on both sides, or `CS` for a case-insensitive containment check.

## Practice

**1. Split the record `` `Bob,Marketing,95000` `` and print `Bob works in MARKETING and earns 95000.` with the department in capitals.**

<details><summary>Show answer</summary>

```abap
REPORT z_practice_split.

DATA lv_record TYPE string VALUE `Bob,Marketing,95000`.

SPLIT lv_record AT `,` INTO DATA(lv_name) DATA(lv_dept) DATA(lv_salary).
WRITE / |{ lv_name } works in { to_upper( lv_dept ) } and earns { lv_salary }.|.
```

A function call like `to_upper( )` can go straight into a template's `{ }`.

</details>

**2. A colleague wrote this and gets `Dept:Engineering`. Why, and how do you fix it?**

```abap
DATA lv_dept TYPE string VALUE `Engineering`.
DATA(lv_label) = 'Dept:' && ' ' && lv_dept.
```

<details><summary>Show answer</summary>

`' '` is a text field literal of type `c`, and `&&` ignores trailing blanks of `c` operands, so the blank vanishes. Either of these works:

```abap
DATA(lv_label) = `Dept:` && ` ` && lv_dept.
DATA(lv_label2) = |Dept: { lv_dept }|.
```

</details>

**3. Count how many employees in the text `` `Alice;Bob;Charlie;Diana;Eve` `` there are, using FIND, and check whether the text contains `charlie` regardless of case.**

<details><summary>Show answer</summary>

```abap
REPORT z_practice_find.

DATA lv_names TYPE string VALUE `Alice;Bob;Charlie;Diana;Eve`.

FIND ALL OCCURRENCES OF `;` IN lv_names MATCH COUNT DATA(lv_separators).
WRITE / |Employees: { lv_separators + 1 }|.

IF lv_names CS `charlie`.
  WRITE / 'Charlie is in the list'.
ENDIF.
```

Four separators mean five names. `CS` isn't case-sensitive, so `charlie` matches `Charlie`. An arithmetic expression such as `lv_separators + 1` is allowed inside a template's `{ }`.

</details>

## Key Takeaways

- Use `TYPE string` for general text, `TYPE c LENGTH n` for fixed-width SAP fields.
- String templates (`|..{ expr }..|`) are ABAP's f-strings — use them for readable concatenation.
- `FIND` searches, `REPLACE` substitutes, `SPLIT` breaks apart, `condense` trims.
- Offsets are zero-based. `strlen( )` ignores trailing blanks of `c` fields but counts them in strings.
- `&&` drops trailing blanks of `c` operands, so `'Hello' && ' ' && 'World'` gives `HelloWorld`; use backquotes or a template.
- `CS` does case-insensitive containment, `=` does case-sensitive exact comparison.
- Modern ABAP functions (`to_upper`, `to_lower`, `substring`, `condense`) are cleaner than classic statements (`TRANSLATE`, `SHIFT`).

## Next Lesson

You can work with variables and strings. In **Lesson 8: Control Flow — IF, CASE, and Loops**, we'll learn how ABAP handles branching and iteration — mapped to the Python/Java constructs you already know.
