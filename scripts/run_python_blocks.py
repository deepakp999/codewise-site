#!/usr/bin/env python3
"""Run every ```python block in a lesson, in order, and print each block's output.

Usage:  python scripts/run_python_blocks.py content/pyspark/10-groupby-and-aggregations.md [--workdir DIR]

All blocks of one lesson share one namespace, like cells in a notebook, so a
SparkSession created in the first block is reused by the rest.
A block whose first line is `# not-run: <reason>` is skipped (use it only for
code that can't run locally, such as cluster submit commands, and say why).
Exit code 1 if any block raises.

Used by docs/QUALITY_CHECKLIST.md section B: paste the printed output into the
lesson's "Expected Output" blocks instead of writing it by hand.
"""
import contextlib
import io
import os
import re
import sys
import traceback


def blocks(text):
    for m in re.finditer(r"^```python[^\n]*\n(.*?)^```", text, re.S | re.M):
        line_no = text.count("\n", 0, m.start()) + 1
        yield line_no, m.group(1)


def main():
    args = sys.argv[1:]
    if not args:
        print(__doc__)
        return 2
    path = os.path.abspath(args[0])
    workdir = None
    if "--workdir" in args:
        workdir = os.path.abspath(args[args.index("--workdir") + 1])
    text = open(path, encoding="utf-8").read()
    if workdir:
        os.makedirs(workdir, exist_ok=True)
        os.chdir(workdir)
    # Spark's Python workers must use this same interpreter (and its pyarrow/pandas).
    os.environ.setdefault("PYSPARK_PYTHON", sys.executable)
    os.environ.setdefault("PYSPARK_DRIVER_PYTHON", sys.executable)
    ns = {"__name__": "__main__"}
    failed = 0
    for i, (line_no, code) in enumerate(blocks(text), 1):
        first = code.strip().splitlines()[0] if code.strip() else ""
        print(f"===== block {i} (line {line_no}) =====")
        if first.startswith("# not-run"):
            print(f"SKIPPED: {first}")
            continue
        buf = io.StringIO()
        try:
            with contextlib.redirect_stdout(buf):
                exec(compile(code, f"{os.path.basename(path)}:block{i}", "exec"), ns)
            print(buf.getvalue(), end="")
        except SystemExit:
            print(buf.getvalue(), end="")
        except Exception:
            print(buf.getvalue(), end="")
            print("ERROR:")
            traceback.print_exc(file=sys.stdout)
            failed += 1
    spark = ns.get("spark")
    if spark is not None and hasattr(spark, "stop"):
        spark.stop()
    print(f"===== {failed} block(s) failed =====")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
