# BeatLeaderPlus tests

`tests/e2e/run-tests.js` loads the unpacked extension in Chromium (via Playwright) and drives:

- the **real BeatLeader web replayer**: a checkout of [BeatLeader/BeatSaber-Web-Replays](https://github.com/BeatLeader/BeatSaber-Web-Replays), built with its own build script and otherwise unmodified, served at `https://replay.beatleader.com/`. Nothing of the replayer is copied into this repository.
- a **small leaderboard page** (`site.html`) served at `https://beatleader.com/` for the website features
- the **popup** and **options** pages

The replayer needs a replay and a map. `fixtures.js` takes the test map that ships with the replayer's repository (`assets/test.zip`) and generates a `.bsor` replay for it, using the field layout of the replayer's own decoder (`src/open-replay-decoder.js`). It also answers the few API requests the replayer makes for that score. Every request is answered locally through Playwright routing, so no network access is needed. Requests made by the extension's service worker can't be routed, so the test stubs `fetch` inside the worker for the API-dependent checks (PP estimate, comparison, profile stats).

The end-to-end tests cover the classic viewer only. The new one (replayer.beatleader.com) needs WebGPU and its own live site, so check changes to `injected/next-*.js` there by hand.

## Unit tests

```sh
node --test tests/unit/*.test.js
```

`pp.test.js` checks the PP formula against `fixtures/pp-scores.json` (real ranked scores with the PP BeatLeader gave them; no player data) and the logic of the ranked tools. `calendar.test.js` checks the activity calendar's days and levels, and `spreadsheet.test.js` the Excel file and the zip writer. `cut-stats.test.js` checks where a replay loses points, and `live-rank.test.js` how a leaderboard is sorted, the place a replay is on pace for, and which players are listed around it. `auto-camera.test.js` checks the auto camera's shots: cuts on notes, no repeats, the same film every time, and angles that stay clear of the notes. `saber-trail.test.js` checks how BeatLeader's trail is put into an uploaded saber and where its colors come from. `changelog.test.js` checks that the change log's newest entry is the version in the manifest, and which versions the popup shows after an update. `next-viewer.test.js` checks the vector math used in the new viewer and which hosts count as replay viewers. `unity-saber.test.js` checks the `.saber` reader:

`tests/fixtures/*.saber` are small custom sabers written by `tests/tools/make_saber.py` for Unity 2018.1 (LZMA), 2019.4 (LZ4) and 2021.3 (LZ4, vertex data in a separate `.resS` resource). The script builds every object from UnityPy's database of Unity type trees, so the files have the exact field layouts real Unity builds of those versions write. It then loads each file back with [UnityPy](https://github.com/K0lb3/UnityPy), an independent Unity asset reader, and saves what UnityPy decodes as `*.expected.json`. The tests compare the reader's meshes and textures with that, and check how the sabers are placed (blade direction, transforms, hidden and disabled parts, triangle winding, saber-color materials). `extras-unity2021.3.saber` adds what Unity builds when a saber loads or keeps outside the bundle: a stick using Unity's built-in Cylinder and Default-Material, a mesh from a file that isn't there, TextMeshPro text with its font asset (a generated distance-field atlas with glyph and character tables), a legacy TextMesh, a trail renderer, materials that are see-through, additive, cut out or solid despite alpha 0, and a BC7 texture with a block in each mode. Its tests check the rebuilt shapes, the glyph quads (position, atlas UVs, `<color>` tags, missing characters), how each material is drawn, the BC7 texels against UnityPy and the warnings. To regenerate the fixtures:

```sh
python3 -m pip install UnityPy==1.25.4
python3 tests/tools/make_saber.py tests/fixtures
```

## Running the end-to-end tests

1. Get and build the replayer:

   ```sh
   git clone --depth 1 https://github.com/BeatLeader/BeatSaber-Web-Replays.git /tmp/bl-replays
   cd /tmp/bl-replays && npm ci && npm run build && cd -
   ```

2. Install Playwright and Chromium (skip this if you already have them):

   ```sh
   npm i -D playwright && npx playwright install chromium
   ```

3. Run the tests from the repository root:

   ```sh
   BL_REPLAYER_DIR=/tmp/bl-replays node tests/e2e/run-tests.js
   ```

The script prints one `PASS`/`FAIL` line per check, then any console errors that mention BeatLeaderPlus. It exits with a non-zero status if a check fails.

Headless Chromium renders the replayer with software WebGL, which can be as slow as a few frames per second, so the checks that depend on frames allow for that.
