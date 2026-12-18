# ASTRA

[Official site](https://overhours.github.io/astra/) · [Play in a desktop browser](https://overhours.github.io/astra/play/) · [Download for Windows](https://github.com/overhours/astra/releases/latest/download/ASTRA.exe) · [Download HTML](https://github.com/overhours/astra/releases/latest/download/index.html)

On Windows, open **ASTRA.exe** to play in the Rust desktop app with WebView2. Press F11 or Alt+Enter to toggle fullscreen.

Open the [latest HTML download](https://github.com/overhours/astra/releases/latest/download/index.html) or **docs/play/index.html** in a desktop browser with WebGL 2 and hardware acceleration. The single file includes the game, Three.js, the Barlow fonts and third-party notices. You can copy it to another computer and play offline without installing anything.

Choose **Endless Highway**, **Drift Mode** or **Police Pursuit** on the main menu. Press **M** to switch modes. Each mode and difficulty combination keeps its own best score.

In Police Pursuit, cover 3 km and build an 80 m lead. Near misses slow the pursuing unit. If it stays within 7 m for three seconds, you’re busted. Police only appear in this mode.

In Drift Mode, accelerate past 72 km/h and steer with **A/D** or the arrows. Tap **Space** while turning to kick the rear out, release it and countersteer to recover. The angle meter turns your slides into points based on distance and angle. Drift within 2.4 m of moving traffic and clear the bumper for 300 points times your multiplier. Passing within 0.85 m adds another 250 times the multiplier. Chain passes up to ×10. Straight passes score nothing.

Choose **Easy**, **Normal** or **Hard** on the main menu with the mouse or left and right arrows. Each mode keeps a separate best score. Easy gives you lighter traffic, earlier signals, faster nitro recovery and six seconds to chain near misses. Normal keeps the original balance and your existing best. Hard increases traffic and lane changes, shortens warnings, slows nitro recovery and gives you 3.2 seconds to chain near misses. Retry keeps your selection.

Click **Start Race** or hold **W** to launch. The goal is to travel as far as possible on a five-lane expressway that loops from Sunset Bay through bridges, tunnels, downtown and the coast. Avoid the barriers and watch for amber turn signals before traffic changes lanes.

**Garage** on the main menu, or **G** on the results screen, lets you pick one of three cars: the Vesper R supercar, the Caldera GT grand tourer and the Zenith X hybrid hypercar. Each has its own power, top speed and grip. You can change the paint, finish, rims, rim and caliper colours, roof, rear wing and number plate. Drag the car to turn it. Select the plate field for a close-up of the rear. Use up to eight letters, numbers, spaces or hyphens. Press Enter to return to your previous view. Every car remembers its own build.

| Action | Keyboard |
| --- | --- |
| Accelerate | W or ↑ |
| Brake | S or ↓ |
| Steer | A and D or ← and → |
| Handbrake in Drift Mode | Space |
| Boost | Hold either Shift key |
| Switch between chase, far chase and hood views | C |
| Restart | R |
| Open the garage from the results screen | G |
| Open the upgrade shop | U |
| Pause or go back | Esc |
| Start, resume or retry | Enter |

## Scoring

In Endless Highway, each metre earns 0.74 points and an ordinary overtake adds 100 points. To earn a near miss, pass with less than 1.12 m of clearance at 105 km/h or more, travelling over 21.6 km/h faster than the other vehicle. Each near miss earns 350 points times your current multiplier.

Chain near misses in Endless Highway or drift passes in Drift Mode to reach ×10. The bar under your multiplier shows how long you have left to extend the chain. You get 6 seconds on Easy, 4.5 on Normal and 3.2 on Hard. Pause to check your district, distance, points and coins.

Nitro regenerates while you drive. Passes restore extra nitro, with a larger refill for near misses. If you hold **Shift** through an empty tank, boost resumes at 18%. Release and press **Shift** again to use a smaller charge. A collision ends your run. Press **R** during the impact to start another run immediately.

## Coins and upgrades

You earn one coin for every 100 m you drive. Coins are banked as you go, so you keep them when you crash. A 3 km run pays about 30 coins, enough for a first-level part.

Press **U** or click the coin counter on the main menu or in the garage to open the upgrade shop. Each car has five levels of Transmission (+12 km/h top speed), Engine (+4% power), Brakes (+5%), Tyres (+3% grip) and Nitro tank (+6%). Prices rise with each level. Parts stay on the car you bought them for and work across modes.

Use **← / →** to preview a car and **↑ / ↓** to compare parts. Gold prices are within your budget. The figures below the parts show what changes with the next level. Sprint times, stopping distances and full-tank boost times use the same driving simulation as the race, on an empty road.

## 1v1 Race

Choose **1v1 Race** on the main menu to race a bot or a friend online. For a friend race, share a code. One player picks 3, 5 or 10 km and creates a race code; the other types that code and joins. After a 3-second countdown you race side by side in real time: you see each other's cars and can bump each other. Traffic is lighter than in Endless Highway, and both players get exactly the same traffic. Crashing costs you time: the car is back on the road after about two seconds and passes through traffic briefly. The first to cross the finish line wins, and either player can ask for a rematch.

Online races need the small relay in `server/`. See [server/README.md](server/README.md) to put it on Cloudflare's free plan.

## Settings

The gear icon opens the settings: graphics quality, time of day (golden hour, high noon, blue hour or midnight), weather (clear, after rain or rain), camera, camera shake, motion blur, audio and volume. Try **Performance** on slower GPUs. The game pauses when its window loses focus. The browser stores your best score, settings and car builds locally when storage is available.

## Spotify lyrics

Open **Settings → Spotify lyrics → Customise** to preview the lettering in the sky. You can try the styles in a browser or while a race is paused. A sample line appears when there’s no synced line to show.

In **ASTRA.exe**, open Settings, then **Spotify lyrics → Customise**, and switch on **Show lyrics in the sky**. Play a song in Spotify. ASTRA reads the playing song from Windows, with no Spotify login, and looks up timed lyrics on [lrclib.net](https://lrclib.net). Only the artist, title and length are sent. Each line hangs in the sky ahead and lights up as it is sung. Choose **Aurora**, **Spotlight**, **Neon**, **Skywriting** or **Laser**, plus the font, colour, size and height. If the words run early or late, move **Sync**. If Spotify is closed, ASTRA uses whichever player Windows lists as playing. The browser version of `index.html` cannot read the playing song.

## Development

The source lives in `src/`. The car, traffic, skyline, road textures, and lighting probe are generated in code. Web Audio blends locally embedded [CC0 recordings](AUDIO-CREDITS.md) with wind and road noise. Run `node test/audio.mjs` to render the 11-second stereo sound check in `.test/mix.wav`. The driving simulation uses a fixed 120 Hz step. Traffic and city blocks reuse instanced geometry.

During races, the renderer tests whole vehicles and individual scenery instances against the current camera view before uploading their transforms. It keeps a margin for shadows, reflections and animated foliage. Reusable geometry stays cached and nearby vehicles still run collision logic. The garage and results cameras can orbit freely. Performance mode reduces the skyline, shadow map size and post-processing cost. High and Ultra add live wet-road reflections. Try Blue hour with After rain to see the illuminated city on the asphalt without rain streaks.

Car panels keep their shared vertices. At impact the game sends the location, direction and force of the hit to the GPU. The body and shadow shaders use the same dents, and repeated scrapes deepen an existing dent. Restart clears the damage without rebuilding the meshes.

With Node.js 22 and npm installed, use the following commands in the project folder. Packaging the desktop app also requires Windows, Rust and the Windows build tools.

| Command | Purpose |
| --- | --- |
| `npm ci` | Install the locked dependencies for development |
| `npm run build` | Generate the standalone game in `.test/preview.html` |
| `node build.mjs <file>` | Write a standalone game to the specified path |
| `npm run build:app` | Build a fresh preview and embed it in `releases/ASTRA-<version>-win64-<hash>.exe` alongside its SHA-256 checksum |
| `npm test` | Run the simulation tests |
| `npm run test:browser` | Build `.test/preview.html` and test it with installed Google Chrome through Playwright |
| `node test/inspect.mjs play` | Capture the menu, race and nitro views |
| `node test/studio.mjs` | Build a local render lab and capture a tour of the highway |
| `node test/performance.mjs` | Use the latest render lab to time driving, the first collision and two retries, including GPU work |

The default builds leave the released `index.html` and `ASTRA.exe` in the project root untouched. Browser tests save local screenshots under `.test/`. The driving test loads an instrumented copy in memory to inspect distant sections of highway and verify damage and repair on all three cars. The shipped game contains no test controls.

## Website

GitHub Pages serves `docs/` from main. The site uses relative paths so the project URL works under `/astra/`. After `npm run test:browser` passes, copy `.test/preview.html` to `docs/play/index.html` to update the playable version. The Windows link follows the latest GitHub release.

The build-bay section on the homepage runs the game's own car builder. After changing the car code, run `npm run build:site` to refresh `docs/assembly.js`.

Run `node test/site.mjs` for local checks or `node test/site.mjs https://overhours.github.io/astra/` for the live site. Run `node test/capture.mjs` with Chrome and FFmpeg to refresh media from the matching game source. It captures the game renderer with a fixed frame clock, tracking views for the homepage, and gameplay cameras for the mode previews. Pass one or more shot names to refresh only those assets.
