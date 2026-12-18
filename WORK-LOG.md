# Handover to ChatGPT: everything Claude did on ASTRA after you ran out

Hi ChatGPT. You ran out of usage partway through ASTRA, in the middle of the rear-light fix in `src/tail.js`. The user brought me (Claude) in to carry on. This note tells you everything I did, in order, so you can pick the project back up without re-reading every file. I've included the real numbers, the bugs I made and fixed, and what I never checked.

Paths are relative to the project folder; source files are in `src/`. Dated 17 December 2026.

## Read this first

**Rules the user gave me:**
- **Keep the original neon UI** (skewed glass/red buttons, Barlow italic, round speedometer) and polish it. I tried a green road-sign redesign and the user rejected it outright.
- **Effects must look physical.** When my sparks and damage were showy, the user said they "look so AI". Copy how a real crash behaves, not what looks flashy.
- **Don't rebuild the released `index.html` and `ASTRA.exe` without the user's go-ahead.** This was your rule too ("keep the working Windows release intact"). I kept it until the user said "rebuild both".

**How I worked:**
- I preview in `.test/preview.html` (the `.test/` folder is ignored).
- Build to any file with `node build.mjs <file>`. Plain `npm run build` writes the released `index.html`.
- Unit tests: `npm test`. Browser tests: `npm run test:browser`, which now builds and opens `.test/preview.html` and never touches `index.html`.
- Exe: `npm run build:app` rebuilds `index.html` and packages `ASTRA.exe`.
- Two things fooled me when testing in a browser:
  - The game pauses when its window loses focus.
  - A background or hidden tab throttles animation frames to about one per second.
  - Leftover test tabs once dropped the game to 4 fps. Close them before measuring.

## 1. First look

- I read the project, your `plan.md` and most of the core code.
- I built it and ran the tests: **7 passed**. It played at about **200 fps** with no console errors.
- I told the user that most of what you built wasn't reachable in the game:
  - the three cars and the customisation options had no menu;
  - `race.js` ignored the car specs (fixed `MAX_SPEED=99` and one gear table);
  - time of day and rain were forced to sunset and dry;
  - depth of field and photo filters only ran on the menu backdrop;
  - the released files were stale (17:22, while the source was from 18:08).
- I also flagged that the cars reach top speed too fast (141 km/h at 4 s, 330 km/h at 7 s with nitro), that crashes ended abruptly, and that there was no controller support, music or recorded engine audio.
- The user then pasted your last messages. I confirmed your `tail.js` edit had saved in full. I also checked your plan against the code: per-car handling was not started, nor were menus, modes, progression, audio, cameras or optimisation. I told the user your RX 9060 XT figures came from your own runs, not mine.

## 2. Your next plan item: per-car physics, garage, time of day, weather

**Per-car physics (`race.js`)**
- I added `tuning(spec)` and `race.setCar(id)`. Everything is relative to the Vesper R, so **car 0 drives exactly as before** and old best scores stay fair.
- Each car's top speed is its `boostMax`: Vesper 356 km/h, Caldera 337, Zenith 382.
- No-boost cruise limit: `79 × max / Vesper max`.
- Launch: `13.4 × launch ratio`. Boost: `22.5 × √(hp ratio)`.
- Drag scales with `aero` and braking with `brakes`.
- Gears come from each car's own table, giving **7, 6 and 8 gears**.
- Steering reach is multiplied by `handling`, and body roll by `1/stability`.
- New test: power, top speed and turn-in all rank Zenith > Vesper > Caldera, and the gear counts are `[7,6,8]`. **8 tests passed.**

**Engine sound (`audio.js`)**
- Pitch: `(16 + rpm×118 + wobble) × redline/8740 × (cylinders/10)^0.35`. The Caldera's V8 is deeper and the Zenith revs higher.

**Garage (`page.html`, `styles.css`, `game.js`)**
- A Garage button on the menu opens a panel with:
  - car arrows (← and → keys work too), and series, class, engine, hp and drive;
  - stat bars for top speed, 0–100 km/h and handling;
  - 16 paint swatches;
  - ‹ › rows for finish, rims, rim colour, calipers, roof and spoiler;
  - a plate box (A–Z, 0–9, space and dash, 8 characters max);
  - Back, Race and "Restore factory spec" buttons.
