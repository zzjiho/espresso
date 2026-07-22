---
description: Cut the fluff — switch level (lite | full | ultra | off)
argument-hint: lite | full | ultra | off
---

The user ran `/espresso $ARGUMENTS`.

The level switch itself is handled by the plugin's hook, which has already
recorded it. Your job is only to confirm it in one line, then stop.

- An argument was given (`lite`, `full`, `ultra`, `off`) — confirm the new
  level in one short sentence. Nothing else.
- No argument — print the menu below verbatim, marking the current level with
  `>`. The active level appears in the hook context above this message.

```
espresso — cut the fluff

  /espresso lite    strip the fluff, answer short
  /espresso full    lite + ask which one when ambiguous  (default)
  /espresso ultra   full + call out a wrong premise first
  /espresso off     stop
  /espresso default <level>   persist across sessions

  also off: "stop espresso" / "normal mode"
```

Do not explain the levels beyond the card. Do not offer follow-ups.
