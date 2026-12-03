# Flickline

A 60 second flick and reaction trainer for a Cloud9 booth. Built for the Cloud9 x JetBrains Sky's the Limit Hackathon 2026, Category 3, Event Mini Game. One round takes under 3 minutes including the end screen and the auto reset, so a queue of players moves fast.

Original name, art, and code. No Riot assets, no Cloud9 logo copy, no network, no account, no sign in. Everything runs in the browser and every score stays on the machine it was played on.

## How to play

Choose Easy, Classic, or Blitz and an opponent, then press Start, press Space, or tap anywhere in the arena. Targets appear at random spots and shrink, then fade. Tap or click each one before it fades.

VS races use the selected mode's clock: first to 12,600 points in Easy/Classic or 5,000 in Blitz wins immediately; otherwise the higher score wins when time expires. Easy uses its own score board (`flickline-easy-board-v1`); bots are deterministic synthetic simulations whose reaction, accuracy, and flick-travel parameters are Flickline design choices, not measured player averages.

A normal target pays 100 points. A gold target pays 250. Gold targets show a star, normal targets show a centre dot, so the kind is never colour only. A miss costs 25 points and breaks your combo. Your score never goes below zero.

Every 10 hit streak earns a shield, at most one held at a time. A shield absorbs one miss and leaves your combo and score alone.

Targets get smaller and faster as the round goes on. Phase 1 runs 0 to 20 seconds, phase 2 runs 20 to 40 seconds, phase 3 runs 40 to 60 seconds. A banner announces each new phase.

When the round ends you get your score, rank, hits, accuracy, average reaction time, average and longest flick distance, best combo, and shields used. Pick three initials on the letter grid to put your name on the board. The board resets by itself 8 seconds after the round ends, and the next player starts from a clean screen. While nobody plays, a demo plays itself on the start screen so the booth draws a crowd.

## Scoring

Base points per hit:

- Normal target: 100
- Gold target: 250, and 12 percent of spawns are gold

Bonuses, added to every hit:

- Combo: 5 points per combo step, up to 50 at a combo of 10 or more
- Fast hit: 35 points when the reaction is 150 ms or under, 25 points when it is 250 ms or under, 10 points when it is 400 ms or under

Miss: minus 25 points, combo back to zero, unless a shield absorbs it. A target that fades unclicked also breaks your combo, with no score penalty and no shield used, so waiting for easy targets does not keep a combo alive.

Hitting a decoy costs 150 points and breaks combo even with a shield; ignoring it is free. A completed `1 → 2 → 3` chain awards 350 points (scaled during Overdrive).

Flick distance is the straight line in pixels from your last hit to the next one. It is shown live as an average, and the end screen shows the average and the longest flick.

## Ranks

Ranks come from the final score only:

- S: 15000 and above
- A: 11000 to 14999
- B: 7500 to 10999
- C: 4500 to 7499
- D: below 4500

The end screen also tells you how many points you need for the next rank up. At S it says there is nothing above S.

The bands were tuned in v0.5 from a 200 round simulation per skill profile. The v0.4 bands made S free, with an average player scoring S in 200 of 200 simulated rounds. The current bands give a clean spread: a casual player averages about 4600, an average player about 10800 and never S, a skilled player about 17200 with S in 96 of 100. See METHODOLOGY.md for the numbers and their sources.

Easy uses its own score bands: S 9,000+, A 6,600–8,999, B 4,500–6,599, C 2,700–4,499, D below 2,700. The Easy board is isolated from Classic and Blitz; these bands are initial design values and need human playtest calibration.

## Target sizes and speed

Easy: 0–15 seconds, 72 px / 1600 ms / 900 ms; 15–35 seconds, 64 px / 1400 ms / 800 ms; 35–60 seconds, 52 px / 1100 ms / 650 ms. Chains begin after 15 seconds and decoys are delayed; its top 10 is stored separately.

Classic Phase 1, 0 to 20 seconds: 64 px targets, 1100 ms life, new target every 650 ms.
Phase 2, 20 to 40 seconds: 52 px targets, 850 ms life, new target every 520 ms.
Phase 3, 40 to 60 seconds: 40 px targets, 700 ms life, new target every 400 ms.

