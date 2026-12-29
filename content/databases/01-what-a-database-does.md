---
title: "What a Database Does That a File Can't"
description: "Break a file-based shop four ways (lost sales, half-finished sales, bad values, slow lookups), then watch a database handle each one. Runs on your laptop with Python and SQLite."
order: 1
module: "why-databases-exist"
module_title: "Why Databases Exist"
tags: ["databases", "sqlite", "transactions", "acid", "beginner"]
prev_slug: null
next_slug: null
last_reviewed: "2026-12-29"
---

# What a Database Does That a File Can't

## What You'll Learn
- Why two people saving the same file can lose a sale, with nobody seeing an error
- What happens to your data when a program dies halfway through a change
- How a database refuses a bad value that a file accepts
- Why finding one row in a million can be almost instant
- When a plain file is still the better choice

## Start With a File

Say you run a small shop and need to track stock. The simplest thing that works is a file. No server, no new tool: read it, change it, save it.

That's a fair place to start, and plenty of real systems did. So let's build it, then break it four times. Each break is something databases were invented to stop, and once you've seen the four failures, most of what a database does will make sense without memorizing anything.

You need Python 3. It talks to SQLite, the database we'll use, through the [`sqlite3` module](https://docs.python.org/3/library/sqlite3.html), which most Python installs include. Run `import sqlite3; print(sqlite3.sqlite_version)` and look for 3.37 or higher. If yours is older or missing, install a current Python. We ran everything here on Python 3.13 and SQLite 3.45. Work in an empty folder, because the examples create a few files, and keep one Python session or notebook open, because each block builds on the last.

```python
import json

def load(path):
    with open(path) as f:
        return json.load(f)

def save(path, data):
    with open(path, "w") as f:
        json.dump(data, f)

save("stock.json", {"27-inch Monitor": 10, "Wireless Mouse": 40})
save("sales.json", [])

print(load("stock.json"))
```

### Expected Output
```
{'27-inch Monitor': 10, 'Wireless Mouse': 40}
```

Ten monitors and forty mice. The shop is open.

## Break 1: Two Tills, One Lost Sale

The shop has two tills. Both sell a monitor at nearly the same moment. Each till does the obvious thing: read the stock, take one off, save it.

```python
till_1 = load("stock.json")        # till 1 reads: 10 monitors
till_2 = load("stock.json")        # till 2 reads: 10 monitors

till_1["27-inch Monitor"] -= 1
save("stock.json", till_1)         # till 1 saves: 9

till_2["27-inch Monitor"] -= 1
save("stock.json", till_2)         # till 2 saves: 9

print(load("stock.json"))
```

### Expected Output
```
{'27-inch Monitor': 9, 'Wireless Mouse': 40}
```

Two monitors left the shop, and the file says one did. Follow it step by step:

| Step | Till 1 believes | Till 2 believes | The file says |
|---|---|---|---|
| Till 1 reads | 10 | | 10 |
| Till 2 reads | 10 | 10 | 10 |
| Till 1 saves | 9 | 10 | 9 |
| Till 2 saves | 9 | 9 | 9 (should be 8) |

Till 2 was working from an old copy, and its save wiped out till 1's. This is called a **lost update**. Neither till did anything wrong on its own, no error appeared, and you'd only find out when somebody counted the shelf.

## Break 2: The Program Dies Halfway

A sale is really two changes: take one off the stock, and record the sale. What if the program dies between them? A server restarts, a bug stops the program, someone closes the window.

We'll run the sale as a separate program so that it can die for real. `os._exit(1)` stops it on the spot, with no chance to clean up:

```python
import subprocess, sys

def run(program):
    subprocess.run([sys.executable, "-c", program])

save("stock.json", {"27-inch Monitor": 10, "Wireless Mouse": 40})

run("""
import json, os

with open("stock.json") as f:
    stock = json.load(f)
stock["27-inch Monitor"] -= 1
with open("stock.json", "w") as f:
    json.dump(stock, f)            # change 1: take one off the stock

os._exit(1)                        # the program dies here

with open("sales.json", "w") as f:
    json.dump([{"product": "27-inch Monitor", "quantity": 1}], f)   # change 2: never runs
""")

print("Stock:", load("stock.json"))
print("Sales:", load("sales.json"))
```

### Expected Output
```
Stock: {'27-inch Monitor': 9, 'Wireless Mouse': 40}
Sales: []
```

One monitor is gone and there's no sale to explain it. Was it stolen? Did someone miscount? The two files disagree, and nothing in either of them tells you which one is right.

