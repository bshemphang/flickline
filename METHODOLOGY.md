# Flickline methodology

How the game was built and tested, with numbers traced to source files or records. Gameplay design parameters and published measurements are identified separately; the synthetic bots are not human-performance measurements.

## How it was built

The scoring rules live in one pure file, src/logic.js, with no browser calls in it. That was a deliberate choice: pure functions can be tested with node in under a second, with no browser and no network, and the page can trust them because the same functions run in both places. The page logic lives in game.js, which handles rounds, spawning, input, attract mode, the leaderboard, the round log, and the auto reset. Sound is WebAudio tones only in src/sound.js, with no audio files and no network.

The stack is plain HTML, CSS, and JavaScript, with no framework and no build step. Scores and rounds live in localStorage under flickline-board-v1, flickline-easy-board-v1, and flickline-rounds-v1, so the game works offline and board.html reads the matching mode board in the same browser profile. The only external check in the whole loop is a local HTTP server for playtests.

The build grew in small verified steps. v0.1 was a playable prototype with 9 logic tests. v0.2 added flick distance, the three phase ramp, the streak shield, booth mode, and the second screen board, with 15 tests. v0.3 added sound, the 20 round log, and the round summary, with 19 tests. v0.4 was the video script and the workflow story, with no new tests. v0.5 tuned the difficulty from a simulation, added the spawn gap, popups, initials, CSV export, reduced motion, and the demo target strip, with 24 tests. v0.6 added attract mode and the 30 player soak test, with 28 tests. v0.7 added the mobile touch fallback, README, and methodology notes, with 30 tests. v0.8 tightened two weak spots the v0.6 soak exposed, a faded target that never broke the combo and a speed bonus that paid the same to a 65 ms player and a 160 ms player, with 33 tests. v1.0 was built in JetBrains WebStorm with AI Coding Agent Junie, adding live Flickline vector trails and hit FX, a post-round shot map and esports playstyle scouting card, Blitz 30s mode, a broadcast podium second screen with instant storage sync, combo pitch-scaled audio, keyboard initials with auto-reset pause, and a zero-dependency Node static server, with 39 tests.

JetBrains tooling used: JetBrains WebStorm (`.idea/` committed in the repository as supporting evidence) and AI Coding Agent Junie. See `AI_WORKFLOW.md` for the full Bonus Prize workflow breakdown.

## Node logic tests

Command: node test/game.test.mjs, from the flickline folder. Source: test/game.test.mjs.

<<<<<<< HEAD
39 checks pass, 0 fail. The checks cover the 60 second Classic round and 30 second Blitz sprint mode, hit and gold points, combo and speed bonuses including the v0.8 sub 150 ms tier of 35 points, the 25 point miss cost with the score floor at zero, the v0.8 faded target rule that breaks the combo with no score, shot, or shield cost, accuracy and average reaction math, all five rank bands at their edges for both Classic and Blitz modes, points to the next rank including null at S, the top 10 board sort, the 12 percent gold chance, flick distance and flick velocity (px/s) math, the three phase ramp sizes and speeds, the 140 px spawn gap, initials validation and saving, CSV output, the streak shield earn and absorb rules, all ten sound tones (including `shieldEarn` and `tick`), the 20 round log cap with newest first order, the round summary and board session telemetry math, all seven playstyle scouting archetypes, the 85 percent attract hit chance over 1000 seeded rolls, the touch target size floor, and a seeded 30 round node soak.
=======
59 checks pass, 0 fail. The checks cover the 60 second Classic round and 30 second Blitz sprint mode, hit and gold points, combo and speed bonuses including the v0.8 sub 150 ms tier of 35 points, the 25 point miss cost with the score floor at zero, the v0.8 faded target rule that breaks the combo with no score, shot, or shield cost, accuracy and average reaction math, all five rank bands at their edges for both Classic and Blitz modes, points to the next rank including null at S, the top 10 board sort, the 12 percent gold chance, flick distance and flick velocity (px/s) math, the three phase ramp sizes and speeds, the 140 px spawn gap, initials validation and saving, CSV output, the streak shield earn and absorb rules, all ten sound tones (including `shieldEarn` and `tick`), the 20 round log cap with newest first order, the round summary and board session telemetry math, all seven playstyle scouting archetypes, the 85 percent attract hit chance over 1000 seeded rolls, the touch target size floor, and a seeded 30 round node soak. The 20 checks added in v1.0 cover Overdrive at combo 15 with the 1.25x multiplier, Flick Chain generation and the plus 350 clear bonus, the deterministic Live Ghost Duel benchmark and pace delta, 3D stage geometry and perspective projection, the adaptive soundtrack BPM and layers, decoy hits at minus 150 with combo reset through a shield, best reaction tracking, percentile and tier math, the offline QR encoder, the 30 second attract cycle, mid-round walk-away warning at 10 seconds and abandon at 15 seconds, honest crowd prompts, median reaction math, pro benchmark bands, tempo cadence, the static data/pro.json size and contents, and the repository-wide IP compliance sweep.
>>>>>>> 6274bb49841f150da77eae699062db4c4d5835b7