Each new target spawns at least 140 px from the last one, so you have to flick for real instead of tapping the same spot twice.

On a touch screen the smallest target is lifted to 48 px, so phase 3 is 48 px under a finger and 40 px under a mouse. The desktop sizes do not change.

## How to run it

There is no build step and no `npm install`. You need Node.js 18+ (or Python 3, or any static file server) and a modern browser.

From the `flickline` folder, start the zero-dependency Node server:

```bash
npm start
# or: node server.mjs
```

Or with Python 3:

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

Then open:
- Game: `http://127.0.0.1:8765/index.html`
- Booth mode: `http://127.0.0.1:8765/index.html?booth=1`
- Second screen live leaderboard: `http://127.0.0.1:8765/board.html`

To run the logic tests:

```bash
npm test
# or: node test/game.test.mjs
```

That runs 33 checks with no browser and no network. All 33 must pass.

To run the mobile touch playtest, with the server up:

node playtest/mobile-v0.7.mjs

That opens the game in headless Chromium at a 390 by 844 phone viewport with touch on, plays a full round by tapping, and checks the layout at 390 by 844 and at 360 by 740.

## Mouse or touch

The game listens for pointer down, which covers mouse, touch, and pen with one handler, so there is no separate touch mode to switch on. On a phone the start and play again buttons are at least 52 px tall, the initials keys are 44 by 44 px, and the arena does not scroll or zoom when you tap a target. The layout fits a 360 px wide screen with no horizontal scroll. The stats row becomes a four column grid on a small screen so every value stays visible.

## Sound

Short WebAudio tones only, no audio files. Start, hit, gold, miss, shield, phase change, round end, and rank S each have their own tone. Sound is on by default. The Sound button mutes it, and a manual mute stays muted. In booth mode sound starts off and turns on when a round starts.

## Leaderboard and round log

The local leaderboard holds the top 10 scores on the machine, in localStorage, sorted high to low. Ties break on faster average reaction time. The last 20 rounds log holds the newest 20 rounds, newest first, with score, rank, accuracy, average reaction, flick distance, longest flick, best combo, and time. The page shows a summary of rounds played, best score, average score, and best accuracy.

The Download last 20 rounds (CSV) button saves flickline-rounds.csv with one row per round and a header row: score, rank, accuracy, avgMs, flickPx, longestPx, bestCombo, at.

## Booth mode

Add ?booth=1 to the page address for booth mode. It hides the Clear board button so the crowd cannot wipe the board, enlarges the headings and the stats, makes the arena taller, and keeps sound off until a round starts.

Open board.html on a second monitor for the live leaderboard. It shows the top 10, the best score, the latest round, and the live score gap; same-browser updates use BroadcastChannel/storage events with a polling fallback. It reads the same localStorage as the game page, so open it in the same browser profile as the game.

## Attract mode

When nobody is playing, the game plays itself on the start screen. A ghost cursor glides to demo targets and hits about 85 percent of them. The demo keeps its own score and never writes to the leaderboard or the round log. It stops the moment a real player starts, by tapping Start, pressing Space, or tapping anywhere in the arena, and it resumes after the 8 second auto reset.

## Accessibility

Targets are never colour only: normal targets have a centre dot and gold targets have a star. Reduced motion is respected: with prefers-reduced-motion on, the shrink, rise, and pulse animations stop and the ghost cursor moves without a glide. The game starts from the keyboard with Space, and the start and play again buttons are real buttons.

## Files

- index.html: the game page
- board.html: the second screen leaderboard
- game.js: the page logic, rounds, attract mode, board, and round log
- src/logic.js: pure scoring, ranks, ramp, shields, initials, CSV, and touch sizing, with no browser calls
- src/sound.js: the WebAudio tones
- style.css: all styling, including the small screen and touch rules
- test/game.test.mjs: the node logic tests
- playtest/mobile-v0.7.mjs: the headless mobile touch playtest
- playtest/smoke-v0.8.mjs: the headless desktop and touch smoke playtest, including the faded target combo check
- playtest/soak-v0.6.mjs: the 30 round browser soak test
- playtest/headless.mjs: the v0.5 headless mouse playtest
- METHODOLOGY.md: how the game was built and tested, with every number traced to its source
