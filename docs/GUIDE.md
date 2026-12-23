# BeatLeaderPlus guide

Everything BeatLeaderPlus does, where to find it, every shortcut and how it works inside. For the short version and installation, see the [README](../README.md).

## Features

### Website: theme and UI

- **Theme editor**: primary, secondary, background, surface, text, muted text, accent, links, borders, positive/negative and the rank #1/#2/#3 colors. BeatLeaderPlus remaps the site's own CSS variables, so every component follows the theme.
- **Presets**: Dark+, OLED Black, Light, High Contrast and Custom. The options page shows a live preview.
- **Typography**: font family, size and weight overrides.
- **Density slider** and **compact mode**, plus a corner-radius setting.
- **Hide elements**: named groups (header, footer, sidebars, social links, ads, banners, avatars, headset icons, flags, background images, cinematics) or your own CSS selectors.
- **Custom CSS** box. You can also apply your font and custom CSS inside the replay viewer.
- **Customizable keyboard shortcuts** for everything (see below).

### The two replay viewers

BeatLeader has two web viewers, and BeatLeaderPlus works with both:

- the **classic viewer**, replay.beatleader.com. The sections below describe everything BeatLeaderPlus adds there.
- the **new viewer**, replayer.beatleader.com, which draws with its own WebGPU engine.

