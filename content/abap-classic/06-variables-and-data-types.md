---
title: "Variables, Data Types, and Constants in ABAP"
description: "Learn ABAP's type system compared to Python and Java. Master DATA declarations, elementary types, constants, inline declarations, and the TYPE keyword."
order: 6
module: "abap-fundamentals"
module_title: "ABAP Language Fundamentals"
tags: ["abap", "variables", "data types", "constants", "beginner"]
prev_slug: "free-sap-practice-system"
next_slug: "strings-and-string-operations"
---

# Variables, Data Types, and Constants

## What You'll Learn
- How to declare variables with DATA
- The elementary ABAP data types and their Python/Java equivalents
- Constants, inline declarations, and references to ABAP Dictionary types
- The system fields (`sy-`) you'll use every day
- How ABAP's strict typing and automatic conversion work together

The examples are SE38 reports. On the free BTP trial, run them inside a console class as shown in **Lesson 5** (`WRITE` becomes `out->write( )`, and `sy-datum`/`sy-uzeit` become `cl_abap_context_info` calls).

## Declaring Variables with DATA

In ABAP, every variable is declared before use with `DATA`. We continue with Alice from the course's employee list:

```abap
REPORT z_variables.

* Single variable declaration
DATA lv_name TYPE string.
lv_name = `Alice`.

* Declaration with a start value
DATA lv_age TYPE i VALUE 30.

* Several declarations chained with a colon
DATA: lv_city   TYPE string VALUE `Mumbai`,
      lv_salary TYPE p LENGTH 8 DECIMALS 2 VALUE '120000.00',
      lv_active TYPE abap_bool VALUE abap_true.

WRITE: / 'Name:', lv_name.
WRITE: / 'Age:', lv_age.
WRITE: / 'City:', lv_city.
WRITE: / 'Salary:', lv_salary.
WRITE: / 'Active:', lv_active.
```

### Output (illustrative; not executed)
```
Name: Alice
Age:          30
City: Mumbai
Salary:        120,000.00
Active: X
```

As in Lesson 4, `WRITE` right-aligns numbers in a fixed-width field and uses your user settings for separators.

**Coming from Python:** In Python you write `name = "Alice"`. ABAP wants the type first: `DATA lv_name TYPE string.` then `lv_name = 'Alice'.` That's close to Java's `String name = "Alice";`, just wordier.

## Elementary Data Types

### Numeric Types

```abap
DATA: lv_integer TYPE i VALUE 42,                           " 4-byte integer
      lv_int8    TYPE int8 VALUE 9999999999,                " 8-byte integer
      lv_packed  TYPE p LENGTH 8 DECIMALS 2 VALUE '12345.67', " Packed decimal
      lv_float   TYPE f VALUE '3.14159'.                    " Binary floating point

WRITE / |Integer: { lv_integer }|.
WRITE / |Int8: { lv_int8 }|.
WRITE / |Packed: { lv_packed }|.
WRITE / |Float: { lv_float }|.
```

### Output (illustrative; not executed)
```
Integer: 42
Int8: 9999999999
Packed: 12345.67
Float: 3.1415899999999999
```

The float line isn't a typo. `3.14159` has no exact binary representation, and a string template shows a type `f` value with 17 significant digits ([SAP's string processing cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/07_String_Processing.md) shows `1 / 3` as `0.33333333333333331`). The packed number prints exactly what you stored.

A number with decimals can't be written as a numeric literal in ABAP: `'12345.67'` is a text literal that ABAP converts to the target type. Numeric literals (`42`) are whole numbers only.

**When to use which:**
- `i`: counters, loop indexes, quantities (−2,147,483,648 to 2,147,483,647)
- `int8`: whole numbers beyond that range
- `p`: money and other exact decimals. `LENGTH 8` gives 15 digits, and `DECIMALS 2` puts two of them after the point
- `f`: scientific values where tiny rounding errors don't matter (rare in business code)

**Rule:** don't use `f` for money. In binary floating point, 0.1 + 0.2 isn't exactly 0.3, and a CFO will notice a cent going missing. Packed numbers calculate in decimal and are exact.

### Character Types

```abap
DATA: lv_char5  TYPE c LENGTH 5 VALUE 'HELLO',      " Fixed length, padded with blanks
      lv_string TYPE string VALUE `Hello World`,    " Variable length
      lv_numc4  TYPE n LENGTH 4 VALUE '0042'.       " Numeric text, keeps leading zeros

WRITE: / 'Char5:', lv_char5.
WRITE: / 'String:', lv_string.
WRITE: / 'Numc4:', lv_numc4.
```

### Output (illustrative; not executed)
```
Char5: HELLO
String: Hello World
Numc4: 0042
```

