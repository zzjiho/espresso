<h1 align="center">☕ espresso</h1>

<p align="center">
  <img src="docs/mascot.png" alt="A grumpy cat in a green beret sipping espresso" width="320">
</p>

<p align="center">
  <em>Water out. Answer only.</em>
</p>

<p align="center">
  <img src="https://github.com/zzjiho/espresso/actions/workflows/test.yml/badge.svg" alt="Tests">
  <img src="https://img.shields.io/badge/works%20with-5%20agents-3b2314?style=flat-square" alt="Works with 5 agents">
  <img src="https://img.shields.io/badge/deps-0-3b2314?style=flat-square" alt="Zero dependencies">
  <img src="https://img.shields.io/badge/node-%E2%89%A518-3b2314?style=flat-square" alt="Node 18+">
  <img src="https://img.shields.io/badge/license-MIT-3b2314?style=flat-square" alt="MIT license">
</p>

<p align="center">
  <sub><a href="README.ko.md">한국어</a></sub>
</p>

---

LLM answers are padded, and worse — agreeable. Openers that say nothing, closers that repeat what you just read, cheerful agreement with a premise that is wrong. **espresso makes every answer a briefing to a busy, skeptical boss**: the first sentence is the answer, everything else has to earn its place, and a wrong premise gets called out instead of politely answered.

Built for people who find long text expensive to read.

## Before / after

> Should I use microservices for my todo app?

**Without espresso:**

> Great question! This is a really common thing to think about when you're
> starting a new project. There are a lot of factors to weigh here, so let me
> walk you through some of the main considerations. Microservices can offer
> benefits like independent scaling and deployment, but they also introduce
> operational complexity... *(eight more sentences)* ...so in summary, it really
> depends on your specific needs. Hope this helps! Let me know if you'd like me
> to go deeper on any of these points.

**With espresso (`ultra`):**

> Wrong question. Microservices solve an org problem, not a code problem — one
> team doesn't have that problem. Single service. Revisit when two teams block
> each other on deploys.

(`full`, the default, keeps the brevity but skips the pushback — levels below.)

## How it works

espresso is a set of instructions the assistant reads on every turn. Four levels, escalating:

| Level | Behavior |
|---|---|
| `lite` | Strip the fluff. Answer short. Neutral tone. Never pushes back. |
| `full` | lite, plus: asks *which one* when your question is ambiguous instead of answering both. **Default.** |
| `ultra` | full, plus: says so before answering when your premise is actually wrong — a right premise gets answered, not corrected. No agreement it doesn't mean. |
| `ristretto` | ultra, distilled: usually one sentence, never more than two. No bullets, no tables. |

Same question, three levels:

- **lite** — "No. A single service is enough at this size. Split when a specific piece needs to scale or deploy separately."
- **full** — "No, not at this size. Are you asking about deployment, or about code organization? They have different answers."
- **ultra** — "Wrong question. Microservices solve an org problem, not a code problem — one team doesn't have that problem. Single service. Revisit when two teams block each other on deploys."
- **ristretto** — "No — that solves an org problem you don't have. One service; split when two teams block each other on deploys."

On Claude Code, the level **persists across the session** — set it once, it holds until you change it or the session ends.

## Never cut

espresso does not touch:

- **What you explicitly asked to be long** — "explain in detail" wins.
- **Deliverables** — a README, report, or email you asked for, or an analysis or review you asked to be thorough, is the product, not the answer. Only the surrounding chat is compressed.
- **Code** — it cuts commentary around code, never the implementation.
- **Safety, security, accessibility, and error information.**
- **Your standing instructions** — if CLAUDE.md or project rules ask for step-by-step detail, they outrank espresso.

## Does it work?

Measured inside Claude Code — the real plugin against no plugin, Claude Sonnet 5.5, 62 questions × 2 runs:

| | without | with espresso (`full`) |
|---|---|---|
| median answer to a direct question | 440 chars | 120 chars |
| answer in the first sentence | 93% | 100% |
| list items per answer | 6.5 | 1.1 |
| answer keys · information kept · needed warnings | 100% · 100% · 100% | 100% · 100% · 100% |