The seeded node soak in the test file runs 30 rounds across three profiles, skilled, average, and casual, with the mulberry32 seed 20261201. Re-running that simulation under v0.8 gives scores from 13325 to 24265, 26 S and 4 A, per profile averages of skilled 23490, average 19506, and casual 15235, a board of 10 topped by 24265, a log of 20, and a round summary of best 23590, average 19075, best accuracy 100 percent. The skilled average rose from 22458 in v0.7 to 23490 in v0.8, because the new sub 150 ms tier pays the skilled profile, whose reactions run 120 ms plus or minus 40, while the average and casual profiles are unchanged, since their reactions sit above 150 ms. The test itself asserts the board cap, the log cap, the sort order, the newest first order, the rank match for every round, and a clean JSON round trip for both stores.

Two checks are new in v0.7. They assert that touch play lifts a 40 px target to 48 px while leaving 52 px and 64 px targets alone, that desktop sizes are unchanged, and that every ramp phase is at least 48 px under touch. The floor itself is TOUCH_MIN_TARGET_PX, 48, in src/logic.js, and the helper is effectiveTargetSizePx in the same file. The desktop ramp in rampForElapsed is untouched.

## Difficulty tuning

The rank bands were tuned in v0.5 from a 200 round simulation per skill profile. Source: the project PLAN.md record, since the simulation script was not kept as a file. The v0.4 bands were broken: a casual player averaged 4855 and an average player scored S in 200 of 200 simulated rounds. The bands moved to S 15000, A 11000, B 7500, C 4500, and phases 2 and 3 hardened to 52 px, 850 ms, 520 ms, then 40 px, 700 ms, 400 ms. The same simulation then gave a casual player about 4600 (C or D), an average player about 10800 (B or A, never S), a skilled player about 17200 (S in 96 of 100), and an elite player all S.

## Headless mouse playtest, v0.5

Script: playtest/headless.mjs. Log: playtest/headless-v0.5.json.

8 full 60 second rounds with real mouse clicks in headless Chromium, 3 skilled, 3 average, 2 casual. Scores: skilled 22550, 22400, 22550, all S with 119 hits and 100 percent accuracy; average 22055, 22565, 22985, all S with 119 hits and 100 percent accuracy; casual 14550 and 14205, both A with 84 and 85 hits and 99 and 100 percent accuracy. The spawn gap held on 118 of 118 checks in every round, 944 of 944 in total. Popups were 119 per full hit round and 85 per casual round. Initials ACE were saved on round 1 and shown on the board. The board held 8 entries, the round log held 8 entries, and the summary read 8 rounds, best 22985, average 20483, best accuracy 100 percent. The CSV downloaded as flickline-rounds.csv. Booth mode hid the clear button, started with sound off, and turned sound on after a round started. The auto reset returned to the start screen after all 8 rounds.

The run had 1 console error, a favicon 404. That was fixed with an inline SVG favicon and re-checked at 0 errors.

One reading in that log needs a note. The board page check in headless-v0.5.json reads "No scores yet", because it opened board.html in a fresh browser context with empty localStorage. That was a test artifact, not a game bug. The PLAN.md records the same-context re-check, which showed best 22985 with initials and the gap to the leader.

Honest limit for this playtest and the soak below: the bot moves the mouse straight to the centre of each target, so these scores are a mechanics ceiling, not human scores. Human difficulty calibration is the 200 round simulation above.

## Browser soak test, v0.6

Script: playtest/soak-v0.6.mjs. Log: playtest/soak-v0.6.json.

