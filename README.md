# efficient-dev-skills

Two Claude Code skills for building software with craft:

| Skill | What it does |
|---|---|
| **motion-design** | UI animation & micro-interaction craft — easing, timing, springs, gesture/drag physics, enter/exit transitions, interruptibility, reduced-motion. Use when building or polishing how an interface *moves*. |
| **engineering-principles** | Senior-engineer coding discipline — think before coding, simplicity-first decision ladder, surgical changes, goal-driven verification, token-aware command execution. Use before non-trivial code changes in any project. |

`motion-design` pairs with the official `frontend-design` skill: `frontend-design` owns layout, palette, and typography; `motion-design` owns how it all moves.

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

## Layout

```
.claude-plugin/marketplace.json          # marketplace manifest
plugins/efficient-dev-skills/
  .claude-plugin/plugin.json             # plugin manifest
  skills/motion-design/SKILL.md
  skills/engineering-principles/SKILL.md
```

## Credits

`motion-design` is original, distilled from Emil Kowalski's *Animations on the Web* and the
interaction patterns behind Sonner and Vaul.

`engineering-principles` adapts ideas from three public projects, each used under its own terms:

- Karpathy Skills — https://github.com/multica-ai/andrej-karpathy-skills
- Ponytail — https://github.com/DietrichGebert/ponytail
- rtk — https://github.com/rtk-ai/rtk

## License

MIT — see [LICENSE](LICENSE). Applies to the packaging and to `motion-design`; the portions of
`engineering-principles` derived from the projects above remain under their respective licenses.
