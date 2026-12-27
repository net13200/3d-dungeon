# מבוך הדרקון (Dragon's Dungeon)

A 3D fantasy dungeon in Hebrew for a child who has reached the top of the SugiGames learning apps. Every door opens by thinking: he breaks chests into gold bars and bars into coins, instead of picking an answer.

A static site (PWA) with no build step: plain ES modules and a local copy of Three.js. It works offline after the first load, and everything is saved on the device only.

**Status: Milestone 1.** The hub and the complete Dragon's Vault. The other five doors are still asleep.

## Run

```sh
npx http-server -c-1 .
```

Open it through a server, not `file://`.

## Difficulty matching

Each chamber has four levels. A child normally starts at level 2, the top level of the source app; the parent can pick 1–3 at set-up and 1–4 later.

| Level | Door | Twist | Treasure |
| --- | --- | --- | --- |
| 1 | 203 − 48 | 300 − 64, small two-carry sums | 203 − ? = 155 |
| 2 | 302 − 147 | 500 − 268, 347 + 285 | 302 − ? = 155 |
| 3 | 805 − 367, no counters on the platforms | up to 999, no counters | also "how many at first?" |
| 4 | 904 − 578, only hard facts (6–9) | three numbers: 186 + 247 + 389 | also "how many were added?" |

The rules are in `js/match.js`:

- 5 first tries in a row: one level up.
- The full solution needed twice in a row: one easier puzzle, then back.
- 4 or fewer first tries in the last 10: one level down. This is an addition to the design document, so that a level that stays too hard does not go on for ever.
- The child is never told. The parents' area shows the first-try rate against the 60–80% target, and can fix the level.

Even level 1 of the door always borrows through zero.

## The sign at the doors

Inside a room, nothing glows: a written sign tells which of the three doors opens. Neither of its two sentences is enough alone, and a wrong door brings a new sign and new doors, so reading is quicker than guessing. It is not read aloud until he has tried twice or asked for help. The right door always leads to the next chamber.

It has its own four levels, matched separately from the arithmetic (`puzzles/sign.js`): 1 with niqqud, 2 without niqqud and with a "not", 3 with one sentence that compares doors, 4 with two.

## Files

| Path | What |
| --- | --- |
| `js/config.js` | Name, rooms, limits. The title also stands in `index.html` and `manifest.webmanifest`; a test compares them |
| `puzzles/vault.js` | Puzzles, treasure moves, mistakes, hints. Pure and seedable |
| `puzzles/sign.js` | The door riddles |
| `rooms/` | `hub`, `hall` (a room's three doors), `vault` (the puzzle), `walk` (moving around) |
| `js/match.js`, `js/session.js` | Difficulty matching; which puzzle is next and what is remembered |
| `js/store.js` | Saving, repair of old saves, backup |
| `js/phrases.js` | Everything spoken, one fixed key each; `RECORDINGS` replaces a phrase by a file in `audio/` |
| `js/engine.js`, `js/kit.js`, `js/actors.js` | Camera, input, automatic quality; low-poly parts; characters |
| `sw.js` | Offline. **Raise `CACHE` at every release** |

`js/numbers.js` and `js/splash.js` are copied from Math-kids2, and `js/audio.js` and the column method are adapted from it.

## Choices made

- **Tap** a chest or bar to break it, **drag** it to the tray to pay. Because a tap already breaks, the version without dragging is a tap on the tray ring above the platform, which takes one piece.
- When adding, one drag or tap moves the whole pile, because carrying coins one by one teaches nothing.
- If he sets the right number without touching the treasure, the door opens. Solving it in his head is not a mistake.
- Too much treasure in the tray only makes the statue sneeze it back. Only a wrong number at the wheel counts as a miss.
- The first hint does not cost a first try, the second does.
- A missed riddle comes back in a later session, not in the same one.
- The music button also mutes the effects. Both mute buttons are on the title screen, because only home, replay and hint may stay on screen during play.
- The top addition level of Math-kids2 asks for at least one carry; the vault asks for two, as the design document says.

## Tests

```sh
npm test                                     # 1,000 seeds per chamber and level, matching, paths, saving, offline list
node tests/e2e.mjs chromium 390x844 1        # real touches; part 1 or 2, chromium or webkit, any size
```

`?debug` in the address exposes `window.dungeon` for tests.

## Deployment

GitHub Pages through GitHub Actions. Once, in the repository settings: Pages → Source = "GitHub Actions".
