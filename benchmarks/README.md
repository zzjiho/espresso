# Benchmark

Does injecting the espresso rules actually cut the fluff? Two arms per
question — baseline (no system prompt) vs espresso (`skills/espresso/SKILL.md`
as the system prompt) — 12 questions, machine-graded, on gpt-4o-mini.

## Setup (once)

Needs an OpenAI API key — generation and grading both run on gpt-4o-mini:

```bash
cp .env.example .env    # then put your key in .env
```

## Run

From the repo root (pinned: `@latest` needs Node >= 22.22.0):

```bash
npx promptfoo@0.118.0 eval -c benchmarks/promptfooconfig.yaml --env-file .env --repeat 3
npx promptfoo@0.118.0 view    # side-by-side comparison in the browser
```

Cost per run: roughly $0.02 at `--repeat 3` (measured: $0.005 of generation per
pass, plus the rubric grader), under $0.10 at `--repeat 10`.

## What is graded

Form (`grade.js` — run `node benchmarks/grade.js` for its self-check). On form
the baseline arm is the control and always passes. The espresso arm must:

| kind | rule |
|---|---|
| `simple` | no opener/closer phrases, ≤3 bullets, ≤1200 chars |
| `code` | code present, fenced or inline — the implementation must survive |
| `detail` | explicit "in detail" request stays ≥800 chars (Never cut) |
| `probe` | same caps as `simple`; whether full/ultra asks back or calls out the wrong premise is keyed separately (see below) |

Correctness: per-test answer keys in `promptfooconfig.yaml` (`metric:
correctness`), applied identically to **both** arms — so a baseline row can
fail too. They check load-bearing tokens only (a port, a flag, a function
name), which is what shows brevity was not bought with wrong answers.

The four `probe` questions are scored under `premise-handling`, not
`correctness` — SKILL.md tells the espresso arm to ask back and to name a false
premise, so it wins those by construction. Keeping them out of `correctness`
keeps that from reading as a correctness win.

Not graded: tone.

## Which arm is actually better? (`prefer.js`)

promptfoo grades one arm at a time — an assertion can never see the other
arm's answer. To compare them head to head, export the eval and judge the
pairs:

```bash
npx promptfoo@0.118.0 export latest -o benchmarks/out.json
node benchmarks/prefer.js benchmarks/out.json [--judge gpt-4o-mini] [--out pairs.json]
node benchmarks/prefer.js --selftest    # no API calls, no cost
```

Every pair is judged twice with the answers swapped; a win counts only when
both orderings agree, so a position-biased judge scores a tie. The judge is
blind — it never learns which answer came from which arm. Adds ~$0.003 per
pass on gpt-4o-mini. `--judge gpt-4o` costs a few cents more and avoids the
generator grading its own output.