It can get worse. Python's `open(path, "w")` [empties the file before writing](https://docs.python.org/3/library/functions.html#open), so a program that dies at the wrong moment can leave you with an empty stock file.

## Break 3: The File Believes Anything

Someone edits the stock and types a word where a number should be:

```python
stock = load("stock.json")
stock["Wireless Mouse"] = "forty"
save("stock.json", stock)

print(load("stock.json"))
```

### Expected Output
```
{'27-inch Monitor': 9, 'Wireless Mouse': 'forty'}
```

Saved without a murmur. A file stores whatever you hand it, because it has no idea what a stock count *is*. The failure comes later, in some other program that tries `"forty" - 1`, and whoever debugs it has to work backwards to find out when the bad value got in.

## Break 4: Finding One Thing Means Reading Everything

Small files are quick to read. So let's give the shop a million past orders and look one up:

```python
import csv, time

with open("orders.csv", "w", newline="") as f:
    writer = csv.writer(f)
    writer.writerow(["order_id", "customer_id", "amount"])
    for order_id in range(1, 1_000_001):
        writer.writerow([order_id, order_id % 5000, order_id % 400])

def find_in_file(wanted):
    rows_read = 0
    with open("orders.csv", newline="") as f:
        for row in csv.DictReader(f):
            rows_read += 1
            if row["order_id"] == str(wanted):
                return rows_read, row

start = time.perf_counter()
rows_read, row = find_in_file(987_654)
file_ms = (time.perf_counter() - start) * 1000

print(row)
print(f"Rows read: {rows_read:,}")
print(f"Time: {file_ms:.0f} ms")
```

### Expected Output
```
{'order_id': '987654', 'customer_id': '2654', 'amount': '54'}
Rows read: 987,654
Time: 1147 ms
```

Your time will differ, but the number of rows won't. To find order 987,654, the program read the 987,653 orders before it. The file has no table of contents, so the only way to find something is to start at the top. Twice the orders means about twice the wait.

## Now the Same Shop, With a Database

Here is the same stock in SQLite. A SQLite database is also just a file on your disk (`shop.db`), and that's what makes the comparison fair. What's different is that you never touch the file yourself. You ask SQLite, and SQLite applies its rules.

```python
import sqlite3

db = sqlite3.connect("shop.db")
db.executescript("""
DROP TABLE IF EXISTS stock;
DROP TABLE IF EXISTS sales;

CREATE TABLE stock (
    product_id INTEGER PRIMARY KEY,
    name       TEXT    NOT NULL,
    on_hand    INTEGER NOT NULL CHECK (on_hand >= 0)
) STRICT;

CREATE TABLE sales (
    sale_id    INTEGER PRIMARY KEY,
    product_id INTEGER NOT NULL,
    quantity   INTEGER NOT NULL CHECK (quantity > 0)
) STRICT;

INSERT INTO stock VALUES (3, '27-inch Monitor', 10), (2, 'Wireless Mouse', 40);
""")

def show():
    print("Stock:", db.execute("SELECT name, on_hand FROM stock ORDER BY name").fetchall())
    print("Sales:", db.execute("SELECT product_id, quantity FROM sales").fetchall())

show()
```

### Expected Output
```
Stock: [('27-inch Monitor', 10), ('Wireless Mouse', 40)]
Sales: []
```

New to `CREATE TABLE`? [Lesson 2 of SQL Fundamentals](/sql/tables-rows-and-keys) explains tables, types and keys. For now, notice that the table states its own rules: `on_hand` is a whole number, it can't be missing, and it can't go below zero.

### Fix 1: Ask for the Change, Don't Save the Answer

The two tills each open their own connection. Instead of reading 10 and saving 9, each one asks for "one fewer":

```python
sell_one = "UPDATE stock SET on_hand = on_hand - 1 WHERE product_id = 3"

till_1 = sqlite3.connect("shop.db")
till_2 = sqlite3.connect("shop.db")

till_1.execute(sell_one)
till_1.commit()

till_2.execute(sell_one)
till_2.commit()

show()
```

### Expected Output
```
Stock: [('27-inch Monitor', 8), ('Wireless Mouse', 40)]
Sales: []
```