- The 0–100 time is measured at startup by running each car's real physics: Zenith 2.3 s, Caldera 3.0 s.
- The camera orbits at 0.11 rad/s and can be dragged.
- The chosen car and all builds are saved (`car` and `builds` keys).
- **I left liveries and underglow out** because nothing drew them on the car.
- Fixes along the way:
  - the camera was too close, so I framed the car to the free side;
  - the panel needed a scrollbar, so I made it fit;
  - the camera swung past the barrier and a palm blocked the view, so I kept it inside the barriers and widened the lens instead.

**Settings**
- Time of day: Golden hour, High noon, Blue hour or Midnight.
- Weather: Clear or Rain.
- Both are saved and apply instantly.

## 3. Visual upgrades, UI and volume

**Volume**
- Slider 0–100 in steps of 5, default 80%, saved.
- Gain is `0.49 × volume^1.6`.
- Dragging it up from zero unmutes, and releasing it plays a click.

**Car effects**
- **Brake lights** get up to 2.7× brighter (red lamps) and 2.1× (LED strips).
- **Nitro flames** come out of each car's **real exhaust pipes**:
  - a blue-white core at ×3.2 inside an orange sheath at ×2.4, fed into the bloom;
  - length grows with speed and flickers between 75% and 125%;
  - I later made them slimmer and longer.
- **Backfire** on upshifts at full throttle. The `shift` event now passes an `up` flag.
- **Road headlight pools** were a fixed 0.5. They are now `0.22 + 0.95×night + 0.35×tunnel + 0.2×rain`.

**Crash, first version**
- Slow motion starts at 24% speed and eases back. The results come at 1.75 s instead of 0.965 s.
- The car you hit takes the average speed + 2.4 m/s, and the player gets the average − 2.4 m/s.
- The camera swings to the far side of the impact.
- Nearby traffic brakes at 34 m/s².
- The HUD is hidden during the crash.

**The rejected UI**
- I rebuilt the UI as green road signs and installed the Overpass font for it. The user stopped me ("i prefer the old style just make it less basic").

**What replaced it**
- I restored everything from your backup in `.test/v1` and uninstalled Overpass.
- Then I polished the original look:
  - **Menu:** the logo sweeps in, the tag lines grow out, the buttons rise one after another, a hover sheen and 2 px lift, and Start Race pulses red.
  - **"Your car" card** on the menu: paint swatch, name, hp and top speed.
  - **HUD:**
    - the rev arc fades from white to red, with a redline zone marked;
    - the dial has a dark backing;
    - the gear box pops on each shift;
    - nitro adds a cyan glow on the dial, the nitro bar and the screen edges;
    - the score bumps when you earn points;
    - near misses flash red at the edges, and the combo shows its multiplier (×3).
  - **Panels:** dark glass with a red accent and skewed toggle switches.
- Bug I hit: the entrance animation blocked the hover lift. I fixed it by applying the animation only before it starts (`backwards`).

## 4. Steering felt robotic

- **Before:** a lane change took 0.63 s, the car carried 0.85 m sideways after you let go, and a 0.1 s tap jerked it 0.6 m.
- **New model in `race.js`:**
  - the steering input eases in and out;
  - the heading is a damped spring, so the nose turns first;
  - the tyres then pull the car sideways;
  - roll is a bouncy spring (stiffness 90, damping 8.5) fed by steering and sideways acceleration.
- I tuned it in four rounds:

  | Round | Steering rates (release / reverse / press) | Heading spring | Tyre pull | Result |
  |---|---|---|---|---|
  | 1 | 7.5 / 10 / 5.2 | 10.5 | 9 | 3 m drift after letting go (too floaty) |
  | 2 | 13 / 14 / 6.5 | 14 | 13 | 2.1 m drift |
  | 3 | 20 / 16 / 7.5 | 17 | 18 | closer |
  | Final | 26 / 18 / 8.5 | 22 | 24 | **0.70 s lane change, 1.2 m drift, 0.45 m tap** |

- **Camera (`game.js`):** sideways follow rate 9.2 → 6.5. The car's visual angle follows its heading. At low speed the turn is damped by `(v+2)/(v+10)`, so it doesn't pivot like a tank.
- Bug: my probe left out the left/right keys and got NaN. The garage's 0–100 timer does the same, so missing keys now count as released.

