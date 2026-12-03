# Flickline

Play it live: https://bshemphang.github.io/flickline/

A fast-paced esports flick and reaction mini game built for a Cloud9 booth. Entered in the **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026** - **Category 3: Event Mini Game** and **Bonus Prize: Best AI-Powered Workflow Story** (see [AI_WORKFLOW.md](AI_WORKFLOW.md)).

Built with **JetBrains WebStorm** (`.idea/` committed as supporting evidence) and **AI Coding Agent Junie**. Choose **Easy** or **Classic** for a 60-second round, or **Blitz** for a 30-second sprint; scores stay local, and each mode has its own score board where relevant.

Original name, art, and code. No Riot assets, no Cloud9 logo copy, no network, no account, no sign in. Everything runs offline in the browser and every score stays on the machine it was played on.

## v2.0 research-driven updates

- **Timed VS Race:** Race the deterministic Booth Line or one of four synthetic bot profiles; both scores update live, with first-to-12,600 (5,000 in Blitz) ending the race early, otherwise the higher score wins at time-up. Bots are generated locally from Flickline tuning parameters, not real player or professional data.
- **Easy 60s:** A forgiving three-stage ramp (72 px / 1,600 ms / 900 ms, then 64 px / 1,400 ms / 800 ms, then 52 px / 1,100 ms / 650 ms). Chains and decoys are delayed, the first three targets do not expire, and Easy scores are stored separately from Classic and Blitz.
- **Clearer Accessibility & Reticle Controls:** The setting is now named **Color-blind safe**, includes an always-visible target preview and plain-language explanation, and its palette is paired with shape/pattern cues. Five shape-named static reticles and six colors can be changed only before play; no paid or unlockable skins.
- **Quick Race Result:** A brief, reduced-motion-aware result reveal runs inside the existing result screen and never blocks rematch or the booth reset.
- **Validation:** Expanded the offline Node suite from 59 to **62 passing checks**, including Easy tuning, deterministic synthetic bot profiles, and reticle options.

## Booth usability hardening and data status

- **Active-round safety:** Pointer activity is captured before target handlers can stop propagation; real hits refresh the idle timer, while pointer jitter under 6 px does not. Target placement checks all active circles, chains, and decoys before spawning, and score popups sit above the cursor.
- **Single-screen play:** The game uses a fixed-height 100dvh shell with one in-arena HUD, a frosted start card, collapsed accessibility/reticle settings, and a modal for local board/history. The spectator TV uses a fixed-height 16:9 layout with separate synthetic pace and real local #1 labels.
- **Fair local records:** Classic, Easy, and Blitz leaderboards are isolated (legacy mixed records are migrated); history labels each mode and excludes abandoned/empty zero-point runs from its averages. Skipped initials receive local `G##` guest handles.
- **Offline QR fallback:** A locally served booth QR encodes a compact plain-text score summary, never a `127.0.0.1` link. A deployed HTTP(S) page can still encode a share-card URL.
- **GRID data is not present yet:** `data/pro.json` has zero series, games, rounds, and kills; its cadence is a simulation placeholder, not a Cloud9/GRID measurement. The extraction script refuses to overwrite it without series IDs and kill-event cadence. Do not describe the current pulse as GRID-derived or as pro reaction time.
- **Current automated verification:** `npm test` passes **109 checks**. Browser visual checks, real-human playtests, performance measurements, and a phone QR scan have not yet been completed for this pass.

## What's included in v1.0

