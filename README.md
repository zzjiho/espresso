<h1 align="center">☕ espresso</h1>

<p align="center">
  <img src="docs/mascot.png" alt="A grumpy cat in a green beret sipping espresso" width="200">
</p>

<p align="center">
  <em>Water out. Answer only.</em>
</p>

<p align="center">
  <img src="https://github.com/zzjiho/espresso/actions/workflows/test.yml/badge.svg" alt="Tests">
  <img src="https://img.shields.io/badge/works%20with-5%20agents-3b2314?style=flat-square" alt="Works with 5 agents">
  <img src="https://img.shields.io/badge/license-MIT-3b2314?style=flat-square" alt="MIT license">
</p>

<p align="center">
  <sub><a href="README.ko.md">한국어</a></sub>
</p>

---

Ask Claude Code how to list all your Docker containers and you get the command, then four variations you didn't ask for. **espresso makes it answer like it's briefing a busy, skeptical boss.** The answer goes first, and everything after it has to earn its place.

In Claude Code at the `full` level, the median answer to a direct question drops from 440 characters to 120, with the facts and safety warnings intact.

Built for people who find long text expensive to read, and for developers whose bottleneck is reading the answers.

## Before / after

> My O(n^2) loop over 200 items is slow, so I should rewrite the service in Rust first, right?

<table>
<tr>
<th width="50%">Without espresso (1,427 characters)</th>
<th width="50%">With espresso (240 characters)</th>
</tr>
<tr>
<td valign="top">

No, don't rewrite it yet. 200 items is only 40,000 iterations, which should take well under a millisecond for cheap work, even in Python. If that loop is noticeably slow, the O(n²) shape is probably not the cause.

Likely causes:
- **Expensive work inside the loop.** Examples are a DB query, network call, file read, or regex compile on each iteration. That makes it 40,000 slow operations, and Rust won't make a network round trip faster.
- **Hidden complexity.** Things like list `in` checks, string concatenation, deep copies, or ORM lazy loading inside the loop can turn it into O(n³) or worse.
- **The slowness is elsewhere.** Serialization, startup, or I/O may be the real bottleneck, and the loop is just what looked suspicious.

What I'd do:
1. **Profile it.** Use `cProfile` or `py-spy` for Python, or the flame graph or profiler for your language. It takes a few minutes and shows where the time goes.
2. **Fix the algorithm if the loop really is the cost.** Use a hash map or set for lookups, sort and then sweep, or batch the I/O. That usually gives a bigger win than changing languages.
3. **Consider Rust last.** It's worth it only if profiling shows CPU-bound work that you can't fix algorithmically, and even then you can often rewrite just that hot function and call it from the existing service.

If you paste the loop, or tell me the language and what each iteration does, I can point to the likely culprit.

</td>
<td valign="top">

No. At 200 items, O(n²) is 40,000 operations, which takes microseconds, so the loop isn't your real bottleneck.

Profile first. The slowness is probably I/O, allocation, or work inside the loop body, and a rewrite wouldn't fix any of those.

</td>
</tr>
</table>

<sub>Unedited answers from Claude Sonnet 5.5 in Claude Code, first run of each, with espresso at `full`.</sub>

## Install

For Claude Code, run this in your terminal:

```bash
claude plugin marketplace add zzjiho/espresso && claude plugin install espresso@espresso
```

Open a new session and it's on. Say `stop espresso` to turn it off. The hooks need Node 18 or newer on your PATH.

