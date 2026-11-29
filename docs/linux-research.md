# Linux research: processes, save paths, memory layout (public sources)

Research for live Linux tracking (plan: `local/probe/linux-plan.md`). Everything below is from
public sources only — GitHub repos, official sites, distro docs — with URLs. Anything the
sources don't confirm is marked **UNCONFIRMED**. Last checked: 2026-11-27.

| Game | Binary / process name | Default install folder | Linux save folder | Packaging | Memory mapping |
|---|---|---|---|---|---|
| Hookshot | `hookshot` (**UNCONFIRMED** — see notes) | user-chosen build destination | `~/.local/share/hookshot/save/<user id>/` | x86-64 AppImage (Linux + Steam Deck) | UNCONFIRMED (likely fixed-base recomp mmap like Windows; no public source) |
| Longshot | **Windows-only** (see notes) | N/A | N/A | Windows .zip only | N/A |
| NX2navi (Triforce) | **Not found in public sources** (see notes) | Unknown | Unknown | Unknown | Unknown |
| Project ReLink | **Windows-only** (see notes) | N/A | N/A | Windows .exe / .zip only | N/A |
| Rekarina | **Windows-only** (see notes) | N/A | N/A | Windows .zip / .exe only | N/A |
| Fritchii | **Windows-only** (`lichii.exe`) | N/A | `%APPDATA%\fritchii` (Windows) | Windows emulator | Windows host addresses |

## Hookshot

Sources:
- Guide: https://hookshotpc.com/hookshot/ (updated 2026-11-15; states v2.1.0 as current)
- Steam Deck guide: https://hookshotpc.com/hookshot/steam-deck/ (updated 2026-11)
- Official releases: https://git.notrexed.dev/Hookshot/Hookshot/releases (checked 2026-11-27: **v3.0.2 stable, 2026-11-21** — newer than the v2.1.0 the guide and our built-in hints reference)

Findings (checked 2026-11-27):

- **Packaging.** One x86-64 AppImage covers both Linux and Steam Deck
  (`Hookshot-v3.0.2-x86_64.AppImage`). Windows gets `HookshotBuilder.exe`. No Flatpak.
  The Builder (inside the AppImage) builds the game from the player's own dump into a
  destination folder of their choice; `chmod +x` on the AppImage, then run.
- **Requirements (Linux).** 64-bit x86 Linux, glibc 2.35+, AVX2-capable CPU for the AppImage;
  Vulkan 1.3 with mesh shaders (guide, "Requirements").
- **Install folder.** No fixed default: the Builder asks for a destination
  ("Choose a destination with enough build space").
- **Save folder.** `~/.local/share/hookshot/save/<user id>/` (guide, "Save file location",
  "Linux default"). Windows: `user\save\<user id>` inside the game folder.
- **Process name.** **UNCONFIRMED** here. The plan doc (2026-11-19, from the reviewer's earlier
  reading of the release README) says the Linux build runs as `hookshot` (no `.exe`).
  The repo README could not be fetched on 2026-11-27 (git.notrexed.dev file pages returned
  HTTP 521; release pages worked). The game log is `hookshot_log.txt` in the game folder
  (guide FAQ), consistent with the binary name `hookshot`.
- **Memory mapping.** UNCONFIRMED from public sources. Nothing published about the Linux
  memory layout. Expected to be a fixed-base mmap (recomps like the Windows build map guest
  memory at a fixed host base), but must be probed on a real Linux machine (L3).
