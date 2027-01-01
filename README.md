# מבוך הדרקון (Dragon's Dungeon)

A 3D fantasy dungeon in Hebrew for a child who has reached the top of the SugiGames learning apps. Every door opens by thinking: he breaks chests into gold bars and bars into coins, instead of picking an answer.

A static site (PWA) with no build step: plain ES modules and a local copy of Three.js. It works offline after the first load, and everything is saved on the device only.

**Status: all five milestones are built.** What still needs a person is in [TO-TEST.md](TO-TEST.md); all Hebrew to approve is in [CONTENT-REVIEW.md](CONTENT-REVIEW.md).

## Run

```sh
npx http-server -c-1 .
```

Open it through a server, not `file://`.

## The rooms

| Room | Door | Twist | Treasure | To wear |
| --- | --- | --- | --- | --- |
| Dragon's Vault | borrowing | across zeros, adding | a missing number | golden lantern |
| Vanishing Stairs | the next number | missing in the middle | making 100 | cape |
| Root Crystals | three words of a family | the root's three letters | two written clues to a key | crystal necklace |
| Spell Forge | write a word he hears | all 27 letters | a two-word spell | hat |
| Firefly Bridge | guess the letters | fewer fireflies | two words, no clue | a firefly |
| Statue Hall | chess tactics and endings | mate in two | mate in three | crown |

A room's door and twist chambers earn its scale. Six scales open the great gate: six bells, one short riddle at each, wake the dragon, and it takes him flying over the kingdom as often as he likes.

## Difficulty matching

Each chamber of every room has four levels (all of them are listed in CONTENT-REVIEW.md and in the parents' area). A room's level moves on its own. A child normally starts at level 2, the top level of the source app; the parent can pick 1–3 at set-up and 1–4 later.

The vault, for example:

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
| `puzzles/index.js` | Every room's puzzles in one place. A module exports `LEVELS`, `MISTAKES` and `generate(chamber, level, seed, index)`; all pure and seedable |
| `puzzles/sign.js` | The door riddles |
| `puzzles/words.js`, `puzzles/chess/` | Copied from Spelling-bee and Sugi Chess, contents unchanged |
| `rooms/` | `hub`, `hall` (a room's three doors), `room` (what the puzzle rooms share), one file per room, `keys` (letter stones), `door` (the round doors and their gems), `lair` (dragon and bells), `flight` over the `kingdom` (the land, computed from the one height rule in `land`), `growth` (ivy, seams and rubble of each room, the hoard), `walk` (moving around) |
| `js/match.js`, `js/session.js` | Difficulty matching; which puzzle is next and what is remembered |
| `js/store.js` | Saving, repair of old saves, backup |
| `js/phrases.js` | Everything spoken, one fixed key each |
| `js/voice.js`, `voice/` | The recorded voice: a clip for every line, in six packs; numbers, signs and spelled words are joined from clips |
| `tools/voice/` | Makes the clips (see "The voice") |
| `listen.html` | Plays every line, to check the voice by ear |
| `js/surface.js` | How things look in the light: one shader for stone, wood, metal, skin, crystal, paint and water, with torch light, reflections and a plain version for slow devices. Colours that a riddle asks about must use the kind `paint`, so lamps cannot change them |
| `js/grow.js`, `js/noise.js` | Shapes that grow from a rule and a seed, with nothing to download: noise, rocks, trees, firs, grass, flowers, ivy, seams in a wall, castle towers |
| `js/engine.js`, `js/kit.js`, `js/actors.js`, `js/dragon.js`, `js/things.js` | Camera, input, automatic quality; low-poly parts; characters and what they wear; the 28 things of the forge |
| `js/models.js`, `js/unpack.js`, `models/`, `tools/models/` | Sculpted characters with bones: Nitzotz, the great dragon, the explorer, the mice and the stone guardian. Each has a Python file that sculpts it from smooth volumes, made light by Blender; `clay.py` holds what they share and how to run them. `node tools/icon.mjs` draws the icons from it |
| `js/load.js` | Gets all files at once and shows a bar on a slow first visit. After adding or changing files: `node tools/sizes.mjs` |
| `sw.js` | Offline. **Raise `CACHE` at every release** |

`js/numbers.js` and `js/splash.js` are copied from Math-kids2, and `js/audio.js` and the column method are adapted from it.

## The voice

Every spoken line is a clip made in advance, so the game sounds the same on every phone and needs no internet after the first visit. The device's own voice speaks only if the clips have not arrived. The child's name is shown but not spoken: it is known only on the device.

The clips come from [BlueTTS](https://github.com/maxmelichov/BlueTTS). Set it up once (Python 3.12+, [uv](https://docs.astral.sh/uv/), ffmpeg, Node):

```sh
git clone https://github.com/maxmelichov/BlueTTS.git && cd BlueTTS && uv sync --extra hebrew
uv run python <game>/tools/voice/make_voice.py audition        # one sentence in all 15 voices
uv run python <game>/tools/voice/build.py                      # after any change of a text
uv run python <game>/tools/voice/build.py --voice tamar        # another voice
uv run python <game>/tools/voice/build.py --retake "תַּנִּין"     # a new take of a line
```

- `lines.mjs` collects every line from the game's data. A test fails when a line has no clip.
- `sounds.json` says how a word sounds when the voice reads its niqqud wrongly (stress, וָו, צָדִיק). Fix a word there once, and it is right in every line.
- `voice.json` holds the voice, the speed and the chosen takes.
- `check.py` lets a speech recogniser listen to all clips and lists what it heard differently. It does not replace listening in `listen.html`.

After a build, raise `CACHE` in `sw.js`.

BlueTTS is under the MIT licence. Its voices are based on speakers of [LibriTTS-R](https://www.openslr.org/141/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). `listen.html` credits both.

## Choices made

- **Tap** a chest or bar to break it, **drag** it to the tray to pay. Because a tap already breaks, the version without dragging is a tap on the tray ring above the platform, which takes one piece.
- When adding, one drag or tap moves the whole pile, because carrying coins one by one teaches nothing.
- If he sets the right number without touching the treasure, the door opens. Solving it in his head is not a mistake.
- Too much treasure in the tray only makes the statue sneeze it back. Only a wrong number at the wheel counts as a miss.
- The first hint does not cost a first try, the second does.
- After a hint the next one takes 3 minutes (`HINT_WAIT` in `js/config.js`): one saved clock for the whole castle. Every riddle solved without a hint takes a minute off.
- A wrong answer explains the mistake but never gives the first step, or guessing would be a way around the wait. The third one shows the solution, and a new riddle takes its place.
- A missed riddle comes back in a later session, not in the same one.
- The music button also mutes the effects. Both mute buttons are on the title screen, because only home, replay and hint may stay on screen during play.
- The top addition level of Math-kids2 asks for at least one carry; the vault asks for two, as the design document says.

## Tests

```sh
npm test                                     # 1,000 seeds per chamber and level, matching, paths, saving, offline list
node tests/e2e.mjs chromium 390x844 1        # real touches; chromium or webkit, any size
                                             # part: 1, 2, stairs, forge-twist, dragon, …
```

`?debug` in the address exposes `window.dungeon` for tests.

## Deployment

GitHub Pages through GitHub Actions. Once, in the repository settings: Pages → Source = "GitHub Actions".
