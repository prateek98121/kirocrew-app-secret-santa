# Secret Santa for Kiro Crew

![Secret Santa](assets/hero.svg)

Secret Santa is a [Kiro Crew](https://github.com/kirodotdev/KiroCrew) app that runs a gift exchange where nobody, the organizer included, sees who drew whom.

## The problem it solves

Most Secret Santa tools need everyone's email address, or they make one person the keeper of every pairing. Pulling names from a hat keeps the secret, but only works when everyone is in the same room.

This app gives each person a secret word when they join. The word is shown once, to that person. After the draw, a person picks their name and types their word to see their match and their match's wishlist. The page never shows anyone else's match.

## Top use cases

1. **Team gift exchange.** The organizer creates a group with a budget and an exchange date and adds each teammate. Each teammate gets their secret word in a direct message. After the draw, they open the page, type their word and see who they're buying for.
2. **Family exchange with partners.** Add an exclusion for each couple so partners never draw each other. If the exclusions rule out every draw, the app says so instead of quietly breaking a rule.
3. **Gift ideas on a budget.** On the reveal card, **Ask the elf for gift ideas** opens a draft chat with the Secret Santa elf agent. The draft already holds the match's wishlist, the budget and the date. The chat opens as a temporary session, so it isn't kept in memory.

## How to use it

1. Install **Secret Santa** from the Kiro Crew App Store and enable it.
2. Open **Secret Santa** in the sidebar and create a group. Set the budget, date and notes.
3. Add each person, with an optional wishlist. Copy the secret word shown and send it to that person privately, then press **Done, hide it**.
4. Optional: add exclusions.
5. Press **Draw names**. You need at least 3 people.
6. Each person uses **See who you drew**: pick a name, type the secret word, read the match, then press **Hide** before passing the screen on. People can also edit their own wishlist there, before or after the draw.

**Forgot a word?** Press **New word** next to the person. Their old word stops working. The People list shows how many times a new word was issued, so a peek is never silent.

**Need to change the group after the draw?** **Undo draw** throws the pairings away and reopens the group.

## Privacy model

- Secret words are stored only as salted PBKDF2-SHA256 hashes.
- No screen or API response lists the pairings. A pairing is returned only to someone who sends the giver's secret word.
- Five wrong words in a row lock that name for a minute.
- Every change goes through the Kiro Crew owner check, so only the dashboard owner can make writes.
- The pairings live in `groups.json` in the app's data folder on the organizer's computer. Anyone who opens that file can read them, the same way someone could peek into the hat. The app's agent and skill are told never to read it.

## Where data lives

All data stays on your machine in the app's data folder, in `groups.json`. The app makes no network calls. Disabling the app keeps the data. Uninstalling the app keeps the data unless you choose to remove it.

## Development

```bash
python3 -m pip install pytest aiohttp flake8
python3 -m pytest -q tests
python3 -m flake8 --max-line-length 120 backend tests

cd ui
npm install
curl --fail -o src/kirocrew-app-sdk.d.ts http://localhost:5476/vendor/kirocrew-app-sdk.d.ts
npx tsc -p tsconfig.json
npm run build   # writes ui/dist/index.mjs, which is committed
```

Install a local checkout with `kirocrew app install /path/to/secret-santa`, then run `kirocrew app enable secret-santa`.

## License

Apache-2.0.
