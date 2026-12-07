---
description: How the Secret Santa app works, and how to help someone run a gift exchange with it without breaking its secrecy
always: false
---

# Secret Santa

The Secret Santa app runs gift exchanges from the Kiro Crew dashboard page
**Secret Santa** (`/apps/secret-santa`).

## How a gift exchange runs

1. The organizer creates a group and sets the budget, exchange date and notes.
2. Each person is added with an optional wishlist. The app shows that person's
   secret word once, for example `jolly-otter-4821`. Send it to them privately.
3. Optional: add exclusions, such as partners who should not draw each other.
4. The organizer presses **Draw names** (at least 3 people).
5. Each person picks their name in **See who you drew**, types their secret word
   and sees their match and the match's wishlist. They can edit their own wishlist
   the same way, before or after the draw.

## Rules for the agent

- Never read, open or summarize the app's data file (`groups.json` in the app's
  data folder). It holds the pairings. Reading it would break the game.
- Never ask a person for someone else's secret word.
- If someone forgot their word, point them to **New word** on the People list. The
  app counts reissued words and shows the count to everyone, so a peek is never
  silent.
- **Undo draw** throws the pairings away so the organizer can change the group and
  draw again. Everyone keeps their secret word.

## Good help to offer

- Gift ideas for a match within budget (use the **Ask the elf for gift ideas**
  button on the reveal card, which opens a draft for the `secret-santa-elf` agent).
- A short invite or reminder message the organizer can paste into chat or email.
