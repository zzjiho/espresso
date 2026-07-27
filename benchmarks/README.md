# Benchmark

Does injecting the espresso rules actually cut the fluff? Two arms per
question — baseline (no system prompt) vs espresso (`skills/espresso/SKILL.md`
as the system prompt) — 12 questions, machine-graded.

## Results

12 questions × 3 repeats per model, `--no-cache`, 2026-07-27.

| | gpt-4o-mini | | gpt-5.4-mini | |
|---|---:|---:|---:|---:|
| | baseline | espresso | baseline | espresso |
| median answer length | 1795 | **309** | 666 | **203** |
| correctness | 24/24 | 24/24 | 24/24 | 24/24 |
| information retained | 36/36 | 35/36 | 36/36 | 33/36 |
| premise handling | 9/12 | 10/12 | 11/12 | 11/12 |
| pairwise preference | **94%** | 0% | **81%** | 0% |

The headline is the first two rows together, and it holds on both models: the
answer is a fraction of the length and the answer keys score identically.
Brevity was not bought with wrong answers.

The compression ratio is not a constant — 5.8× on gpt-4o-mini, 3.3× on
gpt-5.4-mini. The newer model is simply less padded to begin with, so there is
less water to remove. Expect the gap to keep narrowing as baselines get terser.

**espresso loses the pairwise judge, 0% on both models.** gpt-4o-mini and
gpt-4o give the same verdict, in both orderings, so this is not position bias.
The judge is asked which answer better serves "the person who asked" — and it is
never told that person finds long text expensive, which is the entire premise
of the skill. A judge assuming a general reader prefers the answer that
explains more. Telling it otherwise would be writing the answer into the
rubric, so the number stands as-is. Treat it as a guard rail: it should not get
*worse*.

`premise-handling` is the number to improve. It is not a correctness metric —
it measures whether the skill asks back on an ambiguous question and names a
false premise, which is what `full` and `ultra` promise. Two of the four probes
still fail on roughly one repeat in three.

The benchmark earns its keep by catching real regressions. Three, all found
here and all fixed:

- the per-prompt reminder had no Never-cut carve-out, so it truncated an
  explicit "explain in detail" request to 718 chars
- "if the question is ambiguous, ask which one" was satisfied by "It depends on
  your needs", which asks nothing. Naming that failure form in SKILL.md moved
  `premise-handling` from 6/12 to 10/12
- on gpt-5.4-mini, "what port does PostgreSQL use" came back as `5432.` — a
  fragment that makes the reader rebuild the question. Requiring a sentence
  moved `information-retained` from 31/36 to 33/36 *and* cut the median length,
  because naming the thing displaced other padding

That last one only appeared on the newer model. The better a model follows
instructions, the harder it pushes "be short" toward its failure mode — which
is an argument for testing on more than one.

### Scope

Two models, both OpenAI. No numbers are claimed for Claude, Gemini, or any
local model, and this is not a claim that espresso makes answers *better* —
see the pairwise row. It measures whether the rules are followed.

The two models play different roles. gpt-4o-mini is the development loop: a
weak instruction-follower surfaces holes a stronger model papers over, and it
is cheap enough to re-run on every edit. gpt-5.4-mini is the check that the
result is not an artifact of a weak model — and, as the `5432.` case shows, it
finds failures the weak model never reaches.

The espresso arm injects `SKILL.md` plus the reminder line the Claude Code hook
re-injects on every prompt. Codex receives the same `SKILL.md`; Gemini CLI and
Cursor receive an abridged copy and no reminder, so their behavior is not what
these numbers describe.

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