- **Guaranteed First-10-Second Twist:** The first **Laser-Linked Flick Chain (`1 → 2 → 3`)** spawns within 2 seconds while the **Live Booth Ghost** (`LINE` or reigning champion) races you head-to-head with live pace delta and per-hit `ms` reaction popups.
- **Color-Blind-Safe Decoy Targets (`✕` Hazard, −150 pts):** Distinct rotated diamond shape with diagonal hazard stripes and `✕` glyph; clicking a decoy deducts `150` points and breaks combo even through a shield, while letting it expire costs nothing.
- **Offline Scannable Take-Home QR Achievement Card (`src/qr.js`):** Zero-dependency ISO/IEC 18004 QR generator rendered directly on the End Screen and embedded in the 1080×1920 (9:16) Story Share Card, encoding score, accuracy, avg & best `ms`, rank, percentile, and tier - scanning opens a shareable card modal with a one-click **"Beat This Score"** rematch.
- **Hidden Booth Operator Panel (`Ctrl + Shift + O` or 5 taps on `Flickline`):** Live offline status proof (`OFFLINE READY`), session telemetry, one-click Leaderboard CSV & Rounds CSV exports, configurable walk-away reset timer (`12s` / `15s` / `10s` / `Off`), Instant Reset (`R`), Staff Mute, Kiosk Lock, Keep Screen Awake, Ghost reset, and 2-step leaderboard clear.
- **Visible Walk-Away Reset Countdown & Color-Blind Safe Toggle:** Live ticking countdown bar on the end screen before returning to the 30-second Attract Loop, plus mid-round walk-away abandon (10s idle warning → 15s abandon) and an Okabe-Ito high-contrast palette toggle.
- **Interactive 3D Holographic Esports Stage (`src/stage3d.js`):** Real-time perspective-projected 3D floor/ceiling grid, rotating holographic icosahedron + counter-rotating octahedron prism, dual orbital rings, and 3D particle field - zero external dependencies, reacting to mouse parallax, hits, misses, Phase transitions, and Overdrive.
- **Adaptive Web Audio Esports Soundtrack + Layered SFX (`src/sound.js`):** Procedural Web Audio synth beat that escalates in BPM and layers (sub-bass, Phase 2 arpeggio, Phase 3 percussion, Overdrive lead) paired with harmonic multi-voice SFX.
- **One-Click 9:16 Vertical Share Card (PNG) & Highlight Video (`.webm`) (`src/card.js`):** Export a Story-safe 1080×1920 PNG Share Card (with native Web Share API support) or a 9:16 `.webm` animated highlight clip directly from the end screen (plus live `#shotMap` replay).
- **Honest Pro Comparison Benchmarks & Pro Tempo Cadence (`data/pro.json`, `src/pro-data.js`):** Compares the player's median flick time against the published Human Benchmark **400 ms aim trainer median** (kept strictly separate from the **273 ms simple reaction median**, 81M+ clicks) across 4 original bands (`PRO TEMPO`, `ABOVE THE CROWD`, `AROUND THE AIM MEDIAN`, `WARM-UP PACE`), plus an offline GRID-ready kill-cadence pulse (`scripts/extract-grid-pro.mjs`).
- **Custom Crosshair & Hitmarkers:** Generic geometric reticle that tracks your aim in the arena and flashes color-coded `×` hitmarkers on hits, golds, chains, and misses.
- **Laser-Linked Flick Chains (`1 → 2 → 3`):** Signature numbered 3-node constellations connected by a live neon laser guide on `#fxCanvas`; clearing all three nodes in sequence triggers a **CHAIN CLEAR (+350)** burst and ascending harmonic synth chord.
- **Live Ghost Duel (`vs LINE` or Reigning Booth Champion):** Race a real-time translucent ghost reticle with violet flick trails and a live **Pace Delta (`+340 AHEAD` / `-180 BEHIND`)** pill. Beat the ghost to dethrone it - your recorded flick timeline becomes the new Booth Ghost for the next player in line (with a built-in deterministic **Today's Booth Line** ready from round one).
- **Flickline Overdrive (`1.25×` Skill-Gated Fever State):** Hit a **15-streak** to ignite Overdrive - electric arena border aura, HUD surge badge, and a `1.25×` multiplier on fast reactions (`<= 250 ms`), gold stars, and Flick Chain clears (calibrated by the 30-round soak test to preserve crisp tier separation across `SPARK` → `SNAP` → `SHARP` → `VELOCITY` → `HYPERLINE` → `APEX FLICK`).
- **Live Flickline Vector Trails & Hit FX:** Every consecutive hit draws a glowing fading flick beam connecting your previous target to your next, paired with shockwave rings and spark bursts (respecting `prefers-reduced-motion`).
- **Classic 60s & Blitz 30s Modes:** Switch between standard 60-second 3-phase rounds and 30-second high-tempo Blitz sprints (`Phase 2 -> Phase 3`) when the booth line gets long. v2.0 adds Easy 60s.
- **Broadcast Second-Screen Podium (`board.html`):** Upgraded with Top-3 podium cards, reigning Booth Ghost banner, a 4-card live booth telemetry strip (Rounds Played, High Score, Fastest Avg Reaction, Longest Flick), and instant cross-tab sync via browser `storage` events.
- **Arcade Polish & Bug Fixes:** Target shrink animations match Phase 2 (`850 ms`) and Phase 3 (`700 ms`) lifetimes accurately, combo hits climb in pitch, earning a 10-streak shield triggers a visual/audio cue, and players can enter 3-letter initials by tap, click, or keyboard without the auto-reset cutting them off.

## JetBrains Tools Used

- **JetBrains WebStorm:** Primary IDE for editing, code navigation, module inspection, and project management (`.idea/` committed).
- **AI Coding Agent Junie:** Used inside WebStorm to audit the codebase, catch gameplay edge cases, design and implement pure logic features, test new behaviors, and document trade-offs. v2.0 research-led work added Easy pacing, synthetic opponent simulations, explicit color-vision guidance, and pre-round reticle controls. Full case study in [AI_WORKFLOW.md](AI_WORKFLOW.md).

## Booth Need → How Flickline Answers It

| Event Booth Need | How Flickline Answers It |
| --- | --- |
| **Draw a crowd when unattended** | Live **Attract Mode** plays autonomous flicks on the start screen over the 3D holographic stage; stops on any tap/click/Space. |
| **Stand out in the first 10 seconds** | Guaranteed `1 → 2 → 3` **Laser-Linked Flick Chain** by spawn #2 + **Live Ghost Duel** + per-hit `ms` popups from second one. |
| **Keep the queue moving** | **Easy / Classic 60s** or **Blitz 30s** modes + visible ticking **Walk-Away Reset Countdown** back to Attract Mode. |
| **Spectator hype on overhead TV** | Dedicated `board.html` **Second-Screen Podium** with instant cross-tab `storage` sync + reigning Booth Ghost banner. |
| **Take-home viral shareability** | Offline-generated **Scannable QR Achievement Card** (score, accuracy, avg/best ms, rank, percentile, tier) + **PNG Scout Card** + **`.webm` Highlight Video**. |
| **Zero-Wi-Fi convention floor** | Zero external CDNs, fonts, images, or APIs; 100% offline-ready (`OFFLINE READY` indicator in Operator Panel). |
| **Booth staff management** | Hidden **Operator Panel** (`Ctrl+Shift+O` or 5 taps on title) with Leaderboard/Rounds **CSV export**, reset timer control, and 2-step board wipe. |
| **Inclusive & silent-floor play** | Shape-coded targets (dot / ★ / `1-2-3` / striped diamond `✕`), **Color-blind safe** palette with a live preview, `prefers-reduced-motion`, mute toggle, and on-screen initials pad. |

## What We Deliberately Did Not Do

- **No backend, accounts, or sign-in walls:** Convention Wi-Fi drops constantly; requiring login kills booth throughput. Everything runs 100% locally with zero network calls.
- **No Riot IP, agent names, or copied HUDs:** Built from scratch with original geometry, procedural Web Audio, and original esports terminology to stay 100% compliant with Riot Games developer policies.
- **No external 3D/QR/audio libraries:** Writing the 3D projection engine (`src/stage3d.js`), ISO QR encoder (`src/qr.js`), and Web Audio synthesizer (`src/sound.js`) in pure ES modules keeps load time instant and bundle size tiny with zero `npm install`.
- **No "Clutch Mode" clone:** Differentiated around literal **Laser-Linked Flick Chains**, **Live Booth Ghost Dethroning**, and **Decoy trigger discipline** rather than cloning existing aim trainers.

## How to play

Choose Easy, Classic, or Blitz and an opponent, then press Start, press Space, or tap anywhere in the arena. Targets appear at random spots and shrink, then fade. Tap or click each one before it fades.

VS races use the selected mode's clock: first to 12,600 points in Easy/Classic or 5,000 in Blitz wins immediately; otherwise the higher score wins when time expires. Easy uses its own score board (`flickline-easy-board-v1`); bots are deterministic synthetic simulations whose reaction, accuracy, and flick-travel parameters are Flickline design choices, not measured player averages.

A normal target pays 100 points. A gold target pays 250. Gold targets show a star, normal targets show a centre dot, so the kind is never colour only. A miss costs 25 points and breaks your combo. Your score never goes below zero.

Every 10 hit streak earns a shield, at most one held at a time. A shield absorbs one miss and leaves your combo and score alone.

Targets get smaller and faster as the round goes on. Phase 1 runs 0 to 20 seconds, phase 2 runs 20 to 40 seconds, phase 3 runs 40 to 60 seconds. A banner announces each new phase.

When the round ends you get your score, rank, hits, accuracy, average reaction time, average and longest flick distance, best combo, and shields used. Pick three initials on the letter grid to put your name on the board. The board returns to attract mode after 12 seconds by default, and the next player starts from a clean screen. While nobody plays, a demo plays itself on the start screen so the booth draws a crowd.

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

Easy uses its own score bands: S 9,000+, A 6,600-8,999, B 4,500-6,599, C 2,700-4,499, D below 2,700. The Easy board is isolated from Classic and Blitz; these bands are initial design values and need human playtest calibration.

## Target sizes and speed

Easy: 0-15 seconds, 72 px / 1600 ms / 900 ms; 15-35 seconds, 64 px / 1400 ms / 800 ms; 35-60 seconds, 52 px / 1100 ms / 650 ms. Chains begin after 15 seconds and decoys are delayed; its top 10 is stored separately.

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

That runs 109 checks with no browser and no network (including a repository-wide IP & policy compliance sweep). All 109 must pass.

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

When nobody is playing, the game plays itself on the start screen. A ghost cursor glides to demo targets and hits about 85 percent of them. The demo keeps its own score and never writes to the leaderboard or the round log. It stops the moment a real player starts, by tapping Start, pressing Space, or tapping anywhere in the arena, and it resumes after the 12-second auto reset by default.

## Accessibility

Targets are never colour only: normal targets have a centre dot and gold targets have a star. Reduced motion is respected: with prefers-reduced-motion on, the shrink, rise, and pulse animations stop and the ghost cursor moves without a glide. The game starts from the keyboard with Space, and the start and play again buttons are real buttons.

## Files

- index.html: the game page
- board.html: the second screen broadcast podium leaderboard
- game.js: the page logic, rounds, Flickline FX canvas, shot map, attract mode, board, and round log
- src/logic.js: pure scoring, modes, ranks, ramp, shields, playstyle profiler, session analytics, initials, CSV, and touch sizing, with no browser calls
- src/sound.js: layered WebAudio SFX with combo pitch scaling + adaptive esports synth soundtrack
- src/stage3d.js: real-time interactive 3D holographic esports stage (icosahedron/octahedron prism, perspective grid, 3D particles)
- src/card.js: 1080×1920 vertical Story PNG Share Card generator (with embedded QR) + `.webm` animated highlight video exporter
- src/qr.js: zero-dependency ISO/IEC 18004 offline QR code generator (Versions 1-6)
- style.css: all styling, including color-blind-safe mode, decoy hazards, modals, and touch rules
- server.mjs: zero-dependency Node static file server (`npm start`)
- test/game.test.mjs: the 70 node logic, bot simulation, 3D math, QR matrix, and audio tests
- playtest/mobile-v0.7.mjs: the headless mobile touch playtest
- playtest/smoke-v0.8.mjs: the headless desktop and touch smoke playtest, including the faded target combo check
- playtest/soak-v0.6.mjs: the 30 round browser soak test
- playtest/headless.mjs: the v0.5 headless mouse playtest
- METHODOLOGY.md: how the game was built and tested, with every number traced to its source
- AI_WORKFLOW.md: Bonus Prize case study detailing the JetBrains WebStorm + Junie workflow

## Legal, IP Compliance & Asset Origins

Every visual, audio, font, and data element in Flickline is original and self-contained so the repository's open-source license is 100% truthful:

| Asset Category | Origin |
| --- | --- |
| **Targets, Decoys, Chains, Crosshair & HUD** | 100% original code-drawn CSS and HTML5 Canvas geometry (`style.css`, `game.js`). Zero Riot or third-party image files. |
| **3D Holographic Stage** | 100% original procedural 3D perspective engine (`src/stage3d.js`) rendering mathematical icosahedron/octahedron wireframes and particles. |
| **Sound Effects & Adaptive Soundtrack** | 100% procedural Web Audio API oscillators and filtered noise (`src/sound.js`). Zero `.mp3`/`.wav` samples or third-party music tracks. |
| **Fonts** | System UI sans-serif stack (`"Segoe UI", system-ui, -apple-system, sans-serif`). Zero commercial or lookalike fonts. |
| **Share Card & QR Code** | 100% code-rendered offscreen HTML5 Canvas (`src/card.js`) and pure-JS ISO/IEC 18004 QR encoder (`src/qr.js`). Zero third-party logos. |
| **Benchmarks (`data/pro.json`)** | Published Human Benchmark/lab aggregates; current cadence values are explicitly marked simulation placeholders because no GRID sample has been supplied. `scripts/extract-grid-pro.mjs` accepts authorized event JSONL and strips names from the output. |

### Disclaimers

Flickline is an independent hackathon entry for the Cloud9 x JetBrains Hackathon 2026. It is not an official Cloud9 product and is not endorsed by Cloud9.

Flickline isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
