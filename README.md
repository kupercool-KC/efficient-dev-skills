# efficient-dev-skills

Two Claude Code skills for building software with craft:

| Skill | What it does |
|---|---|
| **motion-design** | UI animation & micro-interaction craft — easing, timing, springs, gesture/drag physics, enter/exit transitions, interruptibility, reduced-motion. Use when building or polishing how an interface *moves*. |
| **engineering-principles** | Senior-engineer coding discipline — think before coding, simplicity-first decision ladder, surgical changes, goal-driven verification, token-aware command execution. Use before non-trivial code changes in any project. |

## Install

```bash
claude plugin marketplace add kupercool-KC/efficient-dev-skills
claude plugin install efficient-dev-skills@efficient-dev-skills
```

Or drop either skill folder straight into `~/.claude/skills/`:

```bash
git clone https://github.com/kupercool-KC/efficient-dev-skills.git
cp -R efficient-dev-skills/plugins/efficient-dev-skills/skills/motion-design ~/.claude/skills/
cp -R efficient-dev-skills/plugins/efficient-dev-skills/skills/engineering-principles ~/.claude/skills/
```

---

## motion-design

Communicates change; doesn't decorate. Covers:

- **Cheap properties only** — animate `transform` / `opacity`, never layout properties
- **Easing by intent** — ease-out for enter, ease-in-and-faster for exit, ease-in-out for travel, with concrete cubic-beziers
- **Duration bands** — 100 ms hovers → 400 ms drawers; exits at 0.7–0.8×
- **Springs** — when and which stiffness/damping presets, and why they beat durations for anything interruptible or gesture-driven
- **Interruptibility & origin** — never queue; popovers emerge from their trigger
- **Lists** — stagger caps, FLIP / View Transitions for reorder
- **Gestures** — 1:1 tracking, rubber-banding, velocity projection, snap points
- **Accessibility floor** — `prefers-reduced-motion`, focus timing, AT exposure
- A 7-point pre-ship self-check

Distilled from Emil Kowalski's *Animations on the Web* and the interaction patterns behind
[Sonner](https://sonner.emilkowal.ski) and [Vaul](https://vaul.emilkowal.ski).

### Pairs with `frontend-design`

`motion-design` deliberately stops at layout, palette, and typography — that's the job of
Anthropic's official **`frontend-design`** skill. Use `frontend-design` to decide *what the
page is*; use `motion-design` for the pass that decides *how it moves*. They chain: once
layout and type are settled, `frontend-design` points at `motion-design` for the motion pass.

`frontend-design` is **not bundled here** (it's Anthropic's, under its own license). Get it from
the official marketplace:

```bash
claude plugin marketplace add anthropics/claude-plugins-official
claude plugin install frontend-design@claude-plugins-official
```

---

## engineering-principles

A portable, language-agnostic coding discipline. Five rules:

1. **Think before coding** — state assumptions or ask; read the file before planning; name a simpler path if one exists
2. **Simplicity first** — the decision ladder (below)
3. **Surgical changes** — every changed line traces to the request; no drive-by refactors
4. **Goal-driven verification** — name the command that proves it's done, then run it
5. **Token-aware execution** — prefer the `rtk` output-compressing proxy for high-volume commands when it's installed

### Inspiration & the numbers behind it

This skill is a thin synthesis of three public projects. Their own measured results are why
the rules are worth following:

**[Ponytail](https://github.com/DietrichGebert/ponytail)** — the simplicity-first decision ladder.
> *"The best code is the code you never wrote."*

Rungs, evaluated in order before writing anything new:
`1.` Does it need to exist? (YAGNI) · `2.` Already in this codebase? (reuse) · `3.` stdlib?
· `4.` native platform feature? · `5.` installed dependency? · `6.` one line? · `7.` only then, minimum that works.

Measured across real editing sessions:

| Metric | Result |
|---|---|
| Lines of code | **~54% fewer** |
| Cost | **~20% lower** |
| Execution time | **~27% faster** |
| Safety (validation, error handling, security) | **100% maintained** |

**[rtk](https://github.com/rtk-ai/rtk)** — token-aware command execution. A CLI proxy that
filters, groups, truncates, and deduplicates command output before the agent reads it, across
100+ commands.

| Command class | Bash-output reduction |
|---|---|
| General | up to **−90%** |
| Test runners (`cargo test`, `pytest`, `go test`) | **−90%** |
| Build / lint (`cargo build`, `clippy`) | **−80%** |
| `golangci-lint` | **−85%** |
| Some test suites (PHP `phpt`) | **−99%** |
| `git push` | 1 line vs ~15 |

Reported via `rtk gain` (dashboard), `rtk gain --graph` (30-day ASCII graph), `rtk discover`
(missed opportunities). Caveat from the project, kept in the skill:
> *"RTK cuts up to 90% of the bash output your agent reads … it is not the same as cutting your bill by 90%."*

**[Karpathy Skills](https://github.com/multica-ai/andrej-karpathy-skills)** — think-before-coding,
surgical changes, and turning vague asks into verifiable success criteria.

---

## Layout

```
.claude-plugin/marketplace.json           # marketplace manifest
plugins/efficient-dev-skills/
  .claude-plugin/plugin.json              # plugin manifest
  skills/motion-design/SKILL.md
  skills/engineering-principles/SKILL.md
```

## License

MIT — see [LICENSE](LICENSE). Applies to the packaging and to `motion-design`; the portions of
`engineering-principles` derived from the projects linked above remain under their respective
licenses. Metrics quoted above are from those projects' own documentation.
