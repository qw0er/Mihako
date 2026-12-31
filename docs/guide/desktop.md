# Desktop App

The Mihako desktop app runs with a bundled local server and signs you in automatically—no separate Node.js or Docker installation is required. You can also connect it to an existing self-hosted Mihako server to share your library and playback history across devices.

## Installing

Download the installer from [GitHub Releases](https://github.com/qw0er/Mihako/releases/latest) matching your platform and architecture (`mihako-desktop-<version>-<architecture>.<extension>`):

| Platform | Architecture | Installer |
| --- | --- | --- |
| Windows | x64 | `.exe` (NSIS installer) |
| macOS | Apple silicon (`arm64`) | `.dmg` (drag Mihako to Applications) |
| Linux | x64 | `.AppImage`, `.deb`, or `.rpm` |

On Linux, make the `.AppImage` executable before launching it. Builds are unsigned and the macOS app is not notarized.

Start with a fresh profile and server data directory. Earlier database formats cannot be opened in place.

Windows, macOS and AppImage builds include **FFmpeg** and **FFprobe**. Install DEB and RPM packages using a package manager to resolve the required system tools. To override either executable, set `MIHAKO_FFMPEG_PATH` and `MIHAKO_FFPROBE_PATH` to their absolute paths in the desktop application's environment and restart Mihako.

## Watch local files

1. Open Mihako. Desktop signs you in automatically.
2. Choose **Add folder** in the empty Library. Selecting a folder saves it and
   starts a scan. To add more folders, go to **Settings → Library → Resource
   directories**, choose directories and save.
3. Open **Files** and select a video to play. You can do this before Mihako
   identifies the show. Use [Review](README.md#review) to fix uncertain matches.

If Files is empty, check that the selected folder contains videos and that
Mihako can read it. If Files shows videos but Library looks empty, clear
the library filters and check Review.

## Local vs external server

To connect to a self-hosted server, open **Settings → Desktop → Server connection**, choose **External server**, and enter the server address and password:

- Prefer **HTTPS**. Direct loopback HTTP works with `localhost`, `127.0.0.1` and `[::1]`. Other HTTP addresses require [server permission](deployment.md#device-access-over-http).
- Desktop warns about unencrypted credentials. Private IPv4 and IPv6 unique-local addresses need no additional confirmation. For other addresses, including hostnames and shared VPN addresses, verify the address before accepting the warning. Desktop remembers approval for the exact origin (scheme, host and port) after a successful sign-in.
- Enter an origin only—without a path, query string, fragment, or embedded credentials.
- External servers use a text field for resource directories because those paths refer to the server machine.

At startup, the app allows up to 10 seconds per attempt to verify your session and retries up to twice on timeout or temporary connection errors. If the external server is still unavailable, the error screen lets you retry, switch back to the local backend, or open the offline cache.

The desktop profile is stored in the `desktop` subdirectory of your platform's user data directory for `mihako` (on Linux this defaults to `~/.local/share/mihako/desktop` and respects `XDG_DATA_HOME`). The bundled backend keeps its database, settings, and logs in `backend/`.

## Offline cache and downloads

Choose **Cache episode** or **Cache video** from a media action menu to keep a local copy on your computer. Open **Files → Offline cache** to monitor progress, retry interrupted transfers, play cached videos, and remove copies to free disk space. The login and connection error screens also link directly to the offline cache.

- Original video files, supported external subtitles, and the SQLite index are stored in the `offline-cache/` subdirectory of your desktop profile.
- Cached videos stay playable after a server switch or sign-out, and the offline player remembers its playback position locally.
- Interrupted transfers can be restarted while their source server is connected.

To save a standalone file outside the cache, choose **Download video** in the playback menu and pick a destination. The menu shows progress, and notifications provide **Show in folder** on success or **Retry** on failure.

## Window, tray, and startup

Configure desktop integration under **Settings → Desktop**:

- **Window and tray:** Enable **Keep running after closing the window** to hide the window while keeping Mihako and its bundled backend running (on by default on macOS, off on Windows and Linux). You can also enable **Show the tray icon** independently for quick shortcuts to **Library**, **History**, **Offline Cache**, **Review** (with pending count), and **Subscriptions**. On Linux, tray visibility depends on the desktop environment.
- **Startup:** In packaged builds, enable **Launch Mihako when you sign in to your computer** and optionally **Hide the window when launching at sign-in**. Windows and macOS use the system login item; Linux writes an XDG autostart entry to `$XDG_CONFIG_HOME/autostart/app.mihako.desktop.desktop`.
- **macOS menu bar:** Includes **About Mihako**, **Check for Updates…**, **Settings…** (`Cmd+,`), **Go** navigation shortcuts (`Cmd+[` / `Cmd+]` and `Cmd+1` through `Cmd+6`), **Window → Show Main Window**, and links under **Help**. The menu bar, Dock menu, and tray follow your in-app language setting.
- **Window state & power:** Window size, position, maximized state, and fullscreen state are saved in `window-state.json`. During built-in playback (including offline playback), Mihako keeps the display and system awake. On sleep or supported lock events, playback pauses and saves its position; on wake, the app revalidates the session and refreshes subscription and download status.
- **System media controls:** Show title and artwork during streaming and offline playback, and allow pausing or resuming even when the window is hidden. Active downloads and offline cache transfers also report aggregate progress on the taskbar.

## External players

The desktop app launches external players as **command players** without requiring a URL protocol handler. Built-in players detected on `PATH` or in common installation locations appear directly in the playback menu. Custom players take an executable name or path plus one argument per line, stored on this computer. Mihako asks for confirmation before every launch and starts the process detached without a shell. See [External players](external-players.md) for configuration details.

## Linux hardware decoding

On Linux, Mihako enables Chromium's `VaapiOnNvidiaGPUs` feature by default. Hardware decoding depends on your driver and media format. To disable it, launch Mihako with:

```sh
--disable-features=VaapiOnNvidiaGPUs
```
