# AI-Powered Workflow Story: Building Flickline v2.0 with JetBrains WebStorm & Junie

**Hackathon:** Cloud9 x JetBrains: Sky's The Limit Hackathon 2026  
**Primary Category:** Category 3 - Event Mini Game  
**Bonus Prize:** Best AI-Powered Workflow Story  
**JetBrains Tools Used:** JetBrains WebStorm (`.idea/` committed as evidence) + AI Coding Agent Junie

---

## The Challenge

Flickline started as a clean, zero-dependency 60-second booth aim trainer (`v0.8.0`) with solid pure-function scoring and 33 unit tests, but it faced two major hurdles before it was ready to compete at a Cloud9 esports booth:

1. **Booth Visual Impact & Game Feel:** The arena was a flat dark rectangle with plain circles and no visual representation of the player's flick lines, hit bursts, or post-round aim breakdown.
2. **Subtle Gameplay & UX Bugs Under Crowd Conditions:** Real booth queues expose edge cases that simple happy-path checks miss - including target shrink animations not matching faster late-round lifetimes, and an 8-second auto-reset timer wiping the screen while a player was mid-way through entering their 3-letter arcade initials.

---

## How JetBrains WebStorm + Junie Accelerated the Build

Working directly inside **JetBrains WebStorm** with **AI Coding Agent Junie**, we ran a structured audit-design-implement-verify loop that shipped `v1.0.0` in a single focused session without breaking a single existing invariant.

### 1. Full-Codebase Audit & Real Bug Discovery
Junie inspected `index.html`, `board.html`, `game.js`, `style.css`, `src/logic.js`, `src/sound.js`, `test/game.test.mjs`, and `playtest/smoke-v0.8.mjs` in parallel to map every DOM selector, `localStorage` key, and playtest expectation before writing a line of code. That audit immediately uncovered two real bugs:

- **Phase 2/3 Shrink-Duration Mismatch:** `style.css` hardcoded `animation: shrink 1.1s linear forwards`, even though Phase 2 targets expire in `850 ms` and Phase 3 targets expire in `700 ms`. Players in late phases saw targets vanish abruptly while still large instead of shrinking smoothly to zero. Fixed in `game.js` by binding `el.style.animationDuration = ramp.lifetimeMs + 'ms'`.
- **Auto-Reset Race During Initials Entry:** `endRound()` started a fixed 8-second `setTimeout` that reset the screen even if a player had already tapped 1 or 2 letters of their arcade tag. Fixed by routing all reset scheduling through `scheduleAutoReset(delayMs)`, extending the timer on every letter click or keystroke, and adding full keyboard `A-Z` / `Backspace` / `Enter` support.

### 2. Architecture-First Feature Expansion (Pure Logic + Canvas FX)
Instead of mixing new features into DOM spaghetti, we preserved Flickline's core architectural rule: **every scoring, ranking, mode, and analytics calculation lives as a pure function in `src/logic.js`**.

With Junie in WebStorm, we designed and implemented:
- **Laser-Linked Flick Chains (`1 → 2 → 3`):** Pure `createChainPoints()` + `applyChainClear()` generate non-overlapping numbered constellations connected by a live dashed laser guide on `#fxCanvas`, rewarding sequential clears with `+350` bonus points and an ascending harmonic chord.
- **Live Ghost Duel (`buildProGhost`, `ghostStateAt`, `paceDelta`):** Players race a live translucent ghost reticle with violet flick trails and a real-time pace delta pill (`+340 AHEAD` / `-180 BEHIND`). Beating the reigning ghost crowns the player's own recorded flick timeline as the new Booth Ghost for the next visitor in line.
- **Cloud9 Overdrive (`1.25×` Fever State) - Caught & Balanced by the Soak Test:** When we first added `1.25×` Overdrive at combo 15+, our 30-round automated soak test immediately failed (`soak covers more than one rank, saw S`) because slow casual bots were inflating into Rank S. Guided by that test failure, we refined Overdrive in `src/logic.js` to reward fast reactions (`<= 250 ms`), gold stars, and Flick Chain clears - preserving crisp S/A/B/C/D rank separation while rewarding high-skill streaks.
- **Zero-Dependency 1080×600 PNG Scouting Card (`src/card.js`) & Animated Shot Map Replay:** Renders a broadcast-ready esports player badge (rank emblem, telemetry, playstyle archetype, coaching tip, ghost duel verdict, and full-res shot map) directly on an offscreen canvas for one-click PNG download, alongside step-by-step shot map replay on `#shotMap`.
- **Live Flickline Vector Canvas (`#fxCanvas`):** Renders fading sky-blue/gold/violet flick beams, expanding shockwave rings, and spark particles at 60 fps while respecting `prefers-reduced-motion`.
- **Blitz 30s Mode & Broadcast Second Screen (`board.html`):** Adds a 30-second high-tempo sprint mode (`Phase 2 -> Phase 3`) and upgrades `board.html` into a Top-3 podium display with reigning Ghost Champion banner, 4-card booth telemetry bar, and instant cross-tab `storage` sync.
- **Escalating Arcade Audio (`src/sound.js`):** Combo pitch scaling plus dedicated Web Audio cues for `shieldEarn`, `tick`, `chainNode`, `chainClear`, `overdrive`, and `dethrone`.

### 3. Automated Verification & Zero Regressions
Every new pure function in the v1.0 feature pass was paired with deterministic Node assertions in `test/game.test.mjs`, growing that snapshot from **33 to 43 passing checks (0 failures)**. Later iterations expanded the current suite to 100 checks.

---

### 4. Research-led v2.0 improvements

For the next iteration, the project owner brought a research brief covering versus formats, bot difficulty, color-vision accessibility, reticle controls, and a slower beginner ramp. Junie mapped those recommendations onto the existing modules, preserved offline/local-only constraints, and implemented a timed score race, a separate Easy leaderboard, explicit synthetic bot profiles, a color-safe preview, start-screen-only reticle selection, and a short reduced-motion-aware result reveal.

The bot profiles use deterministic seeds and log-normal reaction sampling, then exercise Flickline's existing scoring rules. Their mean, spread, accuracy, miss, travel, chain, and decoy parameters are design inputs for future playtesting-not observations of real players, published bot specifications, or GRID data. The suite now has 62 passing Node checks, including three checks for the new Easy/bot/reticle logic. No new human playtest or browser usability study has been conducted yet, so the tuning remains provisional.

This iteration illustrates the most useful AI workflow here: turn external research into a small set of explicit, testable changes; separate measured claims from design assumptions; and leave a clear list of what still needs human validation rather than presenting a prototype as proven.

## Key Takeaway

Using **JetBrains WebStorm** with **Junie** turned what would normally be days of UI polish, canvas math, edge-case debugging, and test expansion into a disciplined, verifiable engineering sprint. Every change remained zero-dependency, offline-first, touch-accessible, and backed by automated tests.
