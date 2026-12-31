<div align="center">

<img src="apps/desktop/assets/app-icon.png" width="112" alt="">

# Mihako

**English** · [简体中文](docs/README.zh-CN.md)

**Your personal anime library, from watchlist to playback.**

Watch local files, track shows or share a library across devices. Set up downloads and enable Watching automation to fetch new episodes as they appear.

[![Latest release](https://img.shields.io/github/v/release/qw0er/Mihako?style=flat-square&color=22283F)](https://github.com/qw0er/Mihako/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/qw0er/Mihako/total?style=flat-square&color=BA5720)](https://github.com/qw0er/Mihako/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/qw0er/Mihako/check.yml?branch=main&style=flat-square&label=CI)](https://github.com/qw0er/Mihako/actions/workflows/check.yml)
[![License](https://img.shields.io/badge/license-AGPL--3.0-22283F?style=flat-square)](LICENSE)

[**Get started**](#getting-started) ·
[Download desktop app](https://github.com/qw0er/Mihako/releases/latest) ·
[Self-host](#self-hosted-server) ·
[User guide](docs/guide/README.md) ·
[FAQ](#faq) ·
[Changelog](CHANGELOG.md)

Windows · macOS · Linux · Web · Docker

</div>

![Mihako library with anime posters and viewing progress](docs/screenshots/library.webp)

## Features

Finished episode 8 of *Bocchi the Rock!*? Once you connect your tracking account, configure subscriptions and set up qBittorrent, Mihako can follow your Watching list and import matching releases. Open the library and press **Play episode 9**.

- **Organize your collection.** Scan multiple folders, automatically identify shows
  and episodes, and review uncertain matches.
- **Choose your releases.** Set download preferences, pick individual episodes,
  or select the episodes you need from a season pack.
- **Watch with the built-in player.** Switch audio tracks, use styled ASS/SSA
  subtitles, jump to chapters, and resume where you left off.
- **Plan your week.** See what airs over the next 14 days in the
  [airing schedule](docs/guide/README.md#airing-schedule).
- **Watch across devices.** Connect desktop and web clients to the same server
  to share your library and playback history.

## Screenshots

| Check the next two weeks | Review your subscription |
| --- | --- |
| ![Upcoming episodes by date](docs/screenshots/airing-schedule.webp) | ![Bocchi the Rock! progress and subscription](docs/screenshots/anime-details.webp) |
| **Continue with episode 9** | **Choose audio and subtitles** |
| ![Eight episodes watched and episode nine ready](docs/screenshots/episodes.webp) | ![Seaside train demo in the built-in player](docs/screenshots/player.webp) |

Mobile previews · [Library](docs/screenshots/mobile-library.webp) · [Schedule](docs/screenshots/mobile-schedule.webp)

Airing times and viewing progress are illustrative. Mihako does not supply anime videos.

## Getting started

- **Watch on this computer.** [Download Desktop](#desktop-app) and add a folder of videos. No Docker required.
- **Watch on multiple devices.** [Deploy Mihako](#self-hosted-server) on a NAS or server to share your library and playback progress across computers, phones and tablets.

Already have a Mihako server? Open its address in a browser or [connect the desktop app](docs/guide/desktop.md#local-vs-external-server).

Automatic downloads require a release source and qBittorrent. You can [install qBittorrent and Jackett together](docs/guide/deployment.md#optional-services) when deploying your server.

| Platform | Architecture | Package or setup |
| --- | --- | --- |
| Windows | x64 | `.exe` |
| macOS | Apple silicon (arm64) | `.dmg` |
| Linux | x64 | `.AppImage`, `.deb` or `.rpm` |
| Self-hosted | Server | [Docker Compose](#self-hosted-server) or [Podman Quadlet](docs/guide/deployment.md#rootless-podman-quadlet) |

### Desktop app

Download the package for your platform from the [latest release](https://github.com/qw0er/Mihako/releases/latest).

Builds are unsigned, and the macOS build is not notarized.

1. Open Mihako. The app starts its own local server and signs you in.
2. Choose **Add folder** in the empty library or add folders under **Settings → Library → Resource directories**.
3. Open your library to start watching. In **Account** settings, enable local
   tracking or connect a tracking account.

Windows, macOS and AppImage builds include FFmpeg and FFprobe. DEB and RPM packages require them as system dependencies.
To connect to an existing server, see the [desktop guide](docs/guide/desktop.md#local-vs-external-server).

### Self-hosted server

This command starts only Web and Backend on `127.0.0.1:3000` with a managed media volume.
For a NAS, configure [network access](docs/guide/deployment.md#network-and-reverse-proxy) and use `--media` to [mount existing files](docs/guide/deployment.md#media-directories) before installing.
You need Docker with Compose v2 and Python 3.9+.

```sh
curl -fsSL https://raw.githubusercontent.com/qw0er/Mihako/main/scripts/install.pyz -o /tmp/mihako-install.pyz
python3 /tmp/mihako-install.pyz install --engine docker --deploy-dir "$HOME/mihako"
```

The installer prints the address and
management commands for the deployment. Read the initial password from the Backend
logs, then add your media and configure services in Settings.

For host media directories, rootless Podman Quadlet, optional qBittorrent and
Jackett services, or a backend-only deployment, see the
[deployment guide](docs/guide/deployment.md). From a source checkout, you can run
`python3 scripts/install.pyz install` instead.

## Integrations

| Service | What it does |
| --- | --- |
| AniList, Bangumi, MyAnimeList | Fetch metadata and sync viewing status and episode progress. |
| Jackett | Search configured indexers for releases. |
| qBittorrent | Download releases and let Mihako verify and import them. |

You can connect one tracking account at a time or keep your progress on your
own Mihako server with local tracking.

## FAQ

<details>
<summary>Do I need a separate server?</summary>

No. The desktop app starts a local server for you. Self-host if you want to
open the same library in a browser or on another computer.

</details>

<details>
<summary>Can I track my progress without an account?</summary>

Yes. Choose Local tracking in Account settings to keep your watchlist and
episode progress on your Mihako server without signing in to a tracking service.

</details>

<details>
<summary>Does Mihako provide anime?</summary>

Mihako comes without videos or a streaming catalog. Add your own files or
configure sources and a download client for releases you have permission to download.

</details>

<details>
<summary>Can I use my existing collection?</summary>

Yes. Add your folders as resource directories. Mihako scans them in place
and lets you review uncertain matches. For Docker, configure
[media directories](docs/guide/deployment.md#media-directories) during setup.

</details>

<details>
<summary>Can the desktop app connect to a self-hosted server?</summary>

Yes. Open **Settings → Desktop → Server connection**, choose **External server**,
and enter the server address and password. Use HTTPS outside trusted networks. [LAN device access](docs/guide/deployment.md#device-access-over-http) requires explicit server opt-in.
The desktop app and browser then share the same library and playback history.

</details>

## Documentation

- [User guide](docs/guide/README.md) · [Playback and compatibility](docs/guide/README.md#playback) · [Desktop settings](apps/desktop/README.md)
- [Server deployment](docs/guide/deployment.md) · [Configuration](docs/guide/operations.md) · [Backups](docs/guide/deployment.md#backup-and-recovery) · [Updates](docs/guide/deployment.md#updates)

## Contributing

Start with the [development guide](docs/development/README.md) to run Mihako
locally and check your changes. The [architecture overview](docs/development/architecture.md)
explains how the modules work together.

## License

[GNU Affero General Public License v3.0](LICENSE).
