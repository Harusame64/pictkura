# pictkura

**English** ｜ [日本語](README.ja.md)

**The first stop for your photos.** A small, fast desktop photo manager that does two
things well: importing from a camera card and browsing what you already have — even
when that is tens of thousands of files.

The name is *picture* plus *kura*, the Japanese word for a storehouse: somewhere photos
are kept and taken out again, rather than a workshop where they get finished. That is
also why RAW is shown but never developed — [why pictkura
exists](https://harusame64.github.io/pictkura/en/about.html).

**[Website](https://harusame64.github.io/pictkura/en/)** ·
[Specification](https://harusame64.github.io/pictkura/en/spec.html) ·
[Installing](https://harusame64.github.io/pictkura/en/install.html) ·
[Manual](https://harusame64.github.io/pictkura/manual.en.html) ·
[AlternativeTo](https://alternativeto.net/software/pictkura/about/) ·
[Softpedia](https://www.softpedia.com/get/Multimedia/Graphic/Digital-Photo-Tools/pictkura.shtml)

![Paging through the viewer, marking picks and rejects](docs/images/a-cull.gif)

*Paging with → while marking ⚑ (pick) and ✕ (reject), recorded on a 30,000-photo demo
library. The screens are in Japanese; pictkura itself is available in 17 languages.*

## Goals

- **Cross-platform** — Tauri v2 (Windows / macOS / Linux)
- **Import from a card to wherever you want** — sorted into folders by capture date
- **No waiting** — a deliberately small feature set, spent on speed instead

---

## Installing

On Windows, the [Microsoft Store version](https://apps.microsoft.com/detail/9N5H2QBMK9NB) is the easiest: no first-launch warning, and the Store keeps it updated.
Every other build is on [Releases](https://github.com/Harusame64/pictkura/releases).

| Platform | File | Notes |
|---|---|---|
| **Windows 10/11 (x64), recommended** | [Microsoft Store](https://apps.microsoft.com/detail/9N5H2QBMK9NB) | No first-launch warning; the Store delivers updates. **Moving from the installer version (setup.exe or MSI)? Uninstall it first** (otherwise two AutoPlay entries appear). From a terminal: `winget install 9N5H2QBMK9NB` (this also goes through the Store, so it does not work on a PC where the Store is unavailable) |
| **Windows 10/11 (x64)** | `pictkura_<version>_x64-setup.exe` | **No administrator rights needed.** Installs for your user only (`%LOCALAPPDATA%\pictkura`). The **installer** asks for Japanese or English (the app itself follows your OS language, or the one chosen in Settings) |
| **Windows, machine-wide install (for administrators)** | `pictkura_<version>_x64_<lang>.msi` | For installing per-machine. **Asks for administrator rights.** Japanese and English installers are separate files |
| **Windows, no installer** | `pictkura_<version>_x64-portable.zip` | Unzip and run `pictkura.exe` |
| **macOS 11+ (Apple Silicon)** | `pictkura_<version>_arm64.zip` | Unzip and move `pictkura.app` wherever you like. **See the note below before the first launch** |

Windows also needs the **WebView2 runtime**, which is already present on Windows 11 and
on up-to-date Windows 10. The installer fetches it where it is missing; the Microsoft Store
version does not, so on such a PC use the installer or install
[the WebView2 runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) first.

> **Moving from the MSI to `-setup.exe` needs no manual step.** When `-setup.exe` finds an
> existing MSI install, it **removes that first**, then installs. Removing the MSI touches the
> whole machine, so **that step asks for administrator approval (UAC)**.
>
> **Take care on a shared PC.** The MSI is installed for everyone, so switching **removes
> pictkura for the other users** (`-setup.exe` installs only for you). Each person should run
> `-setup.exe` themselves. Also, another user on that PC **may still have an AutoPlay entry
> left behind** (versions up to 0.3 registered it from the app) — starting a newer pictkura once
> clears it, or they can pick a new AutoPlay default in Windows Settings.
>
> The other direction (installing the MSI while `-setup.exe` is installed) is not handled, so
> uninstall from Settings → Apps first in that case.

### Windows shows warnings for the unsigned builds

The [Microsoft Store version](https://apps.microsoft.com/detail/9N5H2QBMK9NB) is signed by Microsoft, so none of this applies to it.
Apart from that, pictkura is **not code-signed on Windows** (a signing certificate costs money). Nothing is
broken, but you will see the security warnings below; just proceed and the app works normally.
**SmartScreen can appear for each version you download.**

**Installing `-setup.exe` (recommended)**

You only get **SmartScreen** ("**Windows protected your PC**" → **More info** → **Run
anyway**). **There is no UAC prompt**, because it installs into your own user profile rather
than the whole machine, so no administrator approval is required.

**Two exceptions**, both where it does something machine-wide on your behalf:

1. If an older **MSI install is present**, `-setup.exe` removes it before installing, and
   **that one step does prompt for UAC**. It will not prompt on later installs
2. On a PC **without the WebView2 runtime**, the installer fetches and installs it. WebView2 is
   machine-wide, so that prompts for UAC too (Windows 11 and up-to-date Windows 10 already
   have it, so normally this does not come up)

**Installing the MSI** (this one also prompts for UAC)

1. **SmartScreen** (when you open the downloaded MSI — not at download time): you may see
   "**Windows protected your PC**." Click **More info**, then the **Run anyway** button that
   appears. SmartScreen judges **each downloaded file**, so clearing one MSI does not cover the
   next release, and the same file can prompt again on another PC. Within one PC and one file,
   though, it usually stops asking after you've run it once.
2. **User Account Control (UAC)**: next, Windows asks whether to allow **an app from an unknown
   publisher** to make changes and shows **Publisher: Unknown** (because it isn't signed). Click
   **Yes**. This prompt appears **every time you install**.

**Portable ZIP**

No install is needed, but the **first time you run** the extracted `pictkura.exe`, the same
**SmartScreen** prompt ("Windows protected your PC") may appear. Click **More info** → **Run
anyway**.

**All but the Store version: Smart App Control**

If **Smart App Control** is on — it can be, on a clean install of Windows 11 — it may block an
unsigned app **outright**, with no **Run anyway** to click. This applies to **every** file
downloaded here, since it judges the code, not how it reached you. There is no way around it
from the installer or portable side: try the [Microsoft Store version](https://apps.microsoft.com/detail/9N5H2QBMK9NB), which Microsoft
signs, or use a PC without SAC. Switching SAC off does
lift the block, but it is **one-way** — Windows cannot turn it back on without a reinstall — so
we don't suggest it just to run this app.

> Authenticode signing would reliably replace **"Publisher: Unknown"** with the publisher name,
> and makes SmartScreen fire less often — but it does **not** categorically remove it: a newly
> signed binary that hasn't built up reputation can still be flagged. (The MSI's UAC prompt
> itself still appears on every install either way.) The certificate is paid, so it is **deferred for
> v0.1**. The macOS build is likewise unsigned (below).

<!-- 配った版の2回は取り下げ済み。ただし**また出ることがある**ので消さない。次が来たら、
     この段落・README.ja.md の同じ段落・docs/{ja,en}/install.html の 2.5 節と目次の行に
     日付と版を1行足す。**4か所そろえること** -->
**The Defender quarantine (both shipped builds cleared)**

Defender has taken a pictkura executable as `Trojan:Win32/Bearfoos.A!ml` out of **three
builds** so far: **0.2.6** (2026-09-02), **a 0.2.7 build being tested before release**
(09-03 and 09-04), and **the shipped 0.2.7** (09-06). The `!ml` suffix marks it as a
**machine-learning guess**, not a match against a known threat, and it fires readily on
unsigned executables.

**Two of those were builds you could download, and both detections were reported to
Microsoft as false positives and removed** — the files do not meet their criteria for
malware. **0.2.6 on 2026-09-02** (removed the next day,
[#105](https://github.com/Harusame64/pictkura/issues/105)) and **0.2.7 on 2026-09-06**
(removed the same day, [#121](https://github.com/Harusame64/pictkura/issues/121)). In the
0.2.6 episode `-setup.exe` was quarantined too, as `Bearfoos.B!ml`, but **only the
executable was submitted** — there too, the removal reached the one file reported.

**The remaining build was never published** — what people could download at the time was
still 0.2.6. Two files out of that one build were quarantined separately, and **only one of
them was reported and withdrawn**; the other was quarantined again after the withdrawal
came through. That is how it became clear that **a removal reaches one file at a time**.

**If a copy was already taken from you: your photos and your library are untouched.** What
gets cleaned out is `%LOCALAPPDATA%\pictkura\`; the database and the settings live under
`%APPDATA%\`, a different tree. Getting the executable back is the same reinstall described under the
commands below — **after** updating the definitions, not before.

**The 0.2.7 downloads were pulled on 2026-09-06 and are back, byte for byte the same
files**; the published `SHA256SUMS.txt` has not changed since the first release. **This is
not a promise that it will not happen again** — the verdict comes from the cloud rather
than from a definition you can pin down, it has happened on two shipped builds and once in
testing, and a removal covers only the one file that was reported — for 0.2.7 the
installer's payload, not the different byte strings inside the MSIs and the portable ZIP,
neither of which has ever been quarantined. **Issue #121 is closed, but the account is kept
there**; if it happens to you, the definition version and the time it fired are the useful
things to add to it, and the issue gets reopened if the detection comes back. A machine whose definitions are still old can go on
quarantining it; from a command prompt **run as administrator**:

```
cd /d "c:\Program Files\Windows Defender"
MpCmdRun.exe -removedefinitions -dynamicsignatures
MpCmdRun.exe -SignatureUpdate
```

The block is for the **Command Prompt** (`cmd.exe`). The `/d` is what makes `cd` cross to
`C:` when your prompt is sitting on another drive. **In PowerShell, drop the `/d`** and write
`.\MpCmdRun.exe` on the other two lines — PowerShell does not look in the current directory.

Updating the definitions stops the detection, but it does **not bring back a file that was
already taken**. Once the definitions are current, **installing pictkura again puts it back** — that is the
quickest way out (reinstalling *before* that just gets the new copy taken as well).
The quarantined copy is also still listed under **Protection history** in Windows Security.

The whole account, including how to check what you downloaded, is in [issue #121](https://github.com/Harusame64/pictkura/issues/121) (the 0.2.6 episode is [#105](https://github.com/Harusame64/pictkura/issues/105)).

### macOS: the first launch needs a few extra steps

The macOS build is **not signed with an Apple Developer ID**, so Gatekeeper stops the
first launch. The app is not damaged: Gatekeeper is saying it cannot check who signed it.

**First, move `pictkura.app` to wherever you want to keep it** (`/Applications`, say).
This is not just tidiness: launched from where it was unzipped, macOS copies the app
into a read-only temporary location and runs it from there (App Translocation).

After that, **the steps depend on your macOS version**.

#### macOS 15 (Sequoia) and later

Double-clicking shows a dialog saying macOS *"could not verify pictkura is free of
malware,"* offering only **Move to Trash** and **Done**. Nothing there lets you
continue, so:

1. Click **Done**.
2. Open **System Settings** → **Privacy & Security** and **scroll to the bottom**.
3. Find the line saying `pictkura` was blocked, and click **Open Anyway**.
4. Authenticate when asked. The app starts.

That line only appears *after* a blocked double-click, so keep the order.

#### macOS 11 to 14

**Right-click** (or control-click) `pictkura.app` → **Open** → **Open** in the dialog.

> **macOS 15 removed this bypass.** Conversely, the System Settings steps above do not
> apply to macOS 11–12, where that pane goes by a different name. Follow the section
> matching your version.

#### Any version (Terminal)

```
xattr -dr com.apple.quarantine /path/to/pictkura.app
```

---

Only the first launch needs this; afterwards it opens by double-clicking. The same
block happens whether the app ships as a `.zip` or a `.dmg` — the archive format has
nothing to do with it.

There is no Intel (x86_64) build, and no Linux build.

### Checking the files yourself

The files here carry no signing certificate, so **us telling you it is safe gives you nothing you
can check**. Here is what you can check instead.

- **The source is all there.** Every build is made from the source at
  [its tag](https://github.com/Harusame64/pictkura/tags)
- **No local machine makes them.** The five files come out of
  [a GitHub Actions workflow](.github/workflows/release.yml), and
  [every run of it](https://github.com/Harusame64/pictkura/actions/workflows/release.yml)
  is on the record
- **The digest is GitHub's, not ours.** The SHA-256 the command below returns is computed
  by GitHub from the bytes it stores. It is not a number we typed in

`v0.2.4` is an example — **use the tag of the version you have**, which is in the
filename. A copy from somewhere else is not necessarily the newest release, so do not
use `latest`.

macOS:

```sh
# ask GitHub for the digests it holds
curl -s https://api.github.com/repos/Harusame64/pictkura/releases/tags/v0.2.4 | grep -E '"name"|"digest"'

# hash what you downloaded and compare
cd ~/Downloads
shasum -a 256 pictkura_*_arm64.zip
```

Windows (PowerShell — there is no `grep`, and in Windows PowerShell 5.1 `curl` is an
alias for `Invoke-WebRequest`, which rejects `-s`):

```powershell
(Invoke-RestMethod https://api.github.com/repos/Harusame64/pictkura/releases/tags/v0.2.4).assets | Select-Object name, digest

cd ~\Downloads
Get-FileHash .\pictkura_*_x64-setup.exe -Algorithm SHA256
```

GitHub returns the digest prefixed with `sha256:`, and `Get-FileHash` prints it in upper
case. Drop the prefix and compare ignoring case. **If nothing at all is printed on
Windows, the file is not in that folder** — `Get-FileHash` exits silently, without an
error, when the pattern matches nothing (measured on PowerShell 7.6.5).

This tells you whether the file you hold is **byte for byte** what is published here.
**It is not evidence that the contents are safe.** It earns its keep when the file came
from somewhere other than here — a mirror such as Softpedia.

---

## Getting started

### 1. Add a folder to the library

On first launch your **Pictures** folder, if there is one, is added automatically (the ✕
beside it removes it; no photos are deleted). For other folders, or if nothing was added, use
**Add a folder** at the bottom of the left pane, or pick a drive. Scanning starts immediately and the grid fills in by date.

> On Windows, Pictures is often on OneDrive. Online-only photos show OneDrive's own thumbnail
> in the grid and download when you open one full size ([details](#caveats-and-known-gaps)).

> From the second launch onwards, pictkura reads the NTFS change journal and only visits
> **files that changed since last time**.
> Folders on a USB drive or SD card (FAT32 or exFAT) are walked in full on every launch, and while the
> library has one, the other folders are checked without the journal too.

### 2. Import from a card

![Import](docs/images/import.en.jpg)

Press **Import from USB**. Pick a source folder on the left and its
photos appear on the right.

- **Include subfolders** — picks things up even when DCIM has per-date folders inside
- **Hide already imported** — uses the same check as the importer, so what you see matches
- **Destination** — **Change** at the bottom takes any folder you like
- **Filing** — files are filed by capture date using the folder pattern you chose

Progress, time remaining, and **the photo currently being copied** are shown while it runs.
File sizes are verified after each copy.

### 3. Choose how folders are named

![Settings](docs/images/settings.en.jpg)

⚙ (Settings) → **Import folder structure**. Pick one of nine presets, or choose
**Custom** and write your own.

| Token | Becomes |
|---|---|
| `{year}` | 4-digit year (`2026`) |
| `{month}` | 2-digit month (`08`) |
| `{day}` | 2-digit day (`13`) |
| `/` | a folder level |

The **resulting folder name** is shown as you type. `..`, absolute paths and characters
that are illegal in file names are stripped, so nothing can be written outside the
destination no matter what you type.

Where a folder name carries a date, it is written **year-first in every language**, so that
sorting by name sorts by time. If you keep the year folders yourself, point the destination
at that year's folder and pick the preset that adds only `2026-08-16/`.

> **Files that sit next to a photo travel with it.** A `.xmp` written by a raw developer
> (develop settings, ratings, keywords) shares the photo's name, and pictkura carries it
> along when importing, when copying or moving to a folder, and when sending the photo to
> the recycle bin. The default list is `.xmp` `.aae` `.dop` `.pp3` `.on1`; add to it — or
> empty it — via `[import] sidecar_extensions` in `pictkura.toml`. `.thm`, `.lrv`, `.modd`,
> `.moff` and `.wav` are **not** carried by default (the camera can regenerate them, they
> belong to another application, or the same name too easily means a different file).
>
> **If you shoot RAW+JPEG**, `IMG_0001.CR3` and `IMG_0001.JPG` land in the same date
> folder — one of the two sometimes carries no capture time.

### 4. Find things

Use the search box, or the command palette with **Ctrl + K** (**⌘ + K** on macOS).

| Query | Meaning |
|---|---|
| `okinawa` | substring match on file name, folder name and camera |
| `camera:α7` | filter by camera (same as the left pane) |
| `folder:trip` | filter by folder name |
| `2019-08` / `2019-08-11` | filter by capture date. **A bare `2019` is treated as text**, not a date — it cannot be told apart from a file name |
| `year:2019` | filter to a single year |
| `★` | favorites only |
| `⚑` / `pick:` | picked photos only |
| `kind:raw` / `kind:video` | filter by kind (`image` / `raw` / `video`) |

All conditions are ANDed. Results are ordered by capture date, newest first.

Besides dates, cameras and search, the command palette offers actions ("Import from USB",
"Rescan", "Show all photos", "Calendar view" and more). When what you type matches the start of
an action's name (the start of a word), that action is listed above the search. Actions also
answer to their English names whatever language the app is in.

### 5. Look at them

![Viewer](docs/images/viewer.en.jpg)

| Key | Action |
|---|---|
| `←` `→` | previous / next |
| `P` / `U` | pick (flag it ⚑) / clear this photo's judgement (removes both ⚑ and ✕). By default this **moves on to the next photo**; you can turn that off in settings |
| `X` | reject it (✕). **Nothing is deleted when you press it** — closing the viewer shows you the faces first, then moves them all to the recycle bin at once |
| `Space` | slideshow (play / pause for video) |
| `F` | toggle favorite (★) |
| `I` | capture info (camera, lens, aperture, shutter, ISO, focal length, GPS) and file details |
| `Ctrl` + `C` / `Ctrl` + `S` | copy the picture on screen to the clipboard / save it to a file (`⌘` on macOS) |
| `Ctrl` + `P` | print the photo on screen (`⌘` on macOS) |
| `1` / `0` | `1` **toggles** actual size 100% ⇔ fit to screen; `0` always fits |
| `L` | repeat videos (off → all videos → this video) |
| `Shift` + `←` `→` | video: back or forward 5 seconds |
| `↑` `↓` | video: volume up or down |
| `M` | video: mute or unmute |
| `F11` | full screen |
| `Esc` | close (in full screen, the first press leaves full screen) |
| `?` / `F1` | show the keyboard shortcuts (in the grid and in the viewer; not while a dialog is up) |
| `Ctrl` + `,` | open Settings (`⌘` + `,` on macOS, or pictkura → Settings… in the menu) |

The controls fade out when the mouse stops and come back when it moves. Right-click for
“Open”, “Open with another app…”, “Show in folder”, “Show more options” (Windows), “Copy image to clipboard”, “Rotate right” and
“Rotate left” (JPEG; once turned, “Restore original orientation” appears too), “Print…”, “Add to favorites”,
“Pick”, “Info” and “Delete (move to trash)” (apps you have picked before, then the system’s suggestions, sit just under “Open”; `Ctrl`/`⌘` + `1`–`3` open the top three); with Outgoing
on, “Add to Outgoing” is there too. **Deleting always goes through the
recycle bin** — pictkura never removes a file outright (except what it placed in the Outgoing folder).

### 6. Select several at once

Hover a tile and click the circle in its corner, or `Ctrl` + click it (`⌘` on macOS), to
start selecting. A bar appears at the top of the window with what you can do to the
selection.

| Action | What it does |
|---|---|
| circle, or `Ctrl` + click | add or remove one photo |
| `Shift` + click | select everything between the tile you clicked last and this one — days you have not scrolled to yet are included |
| click a date heading | select that whole day; click it again to unselect it |
| `Ctrl` + `A` | select everything the current search and ★ / ⚑ filter match |
| `Esc` | stop selecting |

While something is selected, a plain click toggles a tile instead of opening the viewer.
From the bar you can add or remove ★ and ⚑ for the whole selection, copy or move it to a folder
you pick, print it, or move all of it to the recycle bin in one go — deleting asks first, and
**it still goes through the recycle bin**. With Outgoing on, the bar also has "Add to Outgoing".

**View the selection** opens the viewer on just those photos: `←` `→` stay inside the
selection and the counter shows how many you picked out. Going through a burst is then
`P` and `→` — or just `P`, with the default move-on-to-the-next setting.

⚑ is **a separate shelf from ★ favorites**: ★ is "a photo I want to come back to",
⚑ is "the one frame I keep out of this burst". Mixing them would fill your favorites
with the leftovers of every culling session. **⚑ Picked** in the sidebar lists what you
picked, and the search box takes `⚑` (or `pick:`) as a filter.

**Copy to folder / Move to folder** put the selected files straight into the folder you
pick, without date subfolders — handy for handing a few photos to someone or filling a USB
stick. A file that is already there — same name, size and
timestamp — is left alone, so writing the same photos to the same folder again adds
nothing; a different file that happens to share a name gets `-1`, `-2` appended. Moving asks first: those photos leave
their current place and leave the library, and their ★ / ⚑ marks are not carried over. A photo
that is already at the destination, or that fails to copy, stays where it was and in the library. Moving to
another drive — and moving a file that only exists in the cloud — copies first and then
sends the original to the recycle bin. A photo that was copied but whose original could not be sent
to the recycle bin ends up in both places and stays in the library ("copied, but could not be
removed from the original place").

The selection follows what is on screen. Changing the search or the ★ / ⚑ filter, or switching
to the calendar, clears it, so a bulk action never reaches photos you cannot see.

### 7. Language

The interface is available in **English, German, French, Italian, Russian, Hungarian, Portuguese (Brazil, also shown in Portugal), Spanish (Spain), Spanish (Latin America),
Chinese (Simplified), Chinese (Traditional), Korean, Vietnamese, Thai, Arabic, Hebrew, and Japanese**.

pictkura follows your OS language and falls back to English. ⚙ (Settings) → **Language**
overrides that; switching reloads the window. The first day of the week follows your OS
setting. The frames of system dialogs such as Save and folder pickers come from the OS. On
Windows they use the OS language. On macOS they use the language chosen in Settings from the
next launch, and with the OS language they follow macOS (English if it is not one of the seventeen).

The full manual ships with the app — ⚙ (Settings) → **Manual**. It is also readable in a
browser at **[harusame64.github.io/pictkura/manual.en.html](https://harusame64.github.io/pictkura/manual.en.html)**.
In this repository it lives at `docs/manual.en.html` and `docs/manual.html`, which GitHub
shows as HTML source.

> One thing is still Japanese-only: the entry pictkura adds to the Windows AutoPlay
> choices reads「pictkura で写真を取り込む」regardless of the UI language — except with the
> English MSI, where it reads "Import photos with pictkura".

### 8. Update notices

A few seconds after it starts, pictkura asks once a day whether a newer version exists.
If there is one, a quiet line appears at the bottom of the window; pressing it opens the
download page in your browser. **The app never replaces itself.**

That is **the only outbound connection the app makes**. All it sends is “pictkura version X
is asking” — no photos, no file names, no folder paths. Turn off ⚙ (Settings) →
**About** → “Check for updates at startup” and pictkura never reaches the network
at all (the “Check for updates” button next to it still asks, once, when you press it).

### 9. Outgoing

Outgoing lines up, at every import, what you want to hand to a photo service in an
**Outgoing folder** (off by default; turn it on in ⚙ Settings → Outgoing). You add the Outgoing
folder to the photo service instead of your library folders. For RAW+JPEG pairs only the JPEG goes
in, and a burst goes in as its first frame only (with "Stack bursts into one tile" on), so a
service that uploads whole folders does not get RAW files or every frame of a burst. Photos are
placed as hard links, so they take no extra disk space. pictkura does not talk to the photo
service. **If you use Google Photos:** add the Outgoing folder with "Back up a folder".

More in the [Outgoing guide](https://harusame64.github.io/pictkura/en/outgoing.html) and the
[manual](https://harusame64.github.io/pictkura/manual.en.html#outgoing).

Google Photos is a trademark of Google LLC.

---

## Supported formats

"**Grid**" means a thumbnail appears; "**View**" means the full-size image opens.

### Photos

| Format | Grid | View | Notes |
|---|:--:|:--:|---|
| `jpg` `jpeg` | ✅ | ✅ | decoded while downscaling, so large photos stay quick |
| `png` `webp` | ✅ | ✅ | |
| `avif` | ✅ | ✅ | decoder bundled (rav1d); no OS extension required |
| `heic` `heif` `hif` | ✅ | ✅ | iPhone's default. **Pixels are decoded by the OS** (see caveats) |
| `bmp` `gif` `tif` `tiff` | ✅ | ✅ | tiff is re-wrapped as JPEG because browsers cannot draw it |
| `svg` | ✅ | ✅ | drawn from the original, so it stays sharp at any zoom |

### RAW (no demosaicing)

pictkura does **not** develop RAW files. It pulls out the display JPEG the camera wrote
for its own screen, so you get the camera's own color rendering without the cost of
demosaicing.

`cr2` `cr3` `crw` `nef` `nrw` `arw` `srf` `sr2` `arq` `raf` `orf` `ori` `rw2` `pef`
`ptx` `srw` `dng` `raw` `rwl` `3fr` `fff` `iiq` `erf` `mrw` `x3f` `dcr` `kdc` `mos`

**Whether there is a display JPEG to take is the camera's decision, not ours, and bodies
writing the same extension disagree with each other.** Of 1,831 real files with these
extensions, **1,680 give a picture and 1,495 of those are full size**. `rw2` `cr3` `pef`
`srw` `rwl` `x3f` `nrw` `ori` produced a full-size preview from every single file; most
`crw` `raw` `mrw` `dcr` files carry none at all; `dng` splits three ways.
**[Is your camera in here?](https://harusame64.github.io/pictkura/en/cameras.html)**
— 924 bodies from 56 makers, with the exact file we measured linked from every row.

One surprise worth knowing up front: **a High Res shot is three files.** An OM System
body writes `.ORF`, `.ORI` and `.JPG` for a single press, and adding `.ori` means all three
are now imported and listed. That is deliberate — hiding a file sitting on the card would be worse.
The grid does stack a RAW and a JPEG with the same name in the same folder and the same capture
second into one tile (on by default; a file whose capture date could only be taken from its modification time is not stacked), so if all three carry the same second they show as **one tile,
the JPG** (a file whose second differs gets its own tile). Turn stacking off under Settings → Photo
grid to see all three.

Measured on 2026-09-04 against **1,870 real files** — every CC0 sample at
[raw.pixls.us](https://raw.pixls.us/) — 816 on macOS and 1,054 on Windows, with no
crashes. **Every picture counted was decoded**, not measured from a JPEG header.

### Video

| Format | Grid | Plays in app | Notes |
|---|:--:|:--:|---|
| `mp4` `m4v` `mov` `webm` | ✅ | ✅ | codec support comes from the OS (see HEVC below) |
| `avi` `mts` `m2ts` `mkv` `3gp` `wmv` `mpg` `mpeg` | ✅ | ❌ | playback opens your default player |

**Appearing in the grid is the same on every platform.** What changes is whether a picture
comes with it — the ✅ in the grid column above is what was checked on Windows, and even
there the picture comes from the OS, not from pictkura. What sits behind it:

- **Thumbnails** are borrowed from the OS, so a container is covered exactly as far as the
  OS can open it. On **Windows** that is the Shell, the same mechanism Explorer uses:
  `.avi` and HEVC `.mov` were measured coming back with a frame, `.m2ts` has never been
  checked, and anything the OS has no handler or codec for comes back empty. That HEVC
  measurement was taken on a machine with the paid extension named below installed; it was
  never tried without it. On **macOS** it is AVFoundation, handed every container listed
  and answering only for what it can open: `mp4` and `mov` were measured returning a real
  frame, with H.264 and with HEVC (`hvc1`, the fourcc an iPhone writes) — **though those
  HEVC samples were re-encoded by macOS itself, not written by a phone** — and `.avi`
  measured returning nothing. **Anything not named here is untested on both**: a picture is
  possible, but not guaranteed. **Linux has no route at all.**
- **Duration, dimensions and capture time** are read from the container header for
  `mp4` `m4v` `mov` `3gp` only — not a single pixel is decoded. Note that `webm` is not
  among them although it sits in the first row, and `3gp` is, although it sits in the
  second. Whatever the header did not give up is asked of the **Windows** Shell, which is
  also the only source for the other containers — measured with a synthetic `.m2ts`, which
  came back with both duration and dimensions; the rest were never checked. **macOS** and
  **Linux** have no such fallback, so on those two the containers outside those four show
  no duration or dimensions and their date falls back to the file name or the file's
  modification time.

---

## Caveats and known gaps

| Topic | Detail |
|---|---|
| **Files that only exist in the cloud** | pictkura **never downloads them on its own**. OneDrive "online-only" files still appear in the grid, with dimensions and capture date taken from what the OS already knows — that fallback is the Windows Shell, so it is Windows only (duration is not available there either). On Windows the grid borrows the thumbnail OneDrive already gives File Explorer, so scrolling downloads nothing. The real file is fetched only when you actually look at that photo — when you open it in the viewer, or on macOS also when its tile scrolls into view — or when you copy or move it to a folder, copy it to the clipboard, or print it |
| **HEIC / HEVC need OS components on Windows** | **No HEVC decoder is bundled** — patent licensing applies to shipping one, so pictkura uses whatever the OS already has. On **Windows** that means installing "HEIF Image Extensions" (free) plus "HEVC Video Extensions" (paid) before HEIC photos get a picture. On **macOS there is nothing to install**: ImageIO and the HEVC decoder ship with the system. **Linux** has no route yet |
| **Video thumbnails go only as far as the OS can open the container** | On **Windows** the Shell provides them: `.avi` and HEVC `.mov` measured working, `.m2ts` never checked, and anything the OS has no handler or codec for comes back empty. On **macOS** AVFoundation provides them: `mp4` and `mov` measured working with H.264 and with HEVC (`hvc1`) samples, `.avi` measured empty, every other container untested. **Linux** (distro thumbnailers) is not wired up at all |
| **Duration and dimensions outside `mp4` `m4v` `mov` `3gp`** | Read straight from the container header for those four. Whatever the header did not give up is asked of the **Windows** Shell, which is also the only source for the other containers — measured with a synthetic `.m2ts`, the rest never checked. On **macOS** and **Linux** there is no such fallback, so those containers show no duration or dimensions and the date falls back to the file name or modification time |
| **`.m2ts` / `.avi` do not play in-app** | the browser engine cannot handle those containers. They still appear in the grid |
| **How the capture date is decided** | EXIF → OS properties → **date in the file name** → file modification time. Screenshots and saved images without EXIF still land on the right day if their name carries a date. When pictkura can make no picture for a file — a RAW with no usable preview — a date already recorded for it is preferred over the file name and the modification time, unless the recorded date was taken from the modification time, which means nothing has been read yet. That matters because a file that ends up with no size at all is looked at again on every startup, and this keeps a pass that reads nothing from moving it back to the day it was copied |
| **A RAW that declares its size nowhere shows none** | Dimensions come from the file's own declaration, from the sensor borders inside Panasonic's own RAW formats (`rw2`, `raw`, `rwl` — the Leicas built on those bodies included), or from the embedded preview. A RAW with none of those — the Blackmagic CinemaDNG in the sample set — shows no size in the grid, and is asked again on every startup. The exception is a file that only exists in the cloud on Windows, where the Shell supplies dimensions without downloading it |
| **No UI to rebuild the search index** | delete `pictkura.db` in the settings folder to rebuild (thumbnails are regenerated too, and ★, ⚑, the records that let a rotation be undone and the record of what was placed in Outgoing or is waiting to be placed again are lost) |
| **No sort order for results** | always newest capture date first |
| **Imports cannot be canceled** | once started, an import runs to completion |

---

## Design notes

| Principle | How |
|---|---|
| Detect changes by size + mtime only | never hash a file (`scanner.rs`) |
| No base64 | image bytes stream through a `media://` custom protocol |
| Keep the DOM small | virtual scrolling with TanStack Virtual |
| Fast writes | SQLite in WAL mode, batched inserts in one transaction |
| No layout shift | width and height live in the DB, so tiles are sized before the image arrives |
| Instant first paint | the embedded EXIF thumbnail is used as-is, without re-encoding |
| Thumbnails on screen come first | the thumbnail queue prioritizes whatever is on screen |
| Serve while scanning | directory scans run outside the DB lock |
| No full transfer at startup | a date→count index, fetching only the days in view |
| Don't walk the disk at startup | the NTFS USN journal supplies only what changed (folders on FAT32/exFAT USB drives and SD cards are still walked in full on every launch) |
| Every search is an index seek | FTS5, with CJK expanded to bigrams for substring matching |
| Don't develop RAW | use the display JPEG the camera embedded |
| SIMD for thumbnails | `fast_image_resize` for scaling, JPEG decoded at a reduced scale (2.5× overall) |
| Don't pull files out of the cloud | ask the OS for what it already knows (measured: 3,166 files in 20s, zero network) |

---

## Layout

```
crates/pictkura-core/   core library (config / scanner / DB / import / thumbnails / search)
src-tauri/              the Tauri app (commands, media:// protocol)
ui/                     front end (React + Vite + TanStack Virtual)
docs/                   manuals (en / ja) and screenshots
```

The development journal (`plan.md`, in Japanese) lives in a private companion
repository, so comments in the source that point at `plan.md` refer to a file that
is not in this repository.

## Building

You need a **C compiler** and **NASM** in addition to Rust.

- **C compiler** — SQLite (`rusqlite` bundled), libwebp and libjpeg-turbo are built from
  source. On the Windows GNU target that means MinGW-w64's `gcc`
- **NASM** — assembly for rav1d (AVIF) and libjpeg-turbo. **Removing it makes decoding
  six times slower**, so don't. NASM is an x86 assembler, so it is **not needed on Apple
  Silicon** — there both libraries hand their `.S` files to clang instead

```bash
# core tests
cargo test -p pictkura-core

# build the UI, then run the app
npm --prefix ui install && npm --prefix ui run build
cargo run -p pictkura --release

# measure response times at scale with synthetic data (no real images)
cargo run --release --bin bench -- --count 1000000
```

### Producing the distributables

```powershell
# Windows: the two MSIs (ja-JP, en-US), the NSIS installer, and the portable ZIP
pwsh tools/release.ps1
```

```bash
# macOS (Apple Silicon): pictkura.app inside a ZIP
bash tools/release-macos.sh
```

Both build the UI first and then the bundle, in that order. Building the UI first
matters: `ui/dist` is a build artifact, so skipping it would quietly ship whatever
happened to be on disk. `cargo tauri build` needs the Tauri CLI, pinned to the
version CI uses (`cargo install tauri-cli --version 2.11.4 --locked`).

On Windows the script splits that into two passes and does one thing in between.
The bundler rewrites a 27-byte marker inside the executable for each package
format, so one build otherwise produces **three byte strings that differ by three
bytes** — and an antivirus verdict attaches to one byte string at a time, which is
how 0.2.7 ended up with the withdrawn build being the one nobody runs. So the
script builds with `--no-bundle`, replaces the marker with a different 27-byte
string, and only then bundles: the bundler cannot find it, warns, and every
package carries the same executable. The release workflow extracts the executable
back out of all four packages — the NSIS installer, both MSIs and the portable
ZIP — and fails if the hashes disagree, or if it could not get the executable out
of one of them at all.

The macOS bundle target comes from `src-tauri/tauri.macos.conf.json`, which Tauri merges
over `tauri.conf.json` automatically — the default `msi` target cannot be built there.
The `.app` is **ad-hoc signed only** (that is what the linker does on arm64); there is no
Developer ID signing or notarization step, which is why the ZIP ships with instructions
for getting past Gatekeeper.

Pushing a `v*` tag runs both of these in CI and attaches all five files to a GitHub
Release (two MSIs, the NSIS installer, the portable ZIP, and the macOS ZIP). Neither
platform publishes on its own: a separate job waits for both and checks that all five are
present, so a failure on one OS cannot produce a half release.

Settings live in `%APPDATA%/dev.harusame.pictkura/pictkura.toml` on Windows, and in
`~/Library/Application Support/dev.harusame.pictkura/` on macOS.

Failures, what pictkura did in the Outgoing folders (creating one, removing from it, placing
what could not be placed earlier), and what pictkura put right on its own (a file left half-rotated,
AutoPlay entries an older version registered, a window that ended up off screen or did not fit the display) are appended, one
line each, to `pictkura.log` in that same folder — created only when one of these happens, never sent anywhere, and
opened from Settings → About → "Open the log". `eprintln!` reaches nobody in a distributed build (a release Windows binary
has no console), so what happens on someone else's machine is recorded here or nowhere.

### Regenerating the third-party license list

After adding a dependency, rebuild the bundled `THIRD-PARTY-LICENSES.txt`:

```bash
cargo install cargo-about --features cli
cargo about generate about.hbs -o THIRD-PARTY-LICENSES.txt
node ui/scripts/licenses.mjs >> THIRD-PARTY-LICENSES.txt
```

## Quality gates

Every milestone goes through two independent reviews (Claude `/code-review` and OpenAI
Codex) and the confirmed findings are fixed before merging.

## License

pictkura is released under the [MIT license](LICENSE). Copyright notices and license texts
for the third-party software it bundles and uses are collected in
[THIRD-PARTY-LICENSES.txt](THIRD-PARTY-LICENSES.txt).

The photographs in the screenshots are **CC0 / public domain** works from Wikimedia
Commons; the list is in [docs/images/SOURCES.tsv](docs/images/SOURCES.tsv). The photos in
the GIF at the top are CC0 works from Commons as well, taken from the demo library built
for the recording.
