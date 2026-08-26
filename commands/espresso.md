---
description: Cut the fluff — switch level (lite | full | ultra | ristretto | off)
argument-hint: lite | full | ultra | ristretto | off
---

The user ran `/espresso $ARGUMENTS`.

The level switch itself is handled by the plugin's hook, which has already
recorded it. Your job is only to confirm it in one line, then stop.

- An argument was given (`lite`, `full`, `ultra`, `ristretto`, `off`) — confirm
  the new level in one short sentence. Nothing else.
- No argument — the hook context above already contains the finished card,
  with the current level marked `>`. Copy it into a code fence character for
  character. Do not re-order the lines and do not move the `>` yourself.

Do not explain the levels beyond the card. Do not offer follow-ups.
