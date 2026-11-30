# Boomerang Tracker

<p align="center"><img src="build/icon.png" width="96" alt="Boomerang Tracker icon"></p>

Track your way to 100% — from your save files or straight from the running game.

A 100% completion tracker for **The Legend of Zelda: Ocarina of Time** (the Nintendo Switch 2
remake) when played through **Hookshot**, its fork **Longshot**, **[NX2navi](https://github.com/tangerineturtle1/NX2navi)**
(its game build is called Triforce), **[Project ReLink](https://github.com/pixl27/ProjectReLink)**, the
**[Fritchii](https://github.com/Frizti/Fritchii)** emulator, **[Rekarina](https://git.rekarina.dev/rekarina/rekarina)**
(native PC port), or another
compatible Switch 2 emulator (saves only). It reads your
progress from the running game (or from your save files), shows what you've collected and what
you can get next, and updates as you play.

![Main window: the 100% checklist sidebar, the category cards and Can get now sorted nearest first](docs/screenshots/tracker-main.png)

**New in 0.8.0:** an Achievements section (the Zelda Notes medals with Bronze to Master tiers, the
Hall of the Fallen Foes and Threads of Time), a simulated amiibo scan for the two amiibo masks,
support for Rekarina's playthroughs, and the Zora and Gerudo masks in Masks.
See the [changelog](CHANGELOG.md).

- **Read-only, with one exception.** Saves are only ever read, never written. Live tracking reads
  the game's memory and doesn't write to it, except for the simulated amiibo scan feature
  (Settings → Advanced, off by default): when enabled, it can grant the amiibo masks by writing to
  the game's memory, so the mask appears straight away without reloading a save. The game saves
  the change itself on its next save. All other features stay read-only, and live tracking can be
  turned off entirely in Settings.
- **Nothing from the game is included.** No game files, art, keys or saves are part of this
  project. You need your own copy of the game.
- Not affiliated with or endorsed by Nintendo. *The Legend of Zelda* and *Ocarina of Time* are
  trademarks of Nintendo.

## Download

Get the latest release from the [Releases page](../../releases): an
installer or a portable exe for Windows, an AppImage (or a `.tar.gz`) for Linux. No admin rights
are needed: the installer installs for your user only, and the portable exe and the Linux builds
just run.

**Updates and privacy.** The installer and the AppImage can update themselves; the portable exe
and the `.tar.gz` only tell you when a new version is out. The app contacts GitHub only to check
for updates, and only while *Check for updates* is on (Settings → Updates, off by default) or
when you press **Check now**. It sends no data about you or your saves.

### Linux (saves only)

Download `Boomerang-Tracker-<version>-x86_64.AppImage`, make it executable (`chmod +x`) and run
it, or unpack the `.tar.gz` and run `boomerang-tracker`.

The tracker finds Hookshot's saves in `~/.local/share/hookshot/save/<id>`, game folders in
`~/Games` or `~/Applications` (Rekarina keeps its saves in `game/profile/save/<account id>`
inside its folder), and emulator data folders in `~/.config`, `~/.local/share` or Flatpak's
`~/.var/app/<id>/{config,data}`. If it doesn't find them, choose the folder in Settings.

Live tracking isn't available on Linux yet: the tracker follows your save files and updates each
time the game saves. Settings are kept in `~/.config/Boomerang Tracker`.

Ryujinx-style emulators keep their saves in a folder that doesn't say which game they belong to,
so the tracker doesn't pick those up automatically — choose that save folder by hand in Settings.

### Build it yourself (Node.js 22.15+ or 24)

```
npm install
npm start          # build and run
npm run dev        # run with live reload
npm run dist       # build the Windows installer + portable exe into release\
npm run dist:linux # AppImage + tar.gz (scripts/dist-linux-wsl.sh, WSL with Node 24)
npm test
```

## Features

### Tracking

- **Every 100% check, one card per category:** Hearts, Gold Skulltulas, Songs, Equipment, Items
  (upgrades shown as levels), Masks, Great Fairies, Dungeons, Bosses, Side Quests, Big Poes, Magic
  Beans, plus optional quest-progress and extras. Each entry has its own icon.
- **Summary:** hearts (out of 20), Gold Skulltula tokens with the next House of Skulltula reward
  (or "ready to claim"), playtime, and an overall 100% figure.
- **Live tracking:** while Hookshot, Longshot, NX2navi, ReLink, Fritchii or Rekarina is running,
  progress is read straight from the game and updates within half a second, not just at autosaves.
  Your current area is live too. At the title screen or in another save file it falls back to the
  save files on its own. Details in [docs/live-memory.md](docs/live-memory.md).
- **Quests to the end:** every quest object shows both the pickup and the turn-in (trading
  sequences, mask sales, Ruto's Letter, the Cucco Lady, the Poe Collector) in one tile that shows whether you're
  holding it or have handed it in, and the next step of a chain only shows up once the previous
  one is handed in.
- **Magic Beans:** each of the ten planting spots, planted or not. Reachable empty patches show up
  in "Can get now" and the overlay as a reminder.
- **"Which one was it?"** For Gold Skulltulas and heart pieces the save doesn't say which spot is
  which. With live tracking the tracker usually recognises it from where you are (with an undo
  link); otherwise it asks once and remembers.
- **Hand ticks:** double-click any entry to tick it yourself.

| **The checklist** | |
|---|---|
| Click any entry for a short description of where it is, and what you still need for it if you can't get it yet. Hide what you've collected with one click. | <img src="docs/screenshots/tracker-checklist.png" alt="Checklist cards with an icon for every entry" width="300"> |

### Achievements

- **Medals:** the stat medals from the game's Zelda Notes (play time, enemies defeated, rupees
  earned, distance travelled, chests opened, fish caught, grass cut, pots broken, ocarina songs
  played and more), each shown as one tile with its Bronze, Silver, Gold or Master tier, the
  current value and what's left to the next tier.
- **Hall of the Fallen Foes** and **Threads of Time**, each as its own list.
- Achievements don't count toward 100% and are hidden until you turn them on in the sidebar.
  Stats the tracker can't read reliably yet stay hidden unless you turn on *Show unconfirmed
  achievements* in Settings.

<img src="docs/screenshots/tracker-achievements.png" alt="Achievements card: one medal tile per stat with its tier" width="520">

### Planning

- **Can get now:** which entries you can reach with what you have, as child or adult. Sorted
  nearest first (how many areas away, counting the exits you can use and the warp songs you know)
  or by area. Each entry knows what it still needs (an item, a song, being adult, night time, an
  area you can't reach yet). A search box and filters keep the list short.
- **Grid views:** filter the tile grid to what you can get now, and group it by category or by
  location (each place in its own colour).
- **This week:** a recap of what you collected over the last 7 days, by category and by day, with
  a "Copy as text" button. Built only from the local change log.
- **Change log:** every tracked change, with time, save slot and area, kept as monthly files on
  your PC.

### Overlay

- A compact, always-on-top, see-through window for one-screen play (`Ctrl+Shift+O` to show/hide,
  `Ctrl+Shift+L` to lock/unlock; both changeable), or a controller button on Windows (L3 by
  default, tap or hold).
- Modes: **Counters**, **Remaining here** (what's left in your area, with a short reason for what
  you can't get yet) and **Can get now**.
- Pick its categories separately from the main window, which sections it shows, how many rows and
  the text size. A pickup tracked by two categories shows once.

<img src="docs/screenshots/tracker-overlay.png" alt="Overlay in Can get now mode: totals up top, what you can get next below, nearest first" width="320">

### Extras

- **Simulated amiibo scan (opt-in):** the PC ports can't scan real amiibo, so Settings → Advanced
  can grant the Fairy-Kid Mask (Young Link amiibo) or the Princess Mask (Young Zelda amiibo)
  straight into the running game, swapping them like a real scan does. This is the one feature
  that writes to the game (see above); it's off by default and backs up your save slot first.
- **Rekarina playthroughs:** follows the playthrough you're playing and lets you open archived
  ones.
- **Updates:** Settings → Updates checks GitHub for a new version when you ask, or by itself if you
  turn that on. See *Updates and privacy* above.
- **First-run tour** of the main window, replayable from Settings.

## Supported games

- **Hookshot** and **Longshot** — saves + live tracking.
- **NX2navi** (Triforce) and **Project ReLink** — saves + live tracking.
- **Fritchii** — saves + live tracking.
- **Rekarina** (native PC port) — saves are found automatically at
  `<Rekarina>\game\profile\save\<account id>\` (any `*rekarina*` folder under `Games` on a drive),
  and live tracking runs read-only on `Rekarina.exe`. Rekarina journals its saves, so the tracker
  reads a finished commit waiting in `save-tx\ready-<n>` as the newest save; it never keeps a save
  file open, so it can't block the game's save writes. It follows the active playthrough
  (`game\profile\playthrough.json`); archived ones in `game\profile\playthroughs\<name>\save\`
  can be opened from Settings.
- Other compatible Switch 2 emulators — saves only.

## First run

The tracker looks for Hookshot, Longshot, NX2navi and ReLink saves in the usual places
(`%USERPROFILE%\Games\Hookshot`, `Longshot`, `Triforce` or `ReLink`, folders with those names under `Games`
on a drive, and launcher folders named `Apps\*Hookshot*` or `Apps\*NX2navi*`), and for Fritchii's
in `%APPDATA%\fritchii` (or a portable `user` folder next to the emulator), and for Rekarina's in
`Games\Rekarina\game\profile\save\<account id>` (any `*rekarina*` folder under `Games` on a drive).
Rekarina journals its saves — when a finished commit is waiting in `save-tx\ready-<n>`, the tracker
reads that as the newest save. It only reads those saves and never keeps them open, so it can't
block the game's save writes. If it finds several, it
uses the one you played most recently; you can change it in Settings. If it can't find any it asks
you to choose a folder: the game folder, its `user\save` folder, the emulator's data folder, or the
folder that contains `slot_00`, `slot_01`, … (in an emulator, the one named after the game's title
id, `0400486024DEC000`).

The game rotates its autosaves across all six slots, so the default **Most recent** setting follows
whichever slot was written last. You can pin a slot instead. The slot picker lists each slot with
its area, hearts and save time, so you can tell them apart before choosing.

Hookshot, Longshot, NX2navi, ReLink, Fritchii and Rekarina each keep their own saves. When one of them is running, the tracker
switches to that install's saves on its own (unless you've pinned a slot) and shows a note saying so.

Live tracking starts on its own once the game is running and you're in your save file. The summary
shows **● Live** when progress comes from the game and **○ Saves** when it comes from the save files.
It's used only with **Most recent**, and only while the game's state matches your latest save.
It was worked out on Hookshot v2.1.0 and checked on Longshot v1.0.0, NX2navi 0.12.0 (Triforce
v0.4.0), Project ReLink v0.7.7, Fritchii v5.8.4 and Rekarina 1.2.1 (all tables found in under 10
seconds, 100% agreement with the newest save). In an emulator the game's memory is somewhere new every run, so finding
it takes longer (about half a minute in testing). If an update changes how the game is laid out in
memory, the tracker keeps working from the save files.

## Settings and data

Everything the app writes goes to `%APPDATA%\Boomerang Tracker\`: `settings.json` (folder, slot,
hand ticks, answers, layout, overlay, hotkeys), `logs\changes-YYYY-MM.jsonl` (the change log: every
tracked change with time and area; can be turned off in Settings), `snapshots\` (developer tools),
and `error.log`.

The installer puts the app in `%LOCALAPPDATA%\Programs\Boomerang Tracker\` (uninstall it from
Windows' *Installed apps*). Downloaded updates wait in `%LOCALAPPDATA%\boomerang-tracker-updater\`
until they're installed. The installer and the portable exe share the same settings.

## How detection works

Saves use Nintendo's GameData container: hashed keys (Murmur3) with typed values. The format is
documented in [docs/save-format.md](docs/save-format.md); how each checklist entry is detected,
with a confidence level and evidence, is in [docs/save-mapping.md](docs/save-mapping.md) and
`data/save-mapping.json`. Gold Skulltulas and world heart pieces are matched through the 64-bit
flags the game stores for placed objects. Live tracking reads the same data from the running
game, where it's kept in the same form.

The data files are meant to be edited:

| File | What |
|---|---|
| `data/checklist.json` | What to track: names, numbers and areas |
| `data/descriptions.json` | Where each entry is, in a sentence or two |
| `data/save-mapping.json` | How each entry is read from the save |
| `data/logic.json` | Requirements and area connections for "Can get now" |

Requirements in `data/logic.json` follow the remake: the original game's requirements with the
remake's changes as documented by [Clawshot](https://github.com/hiKareeem/Clawshot) and the guides it
cites (moved Skulltulas, new heart pieces, the clock starting only once you've met Zelda, changed
dungeon routes). Every Gold Skulltula and heart piece has its own exact check, matched to its
checklist number from published guides. Rules marked `likely` in `data/save-mapping.json` haven't
been seen in play yet; corrections are welcome.

The full mapping of the game's data — key tables, flag table, grant recipes, area names, and
cross-checks against other tools for the same game — is in [reference/](reference/README.md).

### Optional: a more detailed local checklist

The public checklist names Gold Skulltulas and heart pieces by area only. If you have your own
notes in the format of `scripts/build-checklist.ts`, put them in `docs/checklist-source.txt` and run
`npm run build-checklist`. That writes `data/checklist.local.json` (ignored by git), which the app
uses instead when it exists. Both use the same ids.

### Developer tools

Turn on **Developer tools** under Settings → Advanced for a Snapshot button, the list of keys that
changed in the latest save, and how each entry is detected. On the command line:

```
npm run sav -- dump <file.sav> [--nondefault --grep text --json]
npm run sav -- diff <a.sav> <b.sav>
npm run sav -- snap <label>                  # copy the newest save and diff it with the previous snapshot
npm run sav -- probe <file.sav> "Name_{A,B}" # test guessed key names
npm run sav -- names <romfs folder>          # readable key names from your own game files (stays local)
npx tsx scripts/mapping-report.ts [--all]
```

## Credits

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Icons are original line drawings made for
this project.

## License

MIT, see [LICENSE](LICENSE).