Eight, which is correct. Neither till ever held a copy of the stock that could go stale. SQLite did the reading and the writing as one step, and it [allows one writer at a time](https://www.sqlite.org/whentouse.html), so the second sale starts from whatever the first one left behind.

You might object that the tills politely took turns here. They did. The worked example below removes the manners.

### Fix 2: All of It or None of It

Now the sale that dies halfway. It makes the same two changes and dies at the same point:

```python
run("""
import os, sqlite3

db = sqlite3.connect("shop.db")
db.execute("UPDATE stock SET on_hand = on_hand - 1 WHERE product_id = 3")   # change 1

os._exit(1)                                                                 # dies here

db.execute("INSERT INTO sales (product_id, quantity) VALUES (3, 1)")        # change 2
db.commit()
""")

show()
```

### Expected Output
```
Stock: [('27-inch Monitor', 8), ('Wireless Mouse', 40)]
Sales: []
```

Still eight monitors. The half-finished sale left no trace in the tables. When the program changed the stock, Python opened a **transaction**: a group of changes that count as one. Nothing in the group is final until `commit()`, and this program never got that far, so its change never became part of the database.

A crash *during* the commit is harder to survive, because some of the data may already be on disk. By default, SQLite copes by keeping the original content in a second file, called a journal, until the commit is complete. The next program to open the database finds the leftover journal and [puts the old content back](https://www.sqlite.org/atomiccommit.html). PostgreSQL solves the same problem with a log. You'll see how in Module 3.

### Fix 3: The Table Says No

Try to store a word as a count, then try to sell eleven monitors when there are eight:

```python
for change in ["UPDATE stock SET on_hand = 'forty' WHERE product_id = 2",
               "UPDATE stock SET on_hand = on_hand - 11 WHERE product_id = 3"]:
    try:
        db.execute(change)
        db.commit()
    except sqlite3.IntegrityError as error:
        db.rollback()
        print("Refused:", error)

show()
```

### Expected Output
```
Refused: cannot store TEXT value in INTEGER column stock.on_hand
Refused: CHECK constraint failed: on_hand >= 0
Stock: [('27-inch Monitor', 8), ('Wireless Mouse', 40)]
Sales: []
```

Both were refused at the moment someone tried them, with a message that says why. The rules live with the data, so every program that uses this table gets them, including the one a colleague writes next year.

One SQLite quirk: the word `STRICT` is doing real work here. Without it, SQLite would accept `'forty'` in an `INTEGER` column. [Strict tables](https://www.sqlite.org/stricttables.html) arrived in version 3.37. PostgreSQL always checks types, and MySQL refuses a value like this [in its default strict mode](https://dev.mysql.com/doc/refman/8.4/en/sql-mode.html).

### Fix 4: Go Straight to the Row

Load the same million orders into a table and look up the same one. The CSV gives us text such as `'54'`. SQLite converts it, because it's cleanly a whole number. `'forty'` isn't, so it was refused.

```python
db.executescript("""
DROP TABLE IF EXISTS orders;
CREATE TABLE orders (
    order_id    INTEGER PRIMARY KEY,
    customer_id INTEGER NOT NULL,
    amount      INTEGER NOT NULL
) STRICT;
""")
with open("orders.csv", newline="") as f:
    db.executemany("INSERT INTO orders VALUES (:order_id, :customer_id, :amount)",
                   csv.DictReader(f))

db.commit()

start = time.perf_counter()
row = db.execute("SELECT * FROM orders WHERE order_id = 987654").fetchone()
db_ms = (time.perf_counter() - start) * 1000

print(row)
print(f"Time: {db_ms:.2f} ms")
```

### Expected Output
```
(987654, 2654, 54)
Time: 0.13 ms
```

In our run that's 1,147 ms for the file and 0.13 ms for the table. Your numbers will differ, but the gap will still be huge.

`order_id` is an `INTEGER PRIMARY KEY`, and SQLite [stores the table as a tree sorted by that key](https://www.sqlite.org/lang_createtable.html). (Other databases arrange this differently, as Module 2 shows.) It works like looking up a word in a dictionary: you don't start at "aardvark", you open near the right letter and narrow down. A few steps reach any row, and with ten million orders it would still be a few steps.

To be fair to the file, part of its time is Python turning text into rows, and faster CSV readers exist. Loading the table also took a second or two, though you pay that once and not on every lookup. But even the fastest file reader has to go through everything before order 987,654. Module 2 opens up the tree and shows what it costs to keep it sorted.

## Worked Example: Four Tills, a Thousand Sales

Time to take away the good manners. Four tills run as four separate programs, all at once, and each sells 250 monitors as fast as it can. Start with 1,000 in stock and every one should go: 4 × 250 = 1,000, leaving zero.

First with the file:

```python
def run_four(program):
    tills = [subprocess.Popen([sys.executable, "-c", program], stdout=subprocess.PIPE)
             for _ in range(4)]
    print("Monitors sold:", sum(int(till.communicate()[0]) for till in tills))

save("stock.json", {"27-inch Monitor": 1000})

run_four("""
import json, time
sold = 0
give_up = time.time() + 60
while sold < 250 and time.time() < give_up:
    try:
        with open("stock.json") as f:
            stock = json.load(f)
    except json.JSONDecodeError:
        continue                                 # caught the file while empty: try again
    stock["27-inch Monitor"] -= 1
    with open("stock.json", "w") as f:
        json.dump(stock, f)
    sold += 1
print(sold)
""")

print("Monitors left, says the file:", load("stock.json")["27-inch Monitor"])
```

### Expected Output
```
Monitors sold: 1000
Monitors left, says the file: 613
```

All thousand monitors were sold, and the file says there are still 613 on the shelf. No error appeared anywhere. That's one run, and your number will differ, because it depends on which till got there first. What you won't see is the right answer, except by a fluke.

Notice the `try` in the middle. Saving empties the file for an instant, and without that retry, tills that happen to read it at that instant crash. We had to patch one break just to show you the other.

Now the same rush with the database. Each sale is one transaction that takes the monitor off the stock and records the sale:

```python
db.execute("UPDATE stock SET on_hand = 1000 WHERE product_id = 3")
db.execute("DELETE FROM sales")
db.commit()

run_four("""
import sqlite3
db = sqlite3.connect("shop.db", timeout=60)      # wait up to 60 seconds for your turn
sold = 0
while sold < 250:
    db.execute("UPDATE stock SET on_hand = on_hand - 1 WHERE product_id = 3")
    db.execute("INSERT INTO sales (product_id, quantity) VALUES (3, 1)")
    db.commit()
    sold += 1
print(sold)
""")

print("Monitors left:", db.execute("SELECT on_hand FROM stock WHERE product_id = 3").fetchone()[0])
print("Sales recorded:", db.execute("SELECT COUNT(*) FROM sales").fetchone()[0])
```

### Expected Output
```
Monitors sold: 1000
Monitors left: 0
Sales recorded: 1000
```

A thousand sold, a thousand recorded, zero left. Run it as often as you like and the numbers still add up, because each till waits for its turn and each sale goes in whole.

There is a cost, and it's worth noticing: the tills *queued*. SQLite lets one writer in at a time. For a shop that's fine. For a site with thousands of people writing at the same instant, it isn't, and SQLite's own documentation tells you to [pick a client/server database](https://www.sqlite.org/whentouse.html) instead. Letting many people write at once without breaking anything is one of the hardest things a database does, and it's what Module 3 is about.

## You've Just Met ACID

Database people sum up these promises in four letters. You don't need to memorize them. You've already seen what goes wrong without the first three, and the fourth is easy to picture. The wording here is ours, and [PostgreSQL's glossary](https://www.postgresql.org/docs/current/glossary.html) has the formal definitions:

| Letter | The promise | What it looks like when it's missing |
|---|---|---|
| **A**tomicity | All of a transaction happens, or none of it | Break 2: stock gone, no sale recorded |
| **C**onsistency | The data always obeys the rules you set | Break 3: a stock count of "forty" |
| **I**solation | Transactions running at the same time don't trip over each other. How strictly is a setting, which Module 3 covers | Break 1: two tills, one lost sale |
| **D**urability | Once committed, a change survives a crash | A receipt is printed, then the sale vanishes in a power cut |

Fast lookup isn't on the list. ACID is about being *right*. Speed is a separate job, and Module 2 covers it.

## So When Is a File Fine?

More often than database people admit. Use a file when:

- **One program writes it**, and nobody else changes it at the same time. Settings files are the classic case.
- **You read all of it anyway.** If every run needs every row, an index saves you nothing.
- **You're handing data over.** A CSV that you email or a Parquet file that a pipeline drops off is a delivery, not a place where people work.
- **You could make it again.** If losing the file costs you one rerun, you don't need crash protection.

The moment two programs need to change the same data, or a half-finished change would hurt, move to a database. It doesn't have to be a big step. SQLite's authors say it ["does not compete with client/server databases. SQLite competes with fopen()"](https://www.sqlite.org/whentouse.html), and `fopen()` is simply how a C program opens a file.

Could you fix the file version yourself? Yes, with a lock, a temporary copy, a validation step and a lookup table. By then you'd have written a small database, with bugs that SQLite fixed years ago.

## Practice

These carry on from the code above, in the same session.

**1.** A colleague moves the shop to SQLite but keeps the old habit: read the number, subtract one in Python, save the result. Predict the final stock, starting from 10. Then run it.

```python
db.execute("UPDATE stock SET on_hand = 10 WHERE product_id = 3")
db.commit()

read = "SELECT on_hand FROM stock WHERE product_id = 3"
write = "UPDATE stock SET on_hand = ? WHERE product_id = 3"

seen_1 = till_1.execute(read).fetchone()[0]
seen_2 = till_2.execute(read).fetchone()[0]

till_1.execute(write, (seen_1 - 1,))
till_1.commit()
till_2.execute(write, (seen_2 - 1,))
till_2.commit()

print("Monitors left:", db.execute(read).fetchone()[0])
```

<details><summary>Show answer</summary>

### Expected Output
```
Monitors left: 9
```

Nine, not eight. The lost update is back, inside a real database. SQLite kept every promise it made: each `UPDATE` was applied correctly. But the sum was done in Python, from a number that had gone stale. Either ask for the change (`on_hand = on_hand - 1`) or put the read and the write in one transaction that holds its place in the queue. Module 3 shows how.

</details>

**2.** Write a sale of 5 monitors that takes them off the stock *and* records the sale, so that if there aren't enough monitors, neither change happens. Test it with 3 in stock.

<details><summary>Show answer</summary>

```python
db.execute("UPDATE stock SET on_hand = 3 WHERE product_id = 3")
db.execute("DELETE FROM sales")
db.commit()

def sell(product_id, quantity):
    try:
        with db:      # commits if the block finishes, rolls back if it fails
            db.execute("INSERT INTO sales (product_id, quantity) VALUES (?, ?)",
                       (product_id, quantity))
            db.execute("UPDATE stock SET on_hand = on_hand - ? WHERE product_id = ?",
                       (quantity, product_id))
        print("Sold", quantity)
    except sqlite3.IntegrityError:
        print("Not enough stock, nothing changed")

sell(3, 5)
show()
sell(3, 2)
show()
```

### Expected Output
```
Not enough stock, nothing changed
Stock: [('27-inch Monitor', 3), ('Wireless Mouse', 40)]
Sales: []
Sold 2
Stock: [('27-inch Monitor', 1), ('Wireless Mouse', 40)]
Sales: [(3, 2)]
```

The first sale was recorded and *then* the stock rule failed, so the rollback removed the sale as well. That's why both changes belong in one transaction. Python's [`with db:`](https://docs.python.org/3/library/sqlite3.html#how-to-use-the-connection-context-manager) handles the commit and the rollback for you.

</details>

**3.** No code for this one. For each case, would you choose a file or a database, and which of the four breaks decides it?

- a) The settings for a report that you run by yourself
- b) Seat bookings for a 40-seat bus, sold through an app and at a counter
- c) A daily export of yesterday's sales, sent to the finance team

<details><summary>Show answer</summary>

- **a) A file.** One person writes it, it's tiny, and you read all of it every time. None of the four breaks applies.
- **b) A database.** Two people can want the last seat at the same moment (Break 1), and marking a seat as taken without recording who booked it is a half-finished change (Break 2).
- **c) A file**, usually. It's written once, read whole, and can be exported again if it's lost. The sales themselves should live in a database. The export is a copy.

</details>

When you're done, run `db.close()`, `till_1.close()` and `till_2.close()`, then delete `shop.db`, `orders.csv`, `stock.json` and `sales.json`.

## Common Mistakes

- **Thinking a database makes your code safe by itself.** Practice 1 shows how to lose a sale inside SQLite. If your program reads a number, does the sum itself and writes the answer back, the database can't tell that the number had gone stale.
- **Committing after every statement.** If the stock change and the sale are committed separately, a crash between them gives you Break 2 again, only now in a database.
- **Using a server database for a one-person script.** If one program on one machine uses the data, SQLite gives you all four fixes with nothing to install or look after.

## Key Takeaways

- Files lose updates when two programs each save their own copy. A database lets each one ask for a change instead, and applies the changes one after another.
- A transaction groups changes so that all of them happen or none do, even if the program dies partway.
- Rules stored in the table apply to every program that uses it.
- A key lets the database go straight to a row instead of reading everything before it.

## Next Lesson

You asked SQLite for order 987,654 and got it back in a blink, but what happened in between? In **Lesson 2: The Journey of a Query**, you'll follow one question from the moment you press Enter to the moment the answer appears, and meet the parts of a database that the rest of this course opens up.