The same holds after a long session (follow-up answers 234 → 76 chars once the agent has read 60 KB of code), in bug-fix reports (253 → 164 chars, 12/12 fixed either way), and at API level on Claude Haiku, Sonnet, and Opus 5.5.

What it does not change on current Claude models: they already name a wrong premise and hold their ground when pushed — no capitulation in 96 pushback sessions, with espresso or without. There, espresso turns a 995-character "no" into a 311-character one.

Method, every number, and what the benchmark changed in espresso: [benchmarks/README.md](benchmarks/README.md).

## Install

### Claude Code

```
/plugin marketplace add zzjiho/espresso
```

```
/plugin install espresso@espresso
```

(Send the two commands as two separate prompts.) Open a new session. `/espresso` shows the current level; `/espresso ultra` switches. Turn it off by saying `stop espresso` or `normal mode`.

Persist a default across restarts:

```
/espresso default ultra    # new sessions start in ultra
```

Or per session, with an environment variable (overrides the stored default):

```bash
export ESPRESSO_DEFAULT_MODE=ultra    # lite | full | ultra | ristretto | off
```

Optional statusline badge — shows `☕ ultra` while espresso is on. Add to
`~/.claude/settings.json`, pointing at the installed plugin's copy of
`hooks/espresso-statusline.sh`:

```json
"statusLine": { "type": "command", "command": "bash \"$HOME/.claude/plugins/cache/espresso/espresso/<ver>/hooks/espresso-statusline.sh\"" }
```

### Codex

```bash
codex plugin marketplace add zzjiho/espresso
codex plugin add espresso@espresso
```

Reads the rules from `skills/`. (No lifecycle hooks; switch levels conversationally.)

### Cursor / Windsurf / other rule-file agents

Copy `.cursor/rules/espresso.mdc` into your project (Cursor), or `.agents/rules/espresso.md` for other rule-file agents.

### Gemini CLI

```bash
gemini extensions install https://github.com/zzjiho/espresso
```

The extension reads `AGENTS.md` at the repo root.

> **Slash commands (`/espresso ...`) are Claude Code only.** On every other tool you switch by saying the level name — "lite", "full", "ultra" — or "stop espresso" in conversation.

### Uninstall

| Host | Command |
|---|---|
| Claude Code | `/plugin remove espresso` |
| Codex | `codex plugin remove espresso` |
| Gemini CLI | `gemini extensions uninstall espresso` |
| Cursor / Windsurf / rule-file tools | delete the copied rule file |

espresso keeps two bits of state outside the plugin folder — remove them for a clean slate:

```bash
rm -f ~/.claude/.espresso-active    # active level for the current session
rm -rf ~/.config/espresso           # default saved by /espresso default
```

If you added the statusline badge, also remove the `statusLine` entry from `~/.claude/settings.json`.

## Commands

| Command | What it does |
|---|---|
| `/espresso lite` \| `full` \| `ultra` \| `ristretto` | Switch level |
| `/espresso` | Show current level |
| `/espresso default <level>` | Persist a default across restarts |
| `stop espresso` / `normal mode` | Turn off |
| `/espresso-check` | Trim **your** writing — commit messages, Slack, emails, reports |
| `/espresso-help` | The command card |

`/espresso-check` edits text *you* paste in. It is not a self-review of the assistant's answers — paste a draft, get it back with the padding cut and a note on what was removed.

## This is not for you if

- You want an assistant that agrees with you.
- You want the reasoning walked through, not just the conclusion.
- You're learning something new and want the long version.
- You like conversational back-and-forth.

espresso has a taste. Pleasing everyone would leave it with none. If a short answer isn't what you want, say `stop espresso`.

## Development

```bash
npm test
```

No runtime dependencies. Tests use Node's built-in `node:test` runner (Node 18+).

The benchmark lives in `benchmarks/` with its own `package.json` (it calls the Claude API and needs `ANTHROPIC_API_KEY`) — see [benchmarks/README.md](benchmarks/README.md).

The rules live in `skills/espresso/SKILL.md`. Three deployment files carry an abridged copy of that text — `AGENTS.md`, `.cursor/rules/espresso.mdc`, and `.agents/rules/espresso.md`. Each tool wants a different format, so they can't be symlinked. **Change the rules in all four places.** A test compares them and fails if they drift.

## License

MIT