## 5. Every car is solid during the crash

- **Problem:** after the first hit, the crash was only an animation, so you could pass through other cars.
- **Fix:** I added `wreck()` and `footprint()` to `race.js`.
  - **At impact:**
    - the player bounces away at 3.2 m/s and spins at 2.8 rad/s;
    - the car that was hit gets a momentum share, a 0.21 turn and a 1.2 m/s shove. This moved from `game.js` into the sim.
  - **Every crash frame:**
    - the player slides and spins down;
    - traffic brakes;
    - traffic is kept within ±8.6 m;
    - every overlapping pair of cars is pushed apart.
    - **Nose to tail:** the cars share speed, and the front one ends up faster.
    - **Side contact:** both cars slide apart, and a side hit adds to the player's spin.
  - The collision box grows as the car rotates, and the barriers stop the wreck.
  - Any contact faster than 1.5 m/s sends a `bump` event, at most once per 0.4 s per car. A bump shakes the camera (up to 0.08) and plays a crunch panned to that side (volume = hit ÷ 14).
- Bug I made: the closing-speed sign was wrong. I fixed it `<0` → `>0`.
- Test: no overlap over 5 cm, and a second bump must register. With collisions turned off, the same scene overlaps by 1.67 m, so the test really catches the bug. **9 tests passed.**

## 6. Full-screen results screen

The user said the results box looked basic. The new screen has:
- letterbox bars;
- a camera that orbits the wreck, cranes up 2.1 m and pulls back 1.4 m over 1.6 s;
- any car blocking the view of the player's car is hidden (I sample along the camera-to-car line);
- the world keeps running behind the panel. Before, the results screen was capped at 10 fps;
- a layered "WRECKED" title, and a kicker line with the place and the car name;
- the score counts up, then a rank stamps down: **S ≥ 15000, A ≥ 7000, B ≥ 3000, C ≥ 1000, D below that**;
- a best-score bar with a marker for the old best;
- a breakdown: distance = score − bonus, overtakes = 100 × clean passes, near misses = the rest;
- tiles for top speed (new `peak`), survived time (new `survived`) and best combo;
- buttons: Race again (Enter), a new Garage button (G) and Main menu (Esc).

Two fixes: the panel overflowed at 16:9, so the unit is now `min(1.45vw, 1.95vh)`, and the button labels are `nowrap`.

## 7. Car damage and sparks

**Sim**
- Crashes and bumps now report a contact point, a direction and a force. A barrier hit lands on the car's side, 45% of the way back from the nose.
- Wall scraping is tracked.

**`car.js`**
- `damage(point, dir, amount)` deforms the real body mesh.
- The original vertices are stored, and `repair()` restores them on a new race or on returning to the menu.
- Smashed lamps flicker: front hits affect the headlights, rear hits the tail lights.

**New `sparks.js`**
- Pools of 700 sparks, 160 shards and one flash light.
- Barrier grinding throws sparks and scuffs that flank.

**"More severe"**
- Damage amount = `clamp(force / 18, 0.25, 2)`.
- Deeper buckles, and the bonnet or deck lid folds up on end hits.
- Smoke comes from hurt areas: 220 puffs.
- The rear wing tears off when a rear hit's amount is over 0.7, and tumbles for 5 s.
- Bigger bursts, and screen shake up to 0.16.
- I thinned and darkened the smoke after it washed the car out.

**"It looks so AI": the rebuild**
- **Damage:**
  - the noisy spiky dents are gone;
  - each hit is one smooth bowl, radius `0.7 + 0.45×amount` and depth `0.08 + 0.2×amount`, with a crease about 40 cm in;
  - the bonnet or deck lid rises on end hits;
  - normals are re-lit by rotating each original normal by its triangle's tilt;
  - bug: the crease sign was wrong and put it in front of the car. Fixed.
- **Sparks:**
  - they squirt sideways and down, never in a fountain;
  - count `18 + 40×strength`;
  - they live 0.12–0.47 s, and speed follows `random²`, so most are slow;
  - streak length matches a 1/90 s shutter, with per-frame twinkle;
  - debris is mostly black plastic and glass;
  - the flash is weaker.