30 full 60 second rounds back to back with real mouse clicks, 10 each skilled, average, and casual, about 32 minutes of play. Scores ran from 14040 to 23425, with 23 S and 7 A. Per profile averages were skilled 22851, average 22489, and casual 14606. 3538 targets spawned, and the 140 px gap held on all 3508 gaps checked. 3239 popups fired. Frame rate averaged 60 every round, with the lowest 1 second dip at 50. The board held 10 entries topped by 23425, equal to the best round. The round log capped at 20, newest first, with the newest score 15185 equal to round 30. The summary read 20 rounds, best 23425, average 19816, best accuracy 100 percent. Both stores survived a JSON round trip. The CSV downloaded. Attract mode spawned 8 demo targets with a ghost cursor and a demo score of 955, and wrote nothing to the board or the log. After the final auto reset, attract resumed with the board still at 10 and the log still at 20. Console errors: 0. Failures: 0.

## The stale reset bug, found and fixed in v0.6

The first soak run caught a real bug before it shipped. A fast player could hit Play again inside the 8 second auto reset window. The pending reset timer was still alive, so it fired mid round and dropped the start screen over the live arena, swallowing every click. Rounds 2 to 6 in that first run landed only 11 to 13 hits each, with the score frozen.

The fix, in game.js, has two parts. startRound clears the pending reset timer, and the reset callback returns early when a round is playing. A mid round check at 10 seconds confirms the start screen stays hidden. After the fix the full soak re-ran clean: all 30 rounds show startScreenHiddenAt10s true in soak-v0.6.json, and the failure list in that log is empty.

## Mobile touch playtest, v0.7

Script: playtest/mobile-v0.7.mjs. Log: playtest/mobile-v0.7.json.

Headless Chromium at 390 by 844 with touch on, then 360 by 740. The game was played by fingertip taps, not mouse clicks.

Layout: at 390 by 844 the page scroll width is 390 against an inner width of 390, so there is no horizontal overflow. The Start button measures 161 by 53 px. The arena measures 366 by 420 px. The stats row measures 366 px wide. The touch body class is set, so touch sizing engaged. At 360 by 740 the page scroll width is 360 against an inner width of 360, the Start button is again 161 by 53 px, and the arena is 336 by 420 px.

Tap Start: tapping the Start button started a round, the start screen hid, and the demo targets and ghost cursor cleared.

Touch round: 156 taps, 119 targets seen, 119 hits, 76 percent accuracy, 225 ms average reaction, average flick 214 px, longest flick 372 px, shields used 2, score 18370, rank S. Every target spawned at 48 px or wider, with a minimum spawn width of 48 px and a maximum of 64 px. The smallest live width seen was 45 px, which is a phase 3 target partway through its shrink animation, not a spawn size. The shrink animation scales targets down over their life on desktop and touch alike, and the spawn size is what the 48 px floor governs.

Initials: the letter keys measure 44 by 44 px. Tapping A, C, and E saved "Saved as ACE on the board", and the board first row read "ACE, 18370 points, Rank S, 76 percent accuracy, 225 ms, avg flick 214px".

Auto reset: after the round, the start screen returned, attract mode resumed with its class and ghost cursor, and the board and log were untouched.

Console errors: 0. Failures: 0.

A desktop smoke check ran in the same session: 12 mouse clicks in the first seconds of a round landed 7 hits for a score of 985 at 56 seconds left, phase 1 of 3, with 0 console errors. That confirms the touch changes did not break mouse play.

## v0.8 soak analysis and polish

The v0.6 browser soak log was re-read in full for v0.8, round by round, instead of trusting its summary. Per profile, over 10 rounds each: skilled averaged 22851, range 22225 to 23425, spread 1200, standard deviation 371, 118 to 119 hits every round, 100 percent accuracy, reactions 65 to 70 ms. Average averaged 22489, range 21475 to 23290, spread 1815, standard deviation 624, 119 hits every round, 100 percent accuracy, reactions 154 to 160 ms. Casual averaged 14606, range 14040 to 15370, spread 1330, standard deviation 508, 85 to 86 hits every round, 99 to 100 percent accuracy, reactions 562 to 603 ms. Overall mean 19982, 23 S and 7 A. Total spawns 3538, total popups 3239, total hits 3236, with the 3 extra popups being shield popups. Frame rate averaged 60 every round, lowest 1 second dip 50. Console errors 0, failures 0.

Three weak spots came out of that read.

First, the speed bonus did not separate fast from merely accurate. Skilled and average bots both hit every target, and both earned the same 25 point bonus on every hit, because both sat under 250 ms, so their means were only 362 apart, 1.6 percent. The fix, in src/logic.js pointsForHit, adds a 35 point tier at 150 ms or under, keeping 25 at 250 ms or under and 10 at 400 ms or under. The seeded node soak confirms the gap widens: the skilled average rises from 22458 to 23490 while the average profile stays at 19506. Rank bands are unchanged, and the node soak still gives 26 S and 4 A.

