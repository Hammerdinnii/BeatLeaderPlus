# BeatLeaderPlus
<img width="640" height="320" alt="BEATLEADERPLUS" src="https://github.com/user-attachments/assets/d06b41cd-b3ac-42cb-b1be-afbde0104760" />

How to install BeatLeaderPlus

BeatLeaderPlus works in Chrome and other Chromium browsers (Edge, Brave, Opera). It isn’t on the Chrome Web Store, so you add it yourself. It takes about a minute.

1. Download it
Go to https://github.com/Hammerdinnii/BeatLeaderPlus
Click the green Code button, then Download ZIP.
2. Unzip it
Windows: right-click the ZIP and choose Extract All…
Mac: double-click the ZIP.

You’ll get a folder called BeatLeaderPlus-main. Move it somewhere you’ll keep it, like Documents. The browser loads the extension from this folder, so don’t delete it afterwards.

3. Add it to your browser
Open a new tab and go to chrome://extensions. In Edge it’s edge://extensions; in Brave, brave://extensions.
Turn on Developer mode. In Chrome it’s the switch at the top right; in Edge it’s in the left sidebar.
Click Load unpacked.
Select the BeatLeaderPlus-main folder (the one with manifest.json directly inside), then click Select Folder.

BeatLeaderPlus now appears in your extensions list, and its options page opens.

4. Pin it (optional)

Click the puzzle-piece icon next to the address bar and pin BeatLeaderPlus. You can also open it anytime with Alt+Shift+B.