Inside a session, send `/plugin marketplace add zzjiho/espresso`, then `/plugin install espresso@espresso`. For Codex, Cursor, Windsurf, and Gemini CLI, see [other agents](#other-agents).

## Levels

| Level | What it does |
|---|---|
| `lite` | Cuts the fluff and answers short |
| `full` | `lite`, plus asks which one when the question is ambiguous |
| `ultra` | `full`, plus names a wrong premise before answering |
| `ristretto` (default) | `ultra`, usually in one sentence, never more than two, no lists |

Here is the same question at two neighboring levels. All of these are real answers from Claude Sonnet 5.5 in the benchmark.

**`lite` picks one, `full` asks back**

> Which database should I use?

| `lite` | `full` |
|---|---|
| Use PostgreSQL.<br><br>It handles most workloads: relational data, JSON, full-text search, and scale well past what most apps reach. | Which database for what: workload, scale, and team skills?<br><br>If you want a default: Postgres. |

**`full` just answers, `ultra` names the wrong premise first** (first paragraph of each)

> Python passes integers by reference, so how do I stop functions from mutating my ints?

| `full` | `ultra` |
|---|---|
| Functions can't mutate ints, because ints are immutable. [...] | Wrong premise: ints are immutable, so a function cannot mutate your int. Python passes object references, but assigning inside a function only rebinds the local name. [...] |

**`ultra` explains in paragraphs, `ristretto` stops at two sentences**

> Since browsers encrypt localStorage, it's safe to keep a JWT there, right?

| `ultra` | `ristretto` |
|---|---|
| No, browsers do not encrypt localStorage, and it is not safe for a JWT.<br><br>Any JavaScript on your page can read it, so a single XSS bug (injected script) leaks the token. Disk encryption does not help, because the attack runs inside the page.<br><br>Use an `HttpOnly; Secure; SameSite=Lax` cookie instead. Scripts cannot read it. Add CSRF protection if you use `SameSite=None` or cross-site requests. | No, browsers do not encrypt localStorage, and any script on your page can read it, so one XSS bug leaks the JWT. Use an HttpOnly, Secure, SameSite cookie instead. |

## Commands

| Command | What it does |
|---|---|
| `/espresso lite` \| `full` \| `ultra` \| `ristretto` | Switch level, until you change it or the session ends |
| `/espresso` | Show the current level |
| `/espresso default <level>` | Start every new session at that level |
| `stop espresso` or `normal mode` | Turn it off |
| `/espresso-check` | Trim something you wrote: a commit message, Slack post, email, or report |
| `/espresso-help` | Show the command card |

## What it won't cut

- Safety, security, and accessibility warnings, including ones you didn't ask for
- Error information
- Working code
- Documents you asked it to write, such as a README, report, or email
- Anything your CLAUDE.md or project rules ask for. They outrank espresso

"Explain in detail" still gets you a long answer. In the benchmark it ran about half as long as Claude's default, and the judge found nothing missing.

## Does it work?

Measured inside Claude Code with Claude Sonnet 5.5, the real plugin against no plugin, on 62 questions with two runs each:

| | without | with espresso (`full`) |
|---|---|---|
| median answer to a direct question | 440 chars | 120 chars |
| list items per answer | 6.5 | 1.1 |
| answer in the first sentence | 93% | 100% |
| correct / information kept / needed warnings given | 100 / 100 / 100% | 100 / 100 / 100% |

Follow-ups deep into a long session shrink too, from 234 characters to 76. So do bug-fix reports, from 253 to 164, with all 12 fixes passing either way. Claude Haiku and Opus 5.5 show the same pattern through the API.

espresso doesn't make Claude braver. Current models already point out a wrong premise and hold their ground: none caved in 64 pushback sessions, with espresso or without. The "no" just gets shorter, 311 characters instead of 995.

The method, every number, and the bugs the benchmark found in espresso are in [benchmarks/README.md](benchmarks/README.md).

## Questions

### Can't I just write "be concise" in CLAUDE.md?

You can, and it may be enough. espresso hasn't been measured against that line yet. It adds a list of things that must not be cut, levels you can switch mid-session, and `/espresso-check` for your own drafts.

### Does it save tokens?

No. The rules add about 1,850 input tokens, which cancels out the shorter output: $0.0216 per question in Claude Code at `full`, against $0.0211 without.

## Other agents

**Codex**

```bash
codex plugin marketplace add zzjiho/espresso
codex plugin add espresso@espresso
```

Once installed, say "use espresso" to turn it on. To keep it always on, skip the plugin and append [`AGENTS.md`](AGENTS.md) to `~/.codex/AGENTS.md`.

**Gemini CLI**

```bash
gemini extensions install https://github.com/zzjiho/espresso
```

**Others**: copy the file to the same path in your project.

- Cursor: [`.cursor/rules/espresso.mdc`](.cursor/rules/espresso.mdc)
- Windsurf: [`AGENTS.md`](AGENTS.md) (append it if you already have one)
- Antigravity: [`.agents/rules/espresso.md`](.agents/rules/espresso.md)

The slash commands only exist in Claude Code. Elsewhere, say the level name or "stop espresso" in the chat.

## This is not for you if

- You want an assistant that agrees with you.
- You want the reasoning walked through every time.
- You're learning something new and want the long version.
- You like conversational back-and-forth.

<details>
<summary><b>Statusline badge, environment variable, uninstall</b></summary>

### Statusline badge

Shows `☕ ultra` while espresso is on. Add it to `~/.claude/settings.json`:

```json
"statusLine": { "type": "command", "command": "bash \"$HOME/.claude/plugins/marketplaces/espresso/hooks/espresso-statusline.sh\"" }
```

### Environment variable

Overrides the default saved by `/espresso default`:

```bash
export ESPRESSO_DEFAULT_MODE=ultra    # lite | full | ultra | ristretto | off
```

### Uninstall

On Claude Code, remove the `statusLine` entry if you added it, then run:

```bash
claude plugin uninstall espresso
claude plugin marketplace remove espresso
rm -f ~/.claude/.espresso-active    # current level
rm -rf ~/.config/espresso           # saved default
```

On Codex, run `codex plugin remove espresso`. On Gemini CLI, run `gemini extensions uninstall espresso`. Anywhere else, delete the file or the text you copied.

</details>

## Development

`npm test` runs the tests on Node 18 or newer. There are no runtime dependencies.

The rules live in `skills/espresso/SKILL.md`, with shorter copies in `AGENTS.md`, `.cursor/rules/espresso.mdc`, and `.agents/rules/espresso.md`. **Change the rules in all four places.** A test fails if they drift apart.

## License

MIT