Second, a faded target cost nothing. The casual bots let about 32 of 118 targets fade each round, 85 to 86 hits from 118 spawns, and kept their combo bonus on the next hit, because game.js only removed the faded element and never touched the round. The fix adds applyExpiry in src/logic.js and calls it from the spawn timeout in game.js when the element is still on the page: combo back to zero, score, shots, and shields untouched, so accuracy still counts clicks only and a held shield stays held. The same rule now resets the attract demo combo when a demo target fades. The v0.8 smoke playtest verifies it in the browser: combo 13 fell to 0 after a 1600 ms pause with no clicks, and the score stayed at 2005.

Third, the soak barely exercised the shield in the browser. Casual rounds used only 3 shields in total across 10 rounds, even though each casual round had about 21 deliberate miss clicks, because those clicks landed at a fixed point outside the arena and recorded no miss at all. That is a test gap, not a game bug: the shield rules are covered by node tests, and the browser soak never actually triggered them. It is recorded here rather than papered over, and a full re-soak should aim its miss clicks inside the arena.

Two smaller notes from the same read. Hits ran 119 against 118 observed spawns in most rounds, a test artifact: the soak script clears its spawn list after the first target of the round has already spawned, so the first spawn is never counted. The game spawns correctly. And casual scores straddle the S line, with 3 of 10 casual rounds reaching S at 15185 to 15370 on gold luck, while the human simulation puts a casual player near 4600. That gap is the known bot ceiling: the bot teleports to the target centre, so its scores measure the mechanics, not human play, and the rank bands stay tuned to the human simulation.

## Headless smoke playtest, v0.8

Script: playtest/smoke-v0.8.mjs. Log: playtest/smoke-v0.8.json.

Attract mode ran with a demo score of 1075, board 0, log 0. A real round started clean with 2 live targets and no demo targets or ghost cursor. Desktop play: 13 mouse clicks, 13 hits, score 2005 at 52 seconds left, average flick 429 px, start screen hidden mid round. The expiry check then built a combo of 13, paused 1600 ms with no clicks, and read combo 0 with the score still 2005. The board page loaded. Touch at 390 by 844: no horizontal overflow, Start button 161 by 53 px, touch body class set, tap Start started a round. Console errors 0, failures 0.

The desktop score of 2005, against 1955 for the same 13 hit smoke in v0.7, is consistent with the new speed tier: the fast clicks in this run earned the extra 10 points each.

## v1.0 booth polish and WebStorm + Junie upgrades

Two real gameplay and UX bugs were caught and fixed during the v1.0 audit in JetBrains WebStorm with Junie:

1. **Target shrink animation duration mismatch:** `style.css` hardcoded `animation: shrink 1.1s linear forwards`, so Phase 2 (850 ms) and Phase 3 (700 ms) targets vanished before finishing their shrink telegraph. `spawnTarget()` in `game.js` now binds `el.style.animationDuration = ramp.lifetimeMs + 'ms'` on every spawned target.
<<<<<<< HEAD
2. **Auto-reset race during initials entry:** The 8-second auto-reset timer could wipe the end screen while a player was midway through tapping their 3-letter tag. `scheduleAutoReset()` now extends the timer whenever a letter or Backspace is entered, and desktop players can also type `A–Z`, `Backspace`, and `Enter` directly on the keyboard.

v1.0 also adds the live Flickline vector FX canvas (`#fxCanvas`), post-round shot map (`#shotMap`) with longest-flick highlight, pure esports playstyle profiler (`classifyPlaystyle` and `flickVelocityPxPerSec` in `src/logic.js`), 30-second Blitz sprint mode (`MODES`, `modeConfig`), combo-pitched hit audio plus `shieldEarn`/`tick` cues, broadcast Top-3 podium and telemetry bar in `board.html` with instant `storage` event sync, and a zero-dependency Node server (`server.mjs`).

## v1.1 research-led changes and limits

Easy is a separate 60-second mode with three tuning rows in `rampForElapsed`: 0–15 seconds uses 72 px targets, 1600 ms lifetime, and 900 ms spawn interval; 15–35 uses 64 px / 1400 ms / 800 ms; 35–60 uses 52 px / 1100 ms / 650 ms. The first three targets retain the shared no-expiry warm-up rule. Chains are held until 15 seconds, decoys are absent for the first 15 seconds and reduced to a 5 percent spawn chance through 35 seconds, and Easy leaderboard entries use `flickline-easy-board-v1` so they do not compete with Classic or Blitz.