Many things BeatLeaderPlus adds to the classic viewer are part of the new one. There BeatLeaderPlus leaves them to the viewer and adds only what is missing. All of it is in **Settings → BL+** (`` ` `` opens it), on five pages:

| Page | What it holds |
| --- | --- |
| **Camera** | Orbit, smooth follow, first person, the auto camera, presets, camera paths, and the free camera's field of view, move speed, sprint and mouse capture |
| **Playback** | Mistake jump keys, frame stepping, reverse, A-B loop, speed buttons, pause at mistakes, remembered speed and jump distance, low-accuracy cuts in the viewer's "Slow-mo on mistakes", bookmarks |
| **Display** | Custom saber trail, live rank, live stats panel, mistake flashes and 3D markers, hit particles, picture (brightness, contrast, saturation), score HUD (PP estimate, last cut, size, height, color, parts), and hiding the song info, player info or playlist |
| **Sound** | Extra hitsounds for misses and bomb hits |
| **Share** | Copy URL with BL+ camera, screenshot |

What is different in the new viewer:

- **Left to the viewer** (its own Settings tabs have them): custom sabers and trails, note and wall looks, colors, what to show, bloom, first person tuning, orthographic views, FPS limit, the bad cut sound, and clips. `F8` and the popup's clip button open the viewer's clip maker.
- **Custom saber trail**: the viewer always draws the trail built into an uploaded saber and leaves out its own. Turn off **Use the saber's own trail** (in the BL+ tab under Display, or in the viewer's Settings → Sabers → Custom model; both are the same switch) and the saber gets BeatLeader's trail instead, with the trail type, length and width set in the viewer. The saber file isn't changed. On maps that recolor the sabers during the song, the trail's brightness can differ slightly from the normal one.
- **Not available**, because the viewer has no way to add them: accuracy heat on the notes (it can still color the hit particles), separate chain and arc colors, wall opacity, saber styles and `.saber` models with bloom, and the roll of a camera preset or path (its free camera can't tilt sideways).
- Bookmarks, camera presets, paths and all settings are shared between both viewers.
- The mistake markers, hit particles and score HUD changes are part of the 3D scene, so the viewer's clip maker records them, and it records the auto, orbit and follow cameras too. Flashes and the picture settings aren't recorded. Full video renders are drawn by the viewer in a separate hidden page, without any BeatLeaderPlus additions.

### Replay viewer: where things are

| Replayer menu | What BeatLeaderPlus adds |
| --- | --- |
| **Settings → BL+** tab (`` ` `` opens it) | Notes & walls, Sabers & trails, Effects, Show/hide, Picture, Playback, Timeline, Performance (FPS limit), Extra hitsounds, Export, Score HUD and Interface sections |
| **Camera → Main** tab | A BeatLeaderPlus block under the official left/center/right buttons: Orbit, Smooth follow, First person, Auto camera (and Shuffle), a preset picker, "save as preset" and the camera path picker |
| **Camera → BL+** tab | First person and orthographic views first (the replayer's own settings, mirrored, plus BL+ additions), then the auto camera, free camera tuning, orbit/follow options, the preset list and camera path tools |
| **Right-click menu** | "Copy URL with BL+ camera and colors", "Screenshot", "Clean screen" and "Record clip", next to the official "Copy URL" entries |
| **Score HUD** (3D) | A PP estimate line under the accuracy, and optional lines for the last cut and the live rank under the score, in the HUD's own font. They follow the replayer's "Show HUD" setting. The whole HUD can be resized, moved up or down, recolored and trimmed to the parts you want. |
| **Timeline** | Bookmark flags and the A-B loop region, next to the replayer's own accuracy graph and mistake markers |

Everything the replayer already offers stays where it is: saber colors, saber width, trail type and length, environment colors, lasers/floor/lights, headset opacity, the score HUD, "change speed around mistakes", the hitsound file and volume, and the FPV camera.

### Replay viewer: camera

- **Official free camera, tuned**: the replayer's own WASD camera (`W` `A` `S` `D`, `X`/`C` down/up, drag to look) gets an adjustable move speed, a `Shift` sprint multiplier and optional mouse capture (pointer lock).
- **Orbit** around the player's head or the play-space center, with radius, height, speed and start angle.
- **Smooth follow**: follows the head or the play-space center, with lag, look-ahead and a world-space or head-relative offset.
- **Auto camera** switches angles with the music, for videos without manual camera work. Before it starts it reads the map: how busy each part is, and where it suddenly gets busy.
  - Calm parts mostly get a slow orbit or side view, busy parts over the shoulder, first person or from above, and big moments mostly a wide shot. The same angle never follows itself (unless it is the only one allowed).
  - Cuts land on notes, so they are on the beat; after a pause, on both hands together and where a part gets busier first of all. Shots last 7 seconds on average (adjustable from 3 to 20), longer when calm and shorter when busy.
  - Choose the angles it may use: slow orbit, side, low angle, over the shoulder, wide, from above, close-up, first person. **Shuffle** picks others for the same replay.
  - The same replay with the same settings always gives the same film, also when you pause, seek, or record it again.
  - Drag the picture, press a move key (`W` `A` `S` `D` `X` `C`) or use the replayer's camera buttons to take over from the current view. A click still only plays or pauses.
- **First person** uses the replayer's own POV camera. Its settings sit at the top of Camera → BL+: a First person camera toggle and the replayer's own field of view, Z position offset, X rotation offset, **position smoothing**, **rotation smoothing** (how fast the camera follows the head, as in the Camera2 mod; lower is smoother), "force look upright" and "save FPV toggle". They are the same settings as in its FPV tab, so changing either one changes both. BeatLeaderPlus adds a **height offset**, a **side offset** and a **level horizon** option that ignores head tilt. (Older versions of the replay viewer have no smoothing settings of their own; there BeatLeaderPlus shows its own **head smoothing**: 50 % is the viewer's own, 0 % follows the head exactly.)
- **Orthographic views**: the replayer's own top, right and back cameras can be switched on in Camera → BL+, with their zoom and render distance (again the same settings as its Ortho tab).
- **Field of view** slider and **camera smoothing** strength.
- **Camera presets** with names and hotkeys. Five built-ins ship by default (Cinematic Low, Top Down, Side Follow, First Person, Orbit Showcase), and you can save the live camera as a new preset. Static presets glide the official camera into place and then hand control back to it.
- **Camera paths**: record position, rotation and FOV over song time (`Shift+G`), add keyframes manually (`Alt+G`), then play back with spline interpolation (`G`). Paths can be renamed, exported or imported as JSON, or **shared via a URL**.
- **URL parameters** force a preset, mode or path on load (see below).

### Replay viewer: visuals and sabers

- **Note colors** independent of the saber colors, plus **chain** and **arc** overrides.
- **Trails**: color (follow the saber or custom), width (how much of the blade the trail covers) and brightness, layered on the official trail.
- **Glow intensity** and **saber styles**: neon, particle, or a **custom saber model**. Saber colors always come from the replayer's own color pickers.
- **Custom saber models**: choose "Custom model" in Settings → BL+ and drop a Beat Saber **`.saber`** file, or a `.glb`, self-contained `.gltf` or `.obj` model, on the drop zone (or click it to pick one), for both sabers or one hand. The model is saved, shown spinning in the drop zone and put on the sabers right away. Scale, rotation, saber-color tint and hiding the default blade are adjustable, and saved models can be reused or managed on the options page.
  - **`.saber` files** are read directly: their left and right sabers, meshes, materials, textures, name and author. They are placed exactly as in the game, and materials marked for custom colors (`_CustomColors`, or glowing ones without that flag) take the replay's saber colors. Parts built from Unity's own shapes (Cube, Cylinder, Sphere, Capsule, Plane, Quad), which a `.saber` only points to, are rebuilt. TextMeshPro text is set from the saber's own font (its distance-field atlas, with outline); legacy TextMesh and UI text are drawn with a plain font. Shaders can't run outside Unity, so materials are drawn with their base color and main texture (flat shading by default); trails, particles and other scripted effects aren't shown, and the drop zone lists anything that was skipped. Files are read in a background worker so the replay keeps playing.
  - **3D models** are fitted to the blade automatically (longest side along the blade, grip at the hilt).
  - **Bloom** (off by default): the parts of a custom saber that glow in the game (the `.saber`'s `_Glow` / `_Bloom` values, or emissive materials in `.glb` models) get a soft bloom like in the game. Adjustable: which parts bloom (glowing parts like the game, saber-colored parts, or the whole model), strength, size and threshold. It uses the replayer's own UnrealBloomPass on only those parts; the ortho views get none, and notes in front of a blade don't hide its bloom.
- **Mistake effects**: screen flashes for misses, bad cuts and bombs, 3D markers (ring, cross or pillar) and hit particles (saber color, custom, or colored by accuracy).
- **Show or hide** each saber, the trails, notes, bombs, walls, arcs and chains. This uses three.js layers, so the replayer's object pools are left alone.
- **Accuracy heat** (`Alt+Shift+A`): tints each note with the cut score it receives in this replay (115 / 110+ / 105+ / 100+ / lower / mistake).
- **Note size** (notes, bombs and chains, 50–150 %) and **wall opacity**.
- **Picture**: brightness, contrast and saturation of the 3D view. Screenshots and clips get the same look.

### Replay viewer: playback

- **Next / previous mistake** (`E` / `Q`): jumps to a moment before the next miss, bad cut, bomb or wall (each can be left out; the lead is 1 second by default and adjustable). Mistakes that follow each other within 0.3 seconds count as one.
- **Frame-by-frame stepping** (`[` / `]`), using either the next recorded replay frame or a fixed step.
- **Reverse playback** (`Z`), with a configurable scrub rate and speed.
- **A-B section loop** (`T` sets A, then B, then clears it; `Shift+T` clears), with optional pre-roll.
- **Bookmarks with notes** (`B` to add, `Shift+B` to jump to the next one). They're saved per replay, shown on the timeline and listed in Settings → BL+ and on the options page.
- **Low-accuracy cuts in the official slow motion**: cuts below a score threshold get the same slow-down windows as misses and bad cuts. This switch and the replayer's own "change speed around mistakes" (whose speed and offsets are used) work as one: turning either one on or off turns both on or off.
- **Pause at mistakes**: stops playback at each miss, bad cut, bomb hit or wall hit (each can be switched on or off).
- **Speed buttons** in Settings → BL+ → Playback for quick speed changes (default 0.5×, 0.75×, 1×, 1.25×; the list is configurable).
- **FPS limit** in Settings → BL+ → Performance (30 to 240 fps, or no limit): how many frames per second the replay viewer draws. A lower limit saves power and keeps laptops cooler. Only drawing is limited, so the replay, hitsounds and slow motion keep their timing. The section shows how many frames are actually drawn.
- **Remember speed and jump distance** across sessions (whatever you set with the replayer's own controls).
- **Bookmark flags and the loop region on the timeline**, alongside the replayer's own accuracy graph and markers.

### Replay viewer: HUD and interface

- **PP estimate** in the replayer's 3D score HUD, from the map's BeatLeader ratings, its accuracy curve and the score's modifiers (ranked maps only).
- Optional **last-cut line**: score with its pre-swing / post-swing / accuracy points.
- **Score HUD look**: size (it grows around its middle), height, a custom text color, and which parts to show (score, accuracy, combo, multiplier, misses, energy bar).
- **Hide replayer elements** one by one: song info, player info, the Discord/Patreon corners and the playlist panel.
- **Toggle overlays** (`Alt+Shift+H`) hides everything BeatLeaderPlus draws in one go.
- **Clean screen** (`Shift+H`, or the right-click menu) leaves only the replay itself, in both viewers: the viewer's bars, buttons and panels, everything BeatLeaderPlus adds and the mouse pointer disappear. `Shift+H` or `Esc` brings them back. The score panels stay, since they are part of the 3D scene; the viewers' own "Show HUD" setting hides those. Keys such as `Space` keep working.

### Replay viewer: live rank

While a replay plays, a small panel shows where it would land on the map's leaderboard with the accuracy it has at that moment, in both viewers. The players around that place are listed by name, and the replay's player moves up and down between them. After a mistake the places it cost are shown for 3 seconds.

- **Switch the look** with `R`, the panel's ⇄ button, or Settings → BL+ → Live rank: *Players around you*, *One line* ("On pace for #42" in the score HUD) or *Off*. There you can also choose how many players are listed (3 to 15) and the panel's size. Drag the panel by its header to move it.
- It appears with the first note. In the first seconds the place can still jump, because every note counts for a lot then. At the end it is the replay's real place.
- It uses today's leaderboard without the player's own score, and sorts it the way BeatLeader does: by PP on ranked maps, and by the score with modifiers on others.
- The panel lies on top of the replay, so screenshots and clips don't include it. The one-line look is part of the 3D scene and is recorded.
- In windows narrower than 640 pixels the one-line look is used, so that the panel doesn't cover the replay.

### Replay viewer: live stats and report

`Y` (or Settings → BL+ → Stats panel) opens a small panel over the replay, in both viewers. Drag it by its header; its size is adjustable.

- **Live** follows the replay: each hand's average cut, the points it lost on the swing before and after the note and on aim, and its misses and bad cuts; how much accuracy is lost so far and to what; and the **accuracy grid**, the average cut for each of the 12 note positions, for both hands or one.
- **Report** covers the whole replay: accuracy lost to swing, aim and mistakes for each hand, and the five sections that cost the most, with the reason. Click a section to play it in a loop, and again to stop.

The losses are counted the way the game scores, with the multiplier, so they add up to exactly the accuracy that is missing. *Mistakes* are the missed and badly cut notes plus the lower multiplier that follows them.

### Replay viewer: extra hitsounds

- The replayer plays a hitsound for good cuts. BeatLeaderPlus adds sounds for **bad cuts, misses and bomb hits**, each with its own sound and volume.
- Built-in synthesized sounds (click, tick, chime, buzz, thud, boom).
- **Hitsound pack import** from a folder, a set of files, or a `.zip` of `.mp3`/`.ogg`/`.wav` files. Slots are auto-assigned from file names.
- Volumes are relative to the replayer's hitsound slider, so its mixer still controls everything. Sounds are scheduled ahead on the audio clock, so they stay in time at any speed.

### Replay viewer: export and sharing

- **Copy URL with BL+ camera and colors** (`Alt+Shift+C`, or the right-click menu). The link uses the replayer's own `time`, `speed`, `jd` and camera parameters (which work for everyone), plus the orbit, follow or auto camera and BeatLeaderPlus visuals packed into `blpCfg`. Those are applied for that session only.
- **Screenshot** (`F9`) at any resolution.
- **Clip recording** (`F8`) using MediaRecorder: configurable length, resolution, fps and bitrate, with optional song audio, saved as `.webm`.
- **Export** the current camera path or the full settings as JSON.

### Website enhancements

- **Download .bsor** and **compare** buttons next to every replay link. In BeatLeader's score icon grid they appear as extra icons in the same style, and the download icon is left out when the site already shows its own. Replay links also get a "Download replay (.bsor)" right-click entry. (There is no separate "enhanced replayer": every replay link opens the official replayer, which BeatLeaderPlus extends.)
- **Score comparison**: pick two scores (scales icon) to see accuracy, PP, rank, mistakes, pauses, combo, per-hand accuracy, modifiers, headset and date side by side, with the better value highlighted.
- **Score cards**: the picture icon on a score copies it as an image, ready to paste into Discord, and shows it in the side panel. The card has the cover, song, mapper, difficulty, stars and modifiers, accuracy, PP, rank, full combo or mistakes, the average cut of each hand, the accuracy over the song, the player and the date. (BeatLeader's own replay links already get a small preview in Discord with the player, song, accuracy and rank.) Choose the song cover or a dark background; it can also be downloaded as PNG. PP is left out on unranked maps, and the graph and hand averages for scores without detailed statistics on BeatLeader. Covers that BeatLeader blurs as explicit are left out.
- **Auto-expand score details**.
- Following players and favoriting maps are left to BeatLeader itself: its own follow button (with a Followed filter and a feed of their scores) and "Add to playlist".
- **Quick filters**: my scores, clan, high accuracy (threshold is configurable) and full combo.
- The **BL+ dock** on profile and leaderboard pages holds statistics, filter and comparison controls. It stays collapsed to a **BL+** button until you click it; a dot on the button means a filter or comparison is active. **Drag the button** to any edge of the window: along the left and right edges the dock runs vertically, along the top and bottom horizontally, and the button stays where you put it when the dock opens. Double-click it to put it back at the bottom. Its size is a setting (Website enhancements → BL+ dock), and its position is remembered per browser.
- **Hide the BL+ dock**: click the crossed-out eye at the end of the open dock, or set **Show the BL+ button** (Website enhancements → BL+ dock) to **Always**, **Not while a replay is open** (default) or **Never**. The tools in the dock are hidden with it, but their [shortcuts](#default-shortcuts) still open them. A replay that BeatLeader opens over the page always hides the dock while it is full size; "Always" keeps the dock next to a shrunk one, whose controls run along the bottom of the page.
- **Profile statistics** (BL+ dock on a profile → BeatLeaderPlus stats), titled with the player's name and avatar as BeatLeader has them for the profile's ID, for the player's top 100 PP scores or their recent ranked scores: average, median and best accuracy, FC rate, average stars, top play, mistakes per play and the average cut of each hand; accuracy vs star rating with a trend line; the accuracy distribution; accuracy and PP over time with a 10-score average; and a sortable table of every score. Hover a chart (or click it and use the arrow keys) to see the map, difficulty, accuracy, PP and date of each score. The **wider view** button in its header shows the charts side by side and is remembered.
- **PP calculator** above the scores of every leaderboard: drag the slider (or type an accuracy) to see its PP, what your total PP would become, and the same for common accuracies. Speed modifiers (SS, FS, SF) use the map's ratings for that speed. "Set as goal" makes the accuracy a goal. (BeatLeader's own PP curve shows what an accuracy is worth; the calculator adds what it is worth to you.)
- **New ranked maps for you** (BL+ dock → New maps): the maps ranked since your last visit, or in the last 7 or 30 days, that you haven't played. Each has the accuracy to aim for, its PP and how much your total would go up, worked out like the list below. Maps much harder than what you have passed come last, as out of reach. The dock's button shows how many maps are new; a visit counts as a new one after six hours away. Saves as a playlist.
- **What should I play next?** (BL+ dock → Play next): ranked maps sorted by how much your total PP would go up. The accuracy to aim for comes from your own ranked scores: BeatLeader predicts an accuracy for every ranked map, your scores show how far from it you end up, and the ones on maps with similar accuracy, pass and tech ratings count the most. *Safe*, *Likely* and *Stretch* aim for what 75 %, 50 % and 25 % of those scores reach. Maps much harder to pass than what you have passed are left out. In tests with 12 players of all ranks the *Likely* accuracy was off by 0.75 percentage points in the middle case, and by more for players with few or uneven scores. Filter by star rating, or by new maps and maps you already played, and save the list as a playlist.
- **Snipe list** (BL+ dock → Snipe list): every map you both played where another player beat you, closest first, with both scores and the accuracy without modifiers that beats theirs. Ranked maps go by PP, the others by score, as on BeatLeader's leaderboards (a score with No Fail is below all others, for example). Show all of them, only the ranked or only the unranked ones, and save what is shown as a playlist (the game's own songs can't be in one). On a profile it starts with that player; you can also search by name, player ID or profile link.
- **Your place on a map**: a card above the scores of maps you have played, with your rank, the part of the players you are ahead of, and the next three round places (top 10%, top 5%, #10, …) with the accuracy without modifiers they take. Click one to see the scores there.
- **Jump to my score**: the button in the same card goes to the page your score is on, scrolls to it and highlights it.
- **Goals** (BL+ dock → Goals): targets for your total PP, global rank, or accuracy on a map. Progress is counted from where you were when you set the goal, and shown in a card on your own profile.
- **Weekly recap** (BL+ dock → Weekly recap): a 1200×630 picture of your last seven days with PP and ranks gained, new best scores, average accuracy, best play and most improved map. Copy it or download it as PNG. BeatLeader keeps only your best score on each map, so attempts that weren't a new best aren't counted.
- **Activity calendar**: a card on every player's profile with a square for each day of the last year, brighter the more they played; hover a square (or use the arrow keys) for its date and number of plays. Below it are the days played, all plays, the longest streak and the busiest day. **Share** makes a picture of it to copy or download. It counts every clear, fail, restart and quit BeatLeader has recorded. If a player keeps those private, BeatLeader only gives them to that player while they are logged in; for everyone else the calendar shows the days of the player's current best scores, and says so. The first load takes up to a minute for players with thousands of plays, and fills in from today backwards; the counts of the last 30 players you looked at are kept in your browser, so only new days are loaded later.
- **Download scores** (BL+ dock on a profile): an Excel file (`.xlsx`, which Google Sheets, LibreOffice and Numbers also open) or a CSV file (`.csv`, plain text for other programs and scripts: UTF-8, commas, decimal points, local dates, percentages as numbers from 0 to 100) with the player's best score on each map: date, song, artist, mapper, difficulty, stars, accuracy, PP, weighted PP, rank, score, modifiers, full combo, mistakes, pauses, combo, both hands' averages, headset, and links to the map and the replay.
- **Recently viewed** (BL+ dock → Recent): the last 10 maps and players you opened, except your own profile. A page counts after a second and a half. The list stays in your browser and can be cleared.
- The calculator, new maps, play next, snipe list, your place, goals, calendar and recap need to know who you are. They use the player ID from the settings, or the account you are logged in with on BeatLeader; without either they ask once. Each can be switched off (Website enhancements → Ranked tools).
- Optional **extra badges** on scores (misses, bad cuts, pauses, max combo), fetched lazily and cached.

### Settings

- All settings live in `chrome.storage.sync`, one item per section. They fall back to `chrome.storage.local` for anything larger than the sync quota or when sync is unavailable.
- **Per-domain overrides**, for example a different theme on `beatleader.xyz`, or different camera defaults on `replay.beatleader.com` or `replayer.beatleader.com`.
- **Import and export** the whole configuration as JSON, optionally including hitsound packs and saber models.
- **Reset** a single section or everything (with confirmation).
- **Live apply**: open tabs, including a running replay, update as soon as you change something.
- The **popup** is configurable too: choose its quick toggles, which sections to show, compact mode and width.
- **What's new**: the changes since the version you used before are shown once after each update, in a window on beatleader.com or in the popup, whichever you open first. Every version is listed under **Change log**, at the bottom of All options.

---

## Default shortcuts

All shortcuts can be changed in **Options → Keyboard shortcuts**. The options page warns when a key collides with another binding or with one of the replayer's own shortcuts. BeatLeaderPlus handles its keys first.

The shortcuts of the website tools open and close them, on every page and also while the BL+ dock is hidden; pointing at a button in the dock shows its shortcut. In a replay, the viewer's own shortcut page (`F2`) lists the BeatLeaderPlus ones too, with the keys you set.

| Action | Default | Where |
| --- | --- | --- |
| Open options | `Alt+Shift+O` | everywhere |
| Toggle custom theme | `Alt+Shift+T` | everywhere |
| Toggle overlays (site UI / BeatLeaderPlus additions in the replay) | `Alt+Shift+H` | everywhere |
| Next / previous page (site) or replay (playlist) | `Alt+Shift+→` / `Alt+Shift+←` | everywhere |
| BeatLeaderPlus stats (the player's on a profile, yours on other pages) | `Alt+Shift+S` | beatleader.com |
| What should I play next? | `Alt+Shift+N` | beatleader.com |
| New ranked maps for you | `Alt+Shift+M` | beatleader.com |
| Snipe list | `Alt+Shift+L` | beatleader.com |
| Goals | `Alt+Shift+G` | beatleader.com |
| Weekly recap | `Alt+Shift+R` | beatleader.com |
| Recently viewed | `Alt+Shift+V` | beatleader.com |
| Download scores (the player's on a profile, yours on other pages) | `Alt+Shift+D` | beatleader.com |
| Open / close Settings → BL+ | `` ` `` | replay |
| Cycle camera mode (official → orbit → follow → first person → auto) | `V` | replay |
| Play / stop camera path | `G` | replay |
| Record camera path | `Shift+G` | replay |
| Add camera keyframe | `Alt+G` | replay |
| Frame back / forward | `[` / `]` | replay |
| Reverse playback | `Z` | replay |
| Next / previous mistake | `E` / `Q` | replay |
| Live stats and replay report | `Y` | replay |
| Live rank: players around you → one line → off | `R` | replay |
| Clean screen: hide / show everything but the replay | `Shift+H` | replay |
| Loop: set A → set B → clear | `T` | replay |
| Clear loop | `Shift+T` | replay |
| Add bookmark / next bookmark | `B` / `Shift+B` | replay |
| Screenshot / record clip | `F9` / `F8` | replay |
| Copy URL with BL+ camera and colors | `Alt+Shift+C` | replay |
| Toggle accuracy heat | `Alt+Shift+A` | replay |
| Camera presets | `Shift+1` … `Shift+5` | replay |
| Sprint with the official free camera | hold `Shift` while moving | replay |

The defaults avoid the replayer's own shortcuts (`Space` `K` `J` `L` `F` `H` `M` `I` `U` `O` `,` `.` `-` `=` arrows, `Shift+F/Q/R/E/N/P`, `F2` and the `W` `A` `S` `D` `X` `C` camera keys). Speed, seeking and volume are left to the replayer. In the new viewer's map previews, `[` and `]` stay its own (previous and next bookmark).

## URL parameters

BeatLeaderPlus reads these on replay pages:

| Parameter | Effect |
| --- | --- |
| `blpCam=<preset id or name>` | Apply a camera preset on load |
| `blpMode=orbit\|follow\|pov\|auto` | Start in a camera mode |
| `blpPath=<packed path>` | Load (and optionally auto-play) a shared camera path |
| `blpCfg=<packed config>` | Session-only overrides for camera and visuals (from "Copy URL with BL+ camera and colors") |
| `blpPanel=1` | Open Settings → BL+ |

Shared links also set the replayer's own `time`, `speed`, `jd`, `cpx/cpy/cpz/crx/cry` and `forceFpv` parameters, so they work without the extension too.

---

## How it works

```
manifest.json            MV3 manifest (content scripts, web-accessible resources, permissions)
background.js            service worker: migration, messaging, API fetches, downloads,
                         context menu, MAIN-world injection fallback
content-early.js         document_start: loads settings, applies the site theme before first paint
content.js               document_idle: detects the page type and starts the right modules
modules/
  theme.js               theme engine (CSS variables, typography, density, hide rules, custom CSS)
  hotkeys.js             shortcuts of the website and the ones that work everywhere (isolated world)
  site-enhancements.js   buttons, filters, comparison, dock
  site-profile-stats.js  profile statistics drawer (canvas charts with hover details)
  site-tools.js          shared by the ranked tools: side panel, who you are, player search, playlists
  site-pp-calc.js        PP calculator on leaderboards
  site-my-place.js       your place on a map and "Jump to my score"
  site-next-maps.js      new ranked maps, "What should I play next?" and the snipe list
  site-goals.js          goals and their card on your profile
  site-card.js           drawing pictures to share, copying and saving them
  site-activity.js       activity calendar and its picture
  site-recap.js          weekly recap picture
  site-recent.js         recently viewed players and maps
  site-export.js         scores as a spreadsheet
  site-news.js           shows what is new after an update
  site-score-card.js     score cards
  replay-bridge.js       injects the replay runtime and relays messages + storage
injected-replay.js       page-world bootstrap
injected/
  core.js                runtime core: bridge, scene discovery, frame loop, API, hotkeys, events
  ui.js                  BL+ tabs in the replayer's Settings/Camera menus, right-click menu
                         items, controls in the replayer's style, hiding replayer elements
  camera.js              official free camera tuning, orbit/follow, auto camera, presets, paths,
                         URL params
  visuals.js             note/trail colors, saber styles, models, effects, visibility, heat
  playback.js            stepping, reverse, loop, bookmarks, low-acc slow-mo, speed/JD memory
  panel.js               panels that float over the replay and can be dragged
  analysis.js            live stats panel and replay report
  live-rank.js           live rank: loads the leaderboard, the panel with names and the HUD line
  hud.js                 PP estimate, last-cut and live rank lines in the replayer's score HUD
  audio.js               extra hitsounds: synthesis, pack decoding, look-ahead scheduling
  export.js              share links, screenshots, clip recording
  clean.js               clean screen: hides everything but the picture
  key-help.js            BL+'s shortcuts on the viewers' own F2 page
  performance.js         FPS limit (wraps the scene's render loop)
  next-viewer.js         new viewer: frames, playback, camera and settings through window.__bsr
  next-math.js           new viewer: the vector and rotation math A-Frame's three.js offers
  next-ui.js             new viewer: Settings → BL+ tab, right-click items, hiding its panels
  next-hud.js            new viewer: score HUD additions
  next-visuals.js        new viewer: mistake effects, hit particles, picture
  next-sabers.js         new viewer: BeatLeader's trail on uploaded sabers
lib/
  i18n.js                all user-facing strings (en + partial de)
  defaults.js            default settings, theme and camera presets, storage keys
  utils.js               shared helpers (also injected into the page)
  storage.js             sync/local persistence, migration, per-domain overrides, import/export
  schema.js              declarative settings schema used by options and popup
  changelog.js           what changed in each version (website, popup and options page); pictures are in images/changelog
  pp.js                  BeatLeader's PP formula, and what a score adds to a player's total
  ranked.js              expected accuracy, map suggestions, new maps, snipe list, places, playlists
  calendar.js            the activity calendar's squares, streaks and busiest day
  spreadsheet.js         writes a table as an Excel or CSV file
  cut-stats.js           where a replay loses points: per hand, position and section
  live-rank.js           sorts a leaderboard like BeatLeader and finds a replay's place on it
  auto-camera.js         plans the auto camera's shots from the notes
  saber-trail.js         replaces the trail in the new viewer's converted sabers
  zip.js                 dependency-free zip reader (hitsound packs) and writer (Excel files)
  unity-saber.js         .saber reader: Unity asset bundles (LZ4/LZMA), serialized files and
                         type trees, meshes, materials, textures, Unity's built-in shapes,
                         TextMeshPro / TextMesh text; runs in a worker in the page
popup.* / options.*      extension UI
styles/theme.css         styles for UI added to the website
styles/replay-ui.css     styles for the additions to the replayer's menus and timeline
THIRD-PARTY-NOTICES.txt  licence of the ported PP formula
```

### Replay viewer injection

The web replayer is built with A-Frame. Content scripts run in an isolated world and can't see `window.AFRAME` or the scene's components, so `modules/replay-bridge.js` injects the runtime into the page's own world:

1. **Primary:** `<script src="chrome-extension://…/injected/…">` tags (listed in `web_accessible_resources`), loaded in order.
2. **Fallback:** if a page's CSP blocks those tags, the background worker runs `chrome.scripting.executeScript({world: 'MAIN'})` for that frame.

`injected/core.js` waits for `AFRAME`, the `<a-scene>` and the replay components, using a MutationObserver plus polling. It then registers a `blp-runtime` A-Frame component whose `tick`/`tock` drive every module, after the official components and before rendering. It talks to the official components directly:

- `song`: `getCurrentTime`, `setPlaybackRate`
- `song-controls`: `seek`, `baseSongSpeed`, `computeMissWindows` / `missWindows` (wrapped to add low-accuracy windows)
- `replay-loader`: `replay`, `allStructs`
- `camera-mover` (POV, `povchanged`), `replay-player.movementsTock` (wrapped for the first-person offsets and level horizon; on older viewers also for smoothing), `look-controls` / `wasd-controls` on the main camera, `beat-generator`, the wall shader (an opacity uniform is added), `settings`
- the replayer's own settings are changed through its own menu controls (`BLPR.official.set` sets the input and fires `input` / `change`), so its menu, value labels and saved settings stay in sync with the mirrored BL+ controls
- the `state` system and events such as `replayloaded`, `timechanged`, `colorChanged`, `contextmenuopen` and `showHotkeyNotification`

`injected/ui.js` adds its tab buttons and panes next to the replayer's own (`.settings-tab-button` / `.settings-tab-pane`, `.camera-tab-button` / `.camera-tab-pane`) and switches tabs through the page's own `changeTab` / `changeCameraTab`, so the BL+ tabs behave like the built-in ones. Controls reuse the replayer's markup and classes (`.toggleButton`, `.switch`, `.settingRange`, `.settingButton`, `.menuitem`), so they look native.

The page runtime has no `chrome.*` access, so it uses `window.postMessage` to talk to the bridge. The bridge only accepts an allow-list of requests (bookmarks, camera paths, hitsounds, models, runtime values). Settings patches from the page are restricted to replay-related sections.

### The new viewer

replayer.beatleader.com has no A-Frame scene; its engine is WebAssembly drawing with WebGPU. `modules/replay-bridge.js` loads a second list of files there: the shared modules (`core.js`, `camera.js`, `playback.js`, `analysis.js`, `audio.js`, `export.js`, `clean.js`, `key-help.js`) and the `next-*.js` files instead of `ui.js`, `visuals.js`, `hud.js` and `performance.js`.

`injected/next-viewer.js` connects them through the page's own `window.__bsr` object: it wraps the player's frame functions to follow every frame, reads the replay's events and head positions, and moves the free camera. Shared modules only use `BLPR.api`, `BLPR.official` and the camera "rig", so they don't need to know which viewer they run in. Mistake markers and particles are drawn as extra quads of the viewer's score HUD. `injected/next-sabers.js` changes the trail list of an uploaded saber on its way into the engine.

### Storage

| Key | Area | Content |
| --- | --- | --- |
| `blp_meta`, `blp_s_<section>` | sync (local fallback) | settings, one item per section |
| `blp_domain_overrides` | local | per-domain differences to the global settings |
| `blp_runtime` | local | last speed / JD / camera mode / camera path, … |
| `blp_bookmarks` | local | bookmarks per replay |
| `blp_camera_paths` | local | recorded camera paths |
| `blp_hitsound_pack`, `blp_saber_models` | local | imported audio and models (base64) |
| `blp_ranked_maps` | local | the list of ranked maps with their ratings, fetched at most once a day |
| `blp_goals` | local | your goals |
| `blp_site_ui` | local | where the BL+ dock was dragged to on the website, and whether the stats drawer uses the wider view |

---

## Contributing

There is no build step: edit the files and reload the extension.

- **New setting:** add the default in `lib/defaults.js`, a field in `lib/schema.js` and its label (`f.<path>`) in `lib/i18n.js`. Then read it where the feature lives. The options page and popup pick it up automatically.
- **New replay feature:** create `injected/my-feature.js` that calls `BLPR.register({name, init(ctx), onSettings(s), onReplay(info), tick(frame), maintain()})`. Put its controls in the replayer's menus with `BLPR.ui.addSettingsSection`, `BLPR.ui.addCameraSection` or `BLPR.ui.addMenuItem` (in the new viewer also `BLPR.ui.addOfficialRow`, for a row in one of its own tabs). Add the file to `AFRAME_VIEWER_FILES`, `NEXT_VIEWER_FILES` or both in `modules/replay-bridge.js` (before `injected-replay.js`). The modules shipped with BeatLeaderPlus are good examples.
- **New version:** change it in `manifest.json` and add an entry at the top of `lib/changelog.js`; a unit test checks that they match. For a screenshot, put a `.webp` in `images/changelog` and write the change as `{text, where, picture: 'picture-name'}`; `where` tells how to find a new feature. Use sample names, not real players.
- **New language:** add a table to `STRINGS` in `lib/i18n.js` (missing keys fall back to English) and an option in the language select in `lib/schema.js`.
- **Tests:** `node --test tests/unit/*.test.js` checks the PP formula against real scores, the ranked tools, the replay statistics, the `.saber` reader against reference data from UnityPy, and the new viewer's vector math. `tests/e2e/run-tests.js` drives the extension in Chromium against the classic BeatLeader web replayer (built unmodified from its repository) and a small leaderboard page. See [tests/README.md](../tests/README.md).
- Use tabs and single quotes, and avoid external dependencies.

### Known limitations

- The replay features hook into the official replayer's internals (component names, events, element IDs). If a replayer changes significantly, a module may need updating. The new viewer is still changing often. Each module fails on its own without breaking the others.
- Website features rely on the site's markup (replay links, `/u/` and `/leaderboard/` links, `.player-score` rows, pagination). They only add elements and never move site nodes.
- Reverse playback works by repeatedly seeking backwards while paused, so it's silent and its frame rate depends on the update rate setting.
- "Trail width" controls how much of the blade the trail covers. PP is computed with BeatLeader's formula in the extension (`lib/pp.js`); if BeatLeader changes the formula, it needs an update.
- Custom saber models and some exports depend on what the replayer page's Content Security Policy allows. The replayer has no body avatar to hide.
- Clip audio includes the song, not hitsounds.
- Settings → BL+ needs the replayer's tabbed Settings menu. If a future replayer version drops it, the options page still has every setting.

### Privacy

BeatLeaderPlus only talks to the BeatLeader API, through the background worker and only for the features you use (score details, statistics and the ranked tools). The ranked tools ask it which player you are logged in as, unless you enter a player ID in the settings. All data stays in your browser's extension storage and is never sent anywhere else.

