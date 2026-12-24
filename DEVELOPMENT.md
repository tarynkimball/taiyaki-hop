# Taiyaki Hop

Open [dist/taiyaki.html](dist/taiyaki.html) directly to play. Everything the game needs is inside this file. For the embedded preview keep [dist/demo.html](dist/demo.html) beside it and use the local server below.

## Play

Select Start to jump. Tap, left-click, or press Space while the game has focus. Each matched pair you clear earns one point. The ceiling is safe. Hit a paw or land on the ground and your pastry breaks. Start Over resets the score and jumps immediately.

Gap heights vary from the first round. A small gold chevron shows the height of an offscreen opening. Steep climbs get extra horizontal room for several taps. After a steep change or near a narrow opening, the next height change is gentler.

Each landing reveals one of five equally likely fillings, including the original custard. Open the speaker icon to adjust background music and sound effects independently. Set either slider to zero to mute it. The browser remembers your preference when local storage is available.

Turning the phone pauses a round. Tap once to resume with a jump. The corner button on the start and results screens opens the full-page game from the embedded preview. The standalone page also offers browser fullscreen where supported.

## Build and run

From the project root, use Node.js 22 or later for the build and Python 3 for the preview server. No packages are needed for the build.

```sh
node build.mjs
python3 -m http.server 5173 --bind 127.0.0.1 --directory dist
```

- [Play standalone](http://127.0.0.1:5173/taiyaki.html)
- [Try the scrollable page](http://127.0.0.1:5173/demo.html)

Rebuild and refresh after editing. Stop the server with Ctrl+C. The local server only listens on this computer.

## Automated builds and GitHub Pages

Push source changes to `main`. [The demo workflow](.github/workflows/demo.yml) builds the offline game with `node build.mjs` and the Wix edition with `node build.mjs --wix`. It runs the engine, leaderboard, simulated Wix, browser and performance checks before publishing. Browser checks use a local server and intercept Wix requests.

The workflow commits changes to `dist/taiyaki.html`, `dist/taiyaki-wix.html` and the local preview `dist/demo.html` on `main`. Pull the bot commit before your next push. The built-in GitHub token prevents recursive runs.

Only the offline game goes to [GitHub Pages](https://tarynkimball.github.io/taiyaki-hop/). Keep Pages configured to publish from the root of `gh-pages`, which contains only `index.html` and `.nojekyll`. The workflow checks for local scores and rejects Wix endpoints before copying the game. It waits up to 20 seconds for a Pages run on the new commit and requests a build if none appears. It waits for deployment to finish before releasing the next run. GitHub handles deployment under the existing `github-pages` environment rules. Wix deployment remains manual per [WIX.md](WIX.md).

To retry or republish unchanged HTML, open [Actions](https://github.com/tarynkimball/taiyaki-hop/actions/workflows/demo.yml), select **Run workflow**, and choose `main`. Runs are serialized and check out the latest `main`. Check the separate **pages build and deployment** run for the deployment result.

## Source guide

Edit the source files below and run `node build.mjs` to regenerate `dist/`. The page loads seven scripts in order. The engine owns round state, the renderer reads it, the audio layer plays cues, and the controller connects those parts to browser events.

For a gameplay change, start with `Round.step()` in the engine. For a visual change, start with `drawTitle()` or `drawRound()` in the renderer. The controller handles timing in `advance()` and maps input to a jump or restart in `activate()`.

- index.html and src/style.css contain the controls and text.
- src/engine.js defines the 120 Hz simulation, collision shapes, scoring and generation. Tune movement and spacing in rules. The odds function uses the score when generating each new pair. Every narrow opening forces a standard one next.
- src/art.js draws the four coat patterns, clouds, moving neighborhood, and transparent sprites. Fish and shop artwork were generated from the supplied references and approved concept. The sprite sheet contains the flying pastry above the broken one.
- src/sound.js synthesizes the rising hop, a small chime for each point and a descending bubble sound on the first paw or ground impact. assets/flavors.webp contains the four new fillings in two rows.
- src/leaderboard.js validates scores and initials. src/local-scores.js ranks ties in submission order and stores ten rows in `taiyaki.local.top10.v1`. All three-letter combinations are allowed. The site owner handles moderation in Wix CMS. To reset test scores, remove just this key from the browser’s local storage and reload.
- src/arcade.js handles the modal, focus, swipes, keyboard input and highlighting by insertion position. Saves recheck the latest board and use Web Locks where available to serialize tabs. Without Web Locks, simultaneous local writes can overwrite one another. This local board works offline and has no server or retry queue.
- Run `node build.mjs --wix` to substitute src/wix-scores.js for the local store and build dist/taiyaki-wix.html. Run both build commands after shared edits. The Wix client checks standings at game over, queues failed submissions with fixed deadlines and discards stale screen responses. See [WIX.md](WIX.md) for the deployment gates and server limits.
- src/game.js handles controls, resizing, rotation and rendering. The game uses a 720-unit design height, extending the sky and ground on very tall screens. Wide screens cap forward visibility to limit additional obstacles.
- build.mjs inlines artwork, styles, scripts, and the Fredoka Bold font with its SIL Open Font License from assets/OFL.txt.
- demo.html is a local host page. Only the local preview uses the inlineDemo message bridge. Wix uses native fullscreen or opens the current embed URL in its own tab.

## Verification

Run the simulation and ranking suites with `node --test tests/engine.cjs tests/leaderboard.cjs`. For the optional browser suite, make Playwright and its Chromium browser available and start the local server above. Then run `node tests/browser.cjs`. Set CHROME_PATH to use a local Chrome executable. Browser tests save temporary screenshots in a unique temporary folder printed at startup.

Run `node tests/wix.cjs` for simulated CMS, moderation, retry timing and build isolation. With the preview server running, `node tests/wix-browser.cjs` intercepts Wix requests in Chrome to check outages, reloads and delayed responses. These tests do not verify published Wix behavior.

Results for the standalone build:

- Six leaderboard tests cover qualification, duplicate initials, ties, initials format, reloads and unavailable or malformed storage. The browser suite also checks the 344 × 172 iframe, portrait and landscape, manual rotation, fullscreen, touch swipes, keyboard, mouse, replay, highlight, storage fallback and two tabs.
- Six simulation tests passed. Covered filling selection, ceiling and ground, paw impacts, scoring, resets, pause, difficulty thresholds, coat selection and long runs through extreme gap sequences.
- Headless Chrome passed local-only loading, embedded navigation, simulated touch, orientation changes, resume, restart, keyboard, mouse, fullscreen, sound, mute and filling checks.
- Visually checked Firefox rendering of the embedded start screen and Chrome portrait, desktop, landscape, pause and results layouts.
- The pre-leaderboard game was tested in a Chrome preview of the live Wix layout using local HTML substitution. Physical devices and mobile Safari still need testing. On real phones, check page scrolling before Start, tap latency, repeated rotation with a nonzero score, and that the ground and controls remain visible with browser bars open.

## Performance check

The score and chime trigger together when the fish crosses the center of a paw pair. A later collision on the way out still ends the round. Artwork is cached and the backing canvas is capped at approximately 1.44 million pixels to keep redraws inexpensive on high-density displays. Text and controls retain native resolution.

With Playwright installed, run `node tests/performance.cjs` to benchmark the built game, or pass a different standalone HTML path to compare versions. The test follows a repeatable three-point route in headless Chrome at two viewport sizes. Frame intervals measure browser animation callbacks. Cue setup measures JavaScript work only. Actual phone rendering and speaker latency depend on the device.
