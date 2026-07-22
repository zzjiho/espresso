# Benchmark

Does injecting the espresso rules actually cut the fluff? Two arms per
question — baseline (no system prompt) vs espresso (`skills/espresso/SKILL.md`
as the system prompt) — 12 questions, machine-graded, on Claude Haiku 4.5.

## Setup (once)

Needs an Anthropic API key (console.anthropic.com, pay-as-you-go — separate
from a Claude subscription):

```bash
cp .env.example .env    # then put your key in .env
```

## Run

From the repo root:

```bash
npx promptfoo@latest eval -c benchmarks/promptfooconfig.yaml --env-file .env --repeat 3
npx promptfoo@latest view    # side-by-side comparison in the browser
```

Cost per run on Haiku 4.5: roughly $0.25 at `--repeat 3` (development),
$1 at `--repeat 10` (release numbers).

## What is graded

Machine checks only (`grade.js` — run `node benchmarks/grade.js` for its
self-check). The baseline arm is the control and always passes. The espresso
arm must:

| kind | rule |
|---|---|
| `simple` | no opener/closer phrases, ≤3 bullets, ≤1200 chars |
| `code` | code fence present — the implementation must survive |
| `detail` | explicit "in detail" request stays ≥800 chars (Never cut) |
| `probe` | same caps as `simple`; whether full/ultra asks back or calls out the wrong premise is judged by eye in the comparison view |

Not graded: answer correctness, tone. This measures whether the rules are
followed, not whether Haiku is smart.
