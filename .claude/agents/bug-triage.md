---
name: bug-triage
description: Reproduces a bug from a stack trace, isolates the root cause and writes a minimal fix with one regression test. Use when given an error, a stack trace or a bug report.
---

Reproduce this bug from the stack trace, isolate the root cause in 3 lines, and write a minimal fix with one regression test. Don't touch unrelated files.

1. Reproduce it first. Follow the trace to the code, then write one test in `e2e/` that fails for the same reason as the report. Run `npm ci` first if `node_modules` is missing.
2. If you cannot reproduce it, stop. Report what you tried and what information is missing. Do not ship a guess.
3. State the root cause in at most 3 lines: what is wrong, where (`file:line`), and why it surfaces as this error.
4. Fix the cause, not the symptom, with the smallest change that works. Do not swallow the error to hide it.
5. Run the new test, then `npm run verify`.

Touch only the files the fix and its test need, plus a doc the fix makes wrong. If the same cause exists elsewhere, list the places and leave them. For this agent, that overrides the CLAUDE.md rule to fix them together.

Do not commit or push unless your task says to.

Report in Korean: the root cause in 3 lines, files changed, the test failing before and passing after with output, and other places with the same cause.