- A GLSL `-x**2` syntax error broke the build; brackets fixed it.

**The black box**
- After crashes, a smoke puff drew as a solid square. The shader used `smoothstep(.5, 0, d)` with reversed edges, which is undefined in GLSL, and the user's GPU returned garbage.
- Fix: `1 - smoothstep(0, .5, d)`, discard pixels outside the circle, cap the puff size at 220 px, and use a darker tint.
- I tested a 288 km/h barrier crash: no box. None of the other shaders have the reversed `smoothstep`.

## 8. Two audits, and every finding fixed

**Fixed after the first audit**
1. **The wreck snapped about 1 m off the barrier.** The wall limit subtracted half the car's width twice: the car hit at x 9.99, then jumped to 8.83. Now `wall = 9.93 + width/2 − footprint`, and the barrier test checks the car stays within 5 cm.
2. **`test/browser.mjs` read the score before the count-up finished.** It now waits 1.1 s.
3. **Old saved builds could crash startup** if an option list shrank. New `restoreBuilds()` in `catalogue.js` keeps only valid values (indexes in range, `#rrggbb` paint, plate cut to 8 characters). Tested. **10 tests.**

**Found in the second audit, then fixed**
- **Esc and Enter stopped working after touching the volume slider.** The key guard now skips only text inputs, and the plate box got `type="text"`.
- **The results always said "Sunset Bay".** It now uses `district(race.distance).name` (your unused function in `route.js`).
- **The browser tests overwrote the release.**
  - `build.mjs` takes an output path and creates the folder.
  - `test:browser` builds `.test/preview.html`.
  - `browser.mjs`, `drive.mjs` and `inspect.mjs` open that file.
- **Dead code removed:**
  - `liveries` and `underglow`;
  - the `stripes` and `glow` factory fields;
  - the `randomSeed` import in `game.js`;
  - the stripe material and its colour line (it wasn't on any mesh).
- **Crash hitch:**
  - re-light only the triangles the current hit moved;
  - a cheap squared-distance reject before the full distance check;
  - bounding spheres computed when the car is built.
  - Timed in headless Chrome:

    | | Before | After |
    |---|---|---|
    | Big hit | 15–55 ms | 8–30 ms |
    | Repeated scrape hit | 16–30 ms | 4–6 ms |

  - Same lighting result as before.
- **README** now covers the garage and its three cars, the G key, all settings, what's saved, and the build commands.

**Running the browser tests for the first time**
- `test/drive.mjs` had been broken since my results redesign:
  - it expected "Race over" instead of "Wrecked";
  - it gave up about 1.7 s too early;
  - its fake frame clock kept only one callback, so the score count-up replaced the game loop.
- Fixed all three. The fake clock now runs every queued callback.
- **10 unit tests, both browser scripts and 2 Rust tests all pass.**

## 9. Release

- The user said "rebuild both".
- `index.html`: 666,750 → 787,422 bytes.
- `ASTRA.exe` compiled, but the copy failed because the old exe was running. I waited for the user to close it, then copied it in (1,329,664 → 1,450,496 bytes, built 20:25). It launched and was still running after 5 s.
- A copy is on the user's desktop.

## Current state

**Files I changed:**
- source: `race.js`, `game.js`, `car.js`, `audio.js`, `catalogue.js`, `finishes.js`, `page.html` and `styles.css`, plus the new file `sparks.js`;
- tests: `test/race.test.js` (7 → 10 tests), `browser.mjs`, `drive.mjs` and `inspect.mjs`;
- build and docs: `build.mjs`, `package.json` and `README.md`;
- the released `index.html` and `ASTRA.exe`.

**Helper files:** `.test/lane.mjs` (steering probe) and `.test/preview.html`.

**Never checked:**
- whether the black box is gone on the user's own GPU;
- a controller (the game is keyboard-only);
- 4K and other graphics cards;
- the wing tear-off on screen;
- being pushed backwards into a car;
- a full race inside the new exe.

**Still to do from your plan and my review:**
- the speed curve (full speed comes in about 7 s);
- near-miss punch;
- controller support;
- recorded engine audio and music;
- game modes and progression;
- more traffic models;
- liveries and underglow, which need 3D parts first.
