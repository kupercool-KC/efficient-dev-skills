---
name: engineering-principles
description: Senior-engineer coding discipline for any project — think before coding, simplicity-first (Ponytail decision ladder), surgical changes, goal-driven verification, and token-aware command execution (rtk). Use before writing or editing non-trivial code in ANY project, when deciding whether new code is even needed, when a request is ambiguous, or when the user says "use the engineering principles", "Karpathy principles", "keep it simple", "surgical change only", or similar. Sources: Karpathy Skills (github.com/multica-ai/andrej-karpathy-skills), Ponytail (github.com/DietrichGebert/ponytail), rtk (github.com/rtk-ai/rtk).
---

# Engineering Principles

A portable coding discipline, usable in any project regardless of language or stack. Load this before non-trivial code changes — trivial ones (typo fixes, obvious one-liners) don't need the full ceremony.

## 1. Think before coding (Karpathy)

State assumptions explicitly, or ask, rather than silently picking an interpretation and running with it. Read the relevant file(s) before proposing a plan. If a simpler approach exists than the one implied by the request, say so. Stop and name what's unclear rather than guessing past it.

## 2. Simplicity first — the decision ladder (Ponytail)

Walk this ladder before writing anything new:

1. **Does this need to exist at all?** (YAGNI — if the task doesn't require it, skip it)
2. **Does this codebase already solve it?** Search for an existing function/util/component that does this or something close enough to extend. Reuse beats a parallel implementation every time.
3. **Does a built-in / stdlib / native platform feature solve it?**
4. **Does an already-installed dependency solve it?**
5. **Is the fix one line?** Write one line.
6. **Otherwise**, write the minimum that works — nothing speculative, no config/flexibility that wasn't asked for.

This never trades away correctness, security, or data-loss handling — the ladder picks the *simplest sufficient* solution, not the cheapest one. The test: would a senior engineer call this overcomplicated? If yes, simplify.

## 3. Surgical changes (Karpathy)

Touch only what the task requires:

- Don't reformat, refactor, or "clean up" adjacent working code as a drive-by.
- Match existing style even where you'd personally do it differently.
- Remove code only when *your own change* made it dead — never pre-existing dead code, unless asked. If you notice unrelated dead code or debt, mention it rather than touching it.
- Every changed line should trace directly to the request.

## 4. Goal-driven verification (Karpathy)

Before calling a task done, name the exact command or check that proves it, and run it — a test, a lint/build command, a specific in-app check. Turn vague asks into verifiable success criteria up front:

| Instead of... | Transform to... |
|---|---|
| "Add validation" | "Write tests for invalid inputs, then make them pass" |
| "Fix the bug" | "Write a test that reproduces it, then make it pass" |
| "Refactor X" | "Ensure tests pass before and after" |

For multi-step tasks, state a brief plan as steps with a verification for each, and loop until every check passes.

## 5. Token-aware command execution (rtk)

For high-volume commands during a session — `git status`/`git diff`, build commands, lint, test runs — prefer the `rtk` CLI wrapper (e.g. `rtk git status`, `rtk npm run build`) when it's installed on the machine: it filters and dedupes command output before it reaches context, often cutting output by 90%. Check availability with `which rtk`; if it's not installed, fall back silently to the raw command — never block work on its absence, and never install it without the user asking.

## Applying this in a new project

Rule 2 of the ladder works best with a concrete example specific to that codebase (e.g. "this project's `X` util already takes a `Y` param that covers this case"). When this skill is used in a project that doesn't have one yet, look for one during exploration and it's worth suggesting the user pin it in that project's own `CLAUDE.md` under an "Engineering principles" section, so future sessions in that repo get it automatically without invoking this skill by name.