VS is a timed score race: first to 12,600 in Easy/Classic or 5,000 in Blitz ends the round; otherwise compare scores when the selected clock expires. The four local bot profiles use deterministic seeds and a log-normal reaction sampler derived from each profile's configured mean and spread. Their modeled accuracy, miss rate, travel time, chain rate, and decoy-hit rate feed the same scoring helpers as player rounds. Those values are Flickline design parameters proposed for playtesting, not published bot specifications, real player averages, GRID statistics, or an AI that adapts to the player. The fixed Booth Line remains a deterministic baseline.

The color-vision control now explains its effect in plain language and shows a live four-target preview; the preset names describe reticle shapes, six static colors are available, and changes are locked outside the start screen. The short race-result animation respects `prefers-reduced-motion` and does not delay the normal result/reset path.

The current offline Node suite has 62 checks (59 existing plus 3 v1.1 checks) covering Easy ramp/gating, deterministic bot simulation, and reticle options. No new human playtest, browser usability study, or booth measurement has been conducted for v1.1; the proposed ramp and bot parameters still need real-player tuning before they should be described as balanced.

## What was checked by hand, and what was not

Historical v1.0 checks: 39 node logic tests, JS syntax verification, local serve checks, and the mobile/v0.8 smoke playtests described above. For the current v1.1 changes, `npm test` passes 62 checks and `node --check` passes for `game.js`, `src/logic.js`, and `test/game.test.mjs`. A v1.1 browser playthrough and multi-person playtest have not been run yet.

Remaining submission steps outside this code validation: run the v1.1 modes in a browser with human testers, record actual feedback and tune from it, deploy to public static hosting (e.g. GitHub Pages / Netlify), and record the up-to-3-minute YouTube demo video.
=======
2. **Auto-reset race during initials entry:** The 8-second auto-reset timer could wipe the end screen while a player was midway through tapping their 3-letter tag. `scheduleAutoReset()` now extends the timer whenever a letter or Backspace is entered, and desktop players can also type `A-Z`, `Backspace`, and `Enter` directly on the keyboard.

v1.0 also adds Laser-Linked Flick Chains (`1 -> 2 -> 3`, plus 350 on clear), the Live Ghost Duel against LINE or the reigning Booth Ghost, Flickline Overdrive at combo 15 with a 1.25x multiplier on fast hits, gold stars, and chain clears, color-blind-safe decoy targets (minus 150, combo reset even through a shield), the interactive 3D holographic stage (`src/stage3d.js`), the adaptive Web Audio soundtrack (`src/sound.js`), the offline QR generator (`src/qr.js`) and the 1080x1920 PNG Share Card plus `.webm` highlight exporter (`src/card.js`), the hidden Booth Operator Panel with walk-away reset control and CSV exports, the visible walk-away countdown and CB Safe toggle, the live Flickline vector FX canvas (`#fxCanvas`), post-round shot map (`#shotMap`) with longest-flick highlight, pure esports playstyle profiler (`classifyPlaystyle` and `flickVelocityPxPerSec` in `src/logic.js`), 30-second Blitz sprint mode (`MODES`, `modeConfig`), combo-pitched hit audio plus `shieldEarn`/`tick` cues, broadcast Top-3 podium and telemetry bar in `board.html` with instant `storage` event sync, honest pro comparison benchmarks from `data/pro.json`, and a zero-dependency Node server (`server.mjs`). The default walk-away reset is now 12 seconds, configurable in the Operator Panel.

## What was checked by hand, and what was not

Checked by running code: all 59 node logic tests (`node test/game.test.mjs`, 59 passed, 0 failed), JS syntax verification (`node --check game.js`), the serve check on index, board, style, game, logic, and sound, the mobile touch playtest above, and the v0.8 smoke playtest above, including the faded target combo check in the browser. No new browser soak or smoke log was recorded for v1.0 yet, so the v1.0 features above are covered by node tests only until a v1.0 browser playthrough is run.

Remaining submission steps outside the repo: deploying to public static hosting (e.g. GitHub Pages / Netlify) and recording the up-to-3-minute YouTube demo video.
>>>>>>> 6274bb49841f150da77eae699062db4c4d5835b7