**`c` vs `string`:** Use `c` when the value has a fixed maximum length: country codes (2), plant codes (4), material numbers (18 characters in ECC; up to 40 in S/4HANA once the [extended material number](https://answers.sap.com/t5/enterprise-resource-planning-blogs-by-members/material-number-field-length-extension/ba-p/13294583) is activated). Use `string` for free text such as names and descriptions.

**`n` (numeric text):** looks like a number but is text that holds only digits. `'0042'` stays `'0042'`. SAP uses it for document numbers and IDs, never for calculations.

### Date and Time Types

```abap
DATA: lv_date TYPE d VALUE '20260412',   " Date: YYYYMMDD
      lv_time TYPE t VALUE '143000'.     " Time: HHMMSS

WRITE: / 'Date:', lv_date.
WRITE: / 'Time:', lv_time.

* System fields for the current date and time
WRITE: / 'Today:', sy-datum.
WRITE: / 'Now:', sy-uzeit.
```

### Output (illustrative; not executed)
```
Date: 12.04.2026
Time: 14:30:00
Today: 23.12.2026
Now: 15:30:45
```

`WRITE` formats `d` and `t` fields using your user's date format, so you may see `04/12/2026` instead. Internally a date is always the eight characters `20260412`.

You can calculate with dates. Adding a number adds days:

```abap
DATA: lv_today    TYPE d,
      lv_tomorrow TYPE d.

lv_today = sy-datum.
lv_tomorrow = lv_today + 1.  " Add one day; month and year ends are handled

WRITE / |Today: { lv_today DATE = ISO }, tomorrow: { lv_tomorrow DATE = ISO }|.
```

### Boolean Type

```abap
DATA lv_flag TYPE abap_bool.

lv_flag = abap_true.   " 'X'
WRITE: / 'Flag:', lv_flag.

IF lv_flag = abap_true.
  WRITE / 'Flag is true'.
ENDIF.

lv_flag = abap_false.  " ' ' (blank)
```

ABAP has no real boolean type. `abap_bool` is a one-character field: `'X'` means true and a blank means false. You'll see `'X'` and `' '` flags everywhere in SAP function modules.

## Constants

```abap
CONSTANTS: lc_pi       TYPE p LENGTH 8 DECIMALS 5 VALUE '3.14159',
           lc_company  TYPE string VALUE `TechMart`,
           lc_max_rows TYPE i VALUE 1000.

WRITE / |Pi: { lc_pi }|.
WRITE / |Company: { lc_company }|.

* This would be a syntax error:
* lc_pi = 3.
```

Constants (prefix `lc_` for local constants) get their value at declaration and can't change.

## Inline Declarations

Since ABAP release 7.40, you can declare a variable where you first assign it, and ABAP derives the type ([SAP release notes](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/33_ABAP_Release_News.md)):

```abap
* Classic style
DATA lv_result TYPE i.
lv_result = 42.

* Inline: type i derived from the literal
DATA(lv_result2) = 42.

* Inline from a function: strlen returns type i
DATA(lv_length) = strlen( `Hello World` ).

WRITE / |Result: { lv_result2 }|.
WRITE / |Length: { lv_length }|.
```

### Output (illustrative; not executed)
```
Result: 42
Length: 11
```

Inline declarations are shorter. Classic `DATA` blocks at the top of a program are still common, and you'll read plenty of them in existing code.

**Watch the derived type.** `DATA(lv_text) = 'Hello'.` gives a `c` field of length 5, not a `string`. Use backquotes, `` DATA(lv_text) = `Hello`. ``, when you want a string.

## TYPE — Referencing ABAP Dictionary Types

Instead of built-in types, you can use types defined in the ABAP Dictionary (Lesson 13):

```abap
* Data elements from SAP standard
DATA: lv_customer_id TYPE kunnr,     " Customer number
      lv_material    TYPE matnr,     " Material number
      lv_amount      TYPE netwr_ap.  " Net value of a sales order item

* A structure with all fields of table KNA1 (customer master)
DATA ls_customer TYPE kna1.
```

Using `matnr` instead of `TYPE c LENGTH 18` pays off exactly when SAP changes things: when a system switches to 40-character material numbers, every variable typed with `matnr` follows automatically. These dictionary types exist in ECC and S/4HANA systems, not on the BTP trial.

## System Fields (sy-)

ABAP fills a set of system fields, all components of the structure `sy`:

```abap
WRITE: / 'Date:', sy-datum.          " Current date (application server)
WRITE: / 'Time:', sy-uzeit.          " Current time
WRITE: / 'User:', sy-uname.          " Logged-on user
WRITE: / 'Program:', sy-repid.       " Current program
WRITE: / 'System ID:', sy-sysid.     " For example DEV, QAS or PRD
WRITE: / 'Client:', sy-mandt.        " For example 100
WRITE: / 'Return code:', sy-subrc.   " Result of the last statement that sets it
```

`sy-subrc` matters most. Statements such as `READ TABLE`, `SELECT` and `FIND` set it to `0` on success and to another value (often `4`) when nothing was found. You'll check it constantly.

## Type Conversion

ABAP converts between compatible types automatically, following fixed conversion rules:

```abap
DATA: lv_number TYPE i VALUE 42,
      lv_text   TYPE string.

* Implicit conversion
lv_text = lv_number.

* Explicit conversion with the CONV operator
lv_text = CONV string( lv_number ).

* A string template, often the clearest for output
lv_text = |{ lv_number }|.

WRITE / |Number as text: { lv_text }|.
```

### Output (illustrative; not executed)
```
Number as text: 42
```

The conversion rules hold some surprises: copy the integer `-1` into a `TYPE c LENGTH 5` field and you get `'   1-'`, with the minus sign at the end ([SAP's data types cheat sheet](https://github.com/SAP-samples/abap-cheat-sheets/blob/main/16_Data_Types_and_Objects.md)). String templates are the safer choice when you build text for people.

## Common Mistakes

- **Using `f` for currency amounts.** Use `p` with `DECIMALS 2`.
- **Writing a decimal number without quotes.** `lv_x = 1.5.` is a syntax error: the period ends the statement. Write `lv_x = '1.5'.`
- **Forgetting that `c` is blank-padded.** A `TYPE c LENGTH 10` holding `'Hello'` is really `'Hello     '`. Most operations ignore trailing blanks of `c` fields, which can surprise you (Lesson 7).
- **Relying on start values without saying so.** ABAP initializes every variable (`i` = 0, `string` = empty, `d` = `'00000000'`). Set a `VALUE` when the start value matters, so readers see it.
- **Calculating with `n`.** `TYPE n` is text. Use `i` or `p` for numbers you calculate with.

## Practice

**1. Declare Bob, the second employee in the course's list: name `Bob`, department `Marketing`, salary 95,000.00 as a packed number, and an active flag set to true. Print one line: `Bob (Marketing): 95000.00, active: X`.**

<details><summary>Show answer</summary>

```abap
REPORT z_practice_bob.

DATA: lv_name       TYPE string VALUE `Bob`,
      lv_department TYPE string VALUE `Marketing`,
      lv_salary     TYPE p LENGTH 8 DECIMALS 2 VALUE '95000.00',
      lv_active     TYPE abap_bool VALUE abap_true.

WRITE / |{ lv_name } ({ lv_department }): { lv_salary }, active: { lv_active }|.
```

</details>

**2. Using a date variable, print the date 30 days after 15 January 2020 (Alice's hire date) in ISO format.**

<details><summary>Show answer</summary>

```abap
REPORT z_practice_dates.

DATA: lv_start TYPE d VALUE '20200115',
      lv_later TYPE d.

lv_later = lv_start + 30.
WRITE / |30 days after { lv_start DATE = ISO }: { lv_later DATE = ISO }|.
```

Output (illustrative; not executed): `30 days after 2020-01-15: 2020-02-14`. January has 31 days, so day 30 after the 15th is 14 February.

</details>

**3. What type does each inline declaration get?**

```abap
DATA(a) = 7.
DATA(b) = 'ABAP'.
DATA(c) = `ABAP`.
DATA(d) = strlen( `ABAP` ).
```

<details><summary>Show answer</summary>

`a` is `i` (a numeric literal), `b` is `c` with length 4 (a text field literal in single quotes), `c` is `string` (a text string literal in backquotes), and `d` is `i` (the return type of `strlen`).

</details>

## Key Takeaways

- Declare variables with `DATA` and constants with `CONSTANTS`; prefixes like `lv_` and `lc_` are a convention.
- Use `p` with `DECIMALS` for money, `i` for whole numbers, `string` for free text, `c` for fixed-length codes and `n` for digit-only IDs.
- `d` stores dates as `YYYYMMDD` and `t` stores times as `HHMMSS`; adding a number to a date adds days.
- Decimal values are written as text literals (`'12.5'`); numeric literals are whole numbers.
- Inline declarations (`DATA(lv_x) = ...`) exist since release 7.40; the type comes from the right-hand side.
- Reference ABAP Dictionary types (`kunnr`, `matnr`) when working with SAP data, so your code follows SAP's definitions.

## Next Lesson

You can declare variables. Now let's work with text. In **Lesson 7: Strings and String Operations**, we'll learn concatenation, searching, replacing, and ABAP's string templates.