- **Steam Deck.** Runs natively on SteamOS via the AppImage, no Proton. Install in Desktop
  Mode; optionally add the game's launcher to the Steam library to open it in Gaming Mode.
  Player report (OLED, v2.1.0, SteamOS 3.9.5): ~20 FPS in the Great Deku Tree with frame
  generation off, 59–60 displayed with generation on (interpolated); intro crashes and
  missing geometry reported; Kokiri Forest/Deku Tree freeze workaround
  (`RX_VK_MESH_NOCULL=2c56dc1006942f74` in `hookshot_env.txt`, upstream issue #817).
  v2.2.0-rc.1 release notes include Steam Deck tuning. v3.0.1 fixed a Linux build break
  from v3.0.0 (item wheel labels).
- **Version drift.** The hookshotpc guide still says v2.1.0 (2026-11-15); releases show
  v3.0.2 (2026-11-21). Our tracker's built-in live hints are for v2.1.0 — a v3.0.x layout
  check is part of L3 anyway.

## Longshot

Sources:
- Official repo: https://github.com/longshot-hookshot/Longshot-Ocarina-Recomp (checked 2026-11-29)
- Official site: https://longshot.magicbean.dev (checked 2026-11-29)
- Latest release: https://github.com/longshot-hookshot/Longshot-Ocarina-Recomp/releases/tag/v3.1.1 (2026-11-29)

Findings (checked 2026-11-29):

- **Platform.** Windows-only. The README describes it as "Team MagicBean's static recompilation
  continuation of Hookshot" with features like "5K, Ultrawide & Pre-Bloom AA" and "Uncapped Framerate."
- **Packaging.** Windows .zip only (`Longshot-Ocarina-v3.1.1.zip`). No Linux, macOS, or AppImage builds
  in any release.
- **Linux support.** None found in public sources. An unrelated fork
  `seregasmith/ARM_Linux_Longshot` describes "ARM/Linux" support but is a different project
  (ARM architecture, not x86-64).
- **Saves (Windows).** The plan doc mentions save paths are "probably `~/.local/share/longshot/...`
  or the same as Hookshot" for a hypothetical Linux build, but no Linux build exists in public releases.

## NX2navi (Triforce)

Findings (checked 2026-11-29):

- **Not found in public sources.** No GitHub repository, website, or public release found for
  "NX2navi" or "Triforce" as an OoT recomp/emulator. The plan doc (2026-11-19) mentions
  "NX2navi 0.12.0 (Triforce v0.4.0)" as one of the checked emulator versions, suggesting it may be:
  - A proprietary or closed-source emulator
  - A private build or fork not publicly available
  - An internal codename for another emulator
- **Plan doc hints.** The plan mentions emulator saves in `~/.config/<emu>` or `~/.local/share/<emu>`,
  and "NX2navi (Triforce v0.4.0)" sharing the same address as ReLink, but provides no source.

## Project ReLink

Sources:
- Official repo: https://github.com/pixl27/ProjectReLink (checked 2026-11-29)
- Latest release: https://github.com/pixl27/ProjectReLink/releases/tag/v0.7.9.4 (2026-11-29)

Findings (checked 2026-11-29):

- **Platform.** Windows-only. README states "Windows 10 or 11, and a CPU with AVX2" under
  "What your PC needs."
- **Packaging.** Windows builds only: `ReLink-Setup.exe` (installer) and
  `ProjectReLink-v0.7.9.4-Windows-x64.zip` (portable). No Linux, macOS, or AppImage builds.
- **Description.** "An unofficial static recompilation of The Legend of Zelda: Ocarina of Time
  (the Switch 2 remake) into a native Windows game."

## Rekarina

Sources:
- Fork repo: https://github.com/arnaudcouturier/rekarina (checked 2026-11-29)
- Latest release: https://github.com/arnaudcouturier/rekarina/releases/tag/v1.2.20 (2026-11-29)

Findings (checked 2026-11-29):

- **Platform.** Windows-only. README badge explicitly states "Windows 10 / 11 x64" and
  describes it as "A native PC port made by static recompilation."
- **Packaging.** Windows builds only: `Rekarina-Setup-1.2.20-windows.zip` and `Rekarina.exe`.
  No Linux builds in any release.
- **Linux search.** No upstream "Rekarina" repo with Linux support found. The plan doc (2026-11-19)
  mentions "a Linux release (an AppImage installer)" with saves in `<game>/profile/save/<uid>/`
  and memory at `FIRST_BASE 0x7000000000`, but no public source confirms this. This may refer to:
  - An unreleased or private Linux build
  - A different project with a similar name
  - Planned but not yet implemented Linux support

## Fritchii

Findings (checked 2026-11-29):

- **Platform.** Windows-only emulator. The plan doc (2026-11-19) describes it as running
  `lichii.exe` on Windows with saves in `%APPDATA%\fritchii`.
- **Linux support.** The plan doc states "Fritchii on Linux: unknown." No public repository,
  website, or Linux build found in GitHub search results for "fritchii" or "lichii."
- **Windows details (from plan).** The game memory is mapped at different addresses each run
  (sweep `MEM_MAPPED` blocks via `VirtualQueryEx`), and the tracker validates via self-pointers.

## Steam Deck

Findings (checked 2026-11-29):

- **SteamOS.** Based on Arch Linux. Steam Deck runs SteamOS 3.x, which uses Arch Linux as its base
  with KDE Plasma desktop in Desktop Mode.
- **Desktop Mode vs. Gaming Mode.** Desktop Mode (accessible via Power menu) runs a full KDE Plasma
  desktop where AppImages and native Linux apps work. Gaming Mode (default) runs `gamescope` (a Wayland
  compositor) and is optimized for controllers; overlay windows (always-on-top, click-through) do not
  work in Gaming Mode (plan doc notes "can't show an overlay window at all — Desktop Mode only").
- **Hookshot on Steam Deck.** The Hookshot guide (https://hookshotpc.com/hookshot/steam-deck/)
  confirms the AppImage runs natively on SteamOS in Desktop Mode. Player reports (SteamOS 3.9.5,
  Hookshot v2.1.0) show it working but with performance challenges (20 FPS without frame generation,
  59–60 with it).

## ptrace_scope (Linux memory access permissions)

The `kernel.yama.ptrace_scope` sysctl controls whether a process can read another process's memory via
`ptrace(2)` or `/proc/<pid>/mem`. This is essential for live tracking on Linux.

**Values** (from kernel documentation: https://www.kernel.org/doc/Documentation/security/Yama.txt):

- `0` — **Classic** (unrestricted): Any process can `PTRACE_ATTACH` to any other process under the same
  UID, as long as the target is dumpable. No restrictions beyond standard Unix permissions.
- `1` — **Restricted** (parent-child only): A process can only `PTRACE_ATTACH` to its descendants by default.
  The target process can explicitly allow another process via `prctl(PR_SET_PTRACER, pid, ...)`.
- `2` — **Admin-only**: Only processes with `CAP_SYS_PTRACE` (effectively root) can use `ptrace`.
- `3` — **No attach**: No processes may use `ptrace` with `PTRACE_ATTACH` or `PTRACE_TRACEME`. Once set,
  this cannot be changed.

**Default values by distribution** (checked 2026-11-29):

- **Ubuntu / Debian:** `1` (restricted). This is the default since Ubuntu 10.10 (2010). Source: Ubuntu
  Security Team wiki states Yama LSM is enabled with `ptrace_scope=1` by default.
- **Arch Linux:** `1` (restricted). **UNCONFIRMED from official docs**; widely reported in Arch forums
  and wikis as the default since Yama LSM was enabled in the kernel.
- **SteamOS (Steam Deck):** `1` (restricted). **UNCONFIRMED from official docs**; expected as it's based
  on Arch Linux, and player reports suggest standard Arch security settings.
- **Fedora:** `1` (restricted). **UNCONFIRMED from official docs**; Fedora enables Yama LSM and reports
  suggest `ptrace_scope=1` as default.

**What this means for the tracker:**

With `ptrace_scope=1` (the default on Ubuntu, Arch, SteamOS, Fedora), the tracker cannot read the game's
memory unless:

1. **The game is started as a child process of the tracker** (a "Launch game" button in the tracker), OR
2. **The user changes the system setting** to `ptrace_scope=0` via:
   ```bash
   sudo sysctl kernel.yama.ptrace_scope=0
   ```
   (temporary; reverts on reboot), or permanently via `/etc/sysctl.d/`, OR
3. **The tracker binary has `CAP_SYS_PTRACE` capability**:
   ```bash
   sudo setcap cap_sys_ptrace=ep /path/to/tracker
   ```
   (doesn't work for AppImages mounted under `/tmp`; works for `.deb` / `.tar` installs).

Without any of these, the tracker falls back to **saves-only mode** (no live tracking), which still works
for all games.