5. Use it
On beatleader.com: click the BL+ button on profile and leaderboard pages for stats, filters and score comparison.
In the replay viewer: open Settings, then the BL+ tab (or press the ` key, top left on most keyboards).
Updating
Download the new ZIP and unzip it.
Replace the old BeatLeaderPlus-main folder with the new one, in the same place.
Go to chrome://extensions and click the reload ↻ icon on the BeatLeaderPlus card.

Your settings are kept.

Troubleshooting
“Manifest file is missing or unreadable”: you picked the wrong folder. Choose the one that has manifest.json directly inside it, not the folder above it.
A “Disable developer mode extensions” popup when the browser starts: that’s normal for extensions added this way. Just close it, and don’t click Disable.
Firefox or Safari: not supported, Chromium browsers only.

A Chrome extension that adds options to [BeatLeader](https://beatleader.com) and its web replay viewer.

In the replay viewer it doesn't add a second interface: its options appear as a **BL+ tab** in the replayer's own Settings and Camera menus, and in its right-click menu.

It works with both of BeatLeader's web viewers: the new one (replayer.beatleader.com) and the classic one (replay.beatleader.com).

> Unofficial and fan-made. Not affiliated with or endorsed by BeatLeader.

## Install

1. Download this repository (**Code → Download ZIP**, then unzip it) or `git clone` it.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick the `BeatLeaderPlus` folder (the one with `manifest.json`).

Works in Chrome 111+ and other Chromium browsers (Edge, Brave). To update, replace the folder and click the reload icon on the extension's card.

## Features

### Replay viewer

| | |
| --- | --- |
| **Camera** | First person tuning (height, side offset, smoothing, level horizon), orthographic top/right/back views, orbit and smooth-follow cameras, camera presets with hotkeys, recorded camera paths you can share as a link |
| **Auto camera** | Switches angles with the music, for videos without manual camera work: calm parts get slow shots, busy parts close ones, and cuts land on the beat. Choose the angles and how often it cuts, or shuffle for another version |
| **Sabers** | Load a Beat Saber **`.saber`** file or a `.glb` / `.gltf` / `.obj` model as your sabers, with adjustable **bloom**. Neon and particle styles, trail color, width and brightness |
| **Visuals** | Note, chain and arc colors, note size, wall opacity, brightness / contrast / saturation, accuracy heat on notes, mistake flashes and markers, show or hide any object |
| **Playback** | Jump to the next or previous mistake, frame-by-frame stepping, reverse playback, A-B loop, bookmarks, pause at mistakes, slow motion on low-accuracy cuts, speed buttons, FPS limit |
| **Live stats** | Average cut of each hand while the replay plays, where points are lost (swing, aim or mistakes), and an accuracy grid with your average cut for each note position |
| **Replay report** | What cost the most accuracy in the whole replay, for each hand, and the worst sections. Click a section to play it in a loop |
| **Live rank** | A live leaderboard while the replay plays: the players around you by name, you moving up and down between them, and how many places each mistake costs. `R` switches to one line in the score HUD, "On pace for #42", or off |
| **HUD and sound** | PP estimate in the score HUD, resizable and recolorable HUD, extra hitsounds for bad cuts, misses and bombs (or your own sound pack) |
| **Clean screen** | One key (`Shift+H`) hides everything but the replay: bars, buttons, panels, BL+ extras and the mouse pointer |
| **Export** | Screenshots, clip recording (`.webm`), share links that keep your camera and colors |

The new viewer already has its own settings for sabers, notes, walls, colors, what to show, FPS limit, bad cut sounds and clips. There BeatLeaderPlus leaves those to the viewer and adds the rest:

| In the new viewer, Settings → BL+ | |
| --- | --- |
| **Camera** | Orbit and smooth-follow cameras, camera presets with hotkeys, recorded camera paths, free camera field of view, move speed and mouse capture |
| **Auto camera** | The same as in the classic viewer. The viewer's own clip maker records it |
| **Playback** | Jump to the next or previous mistake, frame-by-frame stepping, reverse playback, A-B loop, bookmarks, pause at mistakes, slow motion on low-accuracy cuts, speed buttons, remembered speed and jump distance |
| **Live stats and replay report** | The same panel as in the classic viewer: averages per hand, where points are lost, the accuracy grid, and the worst sections to loop |
| **Live rank** | The same as in the classic viewer |
| **Custom saber trail** | Turn off the trail built into your uploaded saber and keep BeatLeader's normal one. The switch is also in the viewer's own Settings → Sabers → Custom model |
| **Display** | Mistake flashes and 3D markers, hit particles, brightness / contrast / saturation, PP estimate and last cut in the score HUD, resizable and recolorable HUD, hide song info, player info or the playlist |
| **Sound** | Extra hitsounds for misses and bombs (or your own sound pack) |
| **Clean screen** | `Shift+H`, the same as in the classic viewer |
| **Share** | Screenshots at any size, share links that keep your BL+ camera |

### Website

| | |
| --- | --- |
| **Look** | Theme editor with presets (Dark+, OLED, Light, High Contrast), fonts, density, hide page elements, custom CSS |
| **Scores** | Download `.bsor` and compare buttons on every score, side-by-side score comparison, quick filters (my scores, clan, high accuracy, full combo), extra score badges |
| **Score cards** | One click copies a score as an image for Discord: cover, accuracy, PP, rank, mistakes, each hand's average cut and the accuracy over the song |
| **Profile stats** | Accuracy, FC rate, stars, top play, mistakes and per-hand accuracy; charts of accuracy vs stars, accuracy distribution, and accuracy and PP over time, with details when you hover; a sortable table of every score |
| **PP calculator** | On every leaderboard: drag a slider to see what an accuracy is worth, and how much your own total PP would go up |
| **New ranked maps for you** | Maps ranked since your last visit that you haven't played, with the accuracy to aim for and the PP you'd gain. Saves as a playlist |
| **What should I play next?** | Ranked maps that would raise your PP the most, with the accuracy to aim for (from your own scores on similar maps) and the PP you'd gain. Saves as a playlist |
| **Snipe list** | Every map where a player you pick beat you, ranked or not, closest first, with the accuracy you need. Saves as a playlist |
| **Your place on a map** | "Better than 91% of players" next to your score, and the accuracy the next places up take (top 5%, top 3%, #10, …) |
| **Jump to my score** | One button on a leaderboard goes to the page your score is on and highlights it |
| **Goals** | Set a target for your total PP, your rank or your accuracy on a map, and follow it on your profile |
| **Weekly recap** | Your last seven days as an image to share: PP gained, best play, most improved map, new best scores |
| **Activity calendar** | A year of small squares on every player's profile showing the days they played, with their longest streak and busiest day, as an image to share |
| **Download scores** | Saves all scores of a player as an Excel or CSV file: accuracy, PP, rank, mistakes, both hands, links to the map and replay |
| **Recently viewed** | The last players and maps you opened, in the BL+ dock |
| **BL+ dock** | One button holding the page's BL+ tools; drag it to any edge of the window, or hide it. It stays out of the way while a replay is open |

### Settings

Everything is set on the options page or in the popup (`Alt+Shift+B`), applies to open tabs right away, syncs with your browser, and can be exported or imported as a file. Every keyboard shortcut can be changed. After an update beatleader.com or the popup shows what's new once, and the full change log is at the bottom of All options.

## Main shortcuts

`F2` in a replay lists all of its shortcuts, and All options → Keyboard shortcuts has every one.

**On beatleader.com**

| Key | Action |
| --- | --- |
| `Alt+Shift+N` / `Alt+Shift+M` | What should I play next? / New ranked maps for you |
| `Alt+Shift+L` | Snipe list |
| `Alt+Shift+G` / `Alt+Shift+R` | Goals / weekly recap |
| `Alt+Shift+V` | Recently viewed |
| `Alt+Shift+S` / `Alt+Shift+D` | BeatLeaderPlus stats / download scores: the player's on a profile, yours on other pages |
| `Alt+Shift+O` | Open the options (works everywhere) |

**In a replay**

| Key | Action |
| --- | --- |
| `` ` `` | Open Settings → BL+ in the replay viewer |
| `V` | Cycle camera: official → orbit → follow → first person → auto |
| `[` / `]` | Previous / next frame |
| `Z` | Reverse playback |
| `E` / `Q` | Next / previous mistake |
| `Y` | Live stats and replay report |
| `R` | Live rank: players around you → one line → off |
| `Shift+H` | Clean screen: hide everything but the replay (`Esc` also brings it back) |
| `T` | Loop: set A, set B, clear |
| `B` | Add a bookmark |
| `F9` / `F8` | Screenshot / record a clip (in the new viewer, `F8` opens its own clip maker) |

## More

- [Guide](docs/GUIDE.md): every feature in detail, all shortcuts, URL parameters, how it works, and how to contribute.

## Privacy

No ads and no tracking. BeatLeaderPlus uses BeatLeader's own servers for its features, and nothing is sent to the developer. The tools for your own scores ask BeatLeader which player you are logged in as, unless you enter a player ID yourself. Map covers and avatars load from where BeatLeader hosts them, such as BeatSaver. Your settings and recently viewed list are kept in your browser.

Read the full [privacy policy](PRIVACY.md).
