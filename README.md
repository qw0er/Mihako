<div align="center">

<img src="apps/desktop/assets/app-icon.png" width="112" alt="">

# Anishelf

**English** · [简体中文](README.zh-CN.md)

**Your personal anime library, on autopilot.**

Automatically download new episodes, organize your collection, and sync your progress with AniList, Bangumi, or MyAnimeList.

[![Latest release](https://img.shields.io/github/v/release/qw0er/Anishelf?style=flat-square&color=22283F)](https://github.com/qw0er/Anishelf/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/qw0er/Anishelf/total?style=flat-square&color=BA5720)](https://github.com/qw0er/Anishelf/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/qw0er/Anishelf/check.yml?branch=main&style=flat-square&label=CI)](https://github.com/qw0er/Anishelf/actions/workflows/check.yml)
[![License](https://img.shields.io/badge/license-AGPL--3.0-22283F?style=flat-square)](LICENSE)

[**Download desktop app**](https://github.com/qw0er/Anishelf/releases/latest) ·
[Self-host](#self-hosted-server) ·
[User guide](docs/guide/README.md) ·
[FAQ](#faq) ·
[Changelog](CHANGELOG.md)

Windows · macOS · Linux · Web · Docker

</div>

![Anishelf library with anime posters and viewing progress](docs/screenshots/library.webp)

## Features

Follow a show from its first broadcast to the season finale. Anishelf can turn
your Watching list into subscriptions, download new episodes as they appear,
and import them into your library. When you finish an episode, sync your progress
with your tracking account.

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

| Anime details | Player |
| --- | --- |
| ![Anime details with AniList progress and automatic subscription](docs/screenshots/anime-details.webp) | ![Playback controls and chapter markers](docs/screenshots/player.webp) |
| **Airing schedule** | **Episodes and versions** |
| ![Upcoming episodes by day](docs/screenshots/airing-schedule.webp) | ![Watched episodes and the next episode to play](docs/screenshots/episodes.webp) |

## Getting started

Choose a package from the [latest release](https://github.com/qw0er/Anishelf/releases/latest)
or deploy a server to share a library across devices.

| Platform | Architecture | Package or setup |
| --- | --- | --- |
| Windows | x64 | `.exe` |
| macOS | Apple silicon (arm64) | `.dmg` |
| Linux | x64 | `.AppImage`, `.deb` or `.rpm` |
| Self-hosted | Server | [Docker Compose](#self-hosted-server) or [Podman Quadlet](docs/guide/deployment.md#rootless-podman-quadlet) |

### Desktop app


Builds are unsigned, and the macOS build is not notarized.

1. Open Anishelf. The app starts its own local server and signs you in.
2. Add your folders under **Settings → Library → Resource directories**.
3. Open your library to start watching. In **Account** settings, enable local
   tracking or connect a tracking account.

Install FFmpeg and FFprobe separately for media probing and transcoding.
To connect to an existing server, see the [desktop guide](apps/desktop/README.md).

### Self-hosted server

Install Docker with Compose v2, then run the deployment CLI (Python 3.9+ required):

```sh
curl -fsSL https://raw.githubusercontent.com/qw0er/Anishelf/main/scripts/install.pyz -o /tmp/anishelf-install.pyz
python3 /tmp/anishelf-install.pyz install --engine docker --deploy-dir "$HOME/anishelf"
```

The installer uses a managed media volume by default. It prints the address and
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
| qBittorrent | Download releases and let Anishelf verify and import them. |

You can connect one tracking account at a time or keep your progress on your
own Anishelf server with local tracking.

## FAQ

<details>
<summary>Do I need a separate server?</summary>

No. The desktop app starts a local server for you. Self-host if you want to
open the same library in a browser or on another computer.

</details>

<details>
<summary>Can I track my progress without an account?</summary>

Yes. Choose Local tracking in Account settings to keep your watchlist and
episode progress on your Anishelf server without signing in to a tracking service.

</details>

<details>
<summary>Does Anishelf provide anime?</summary>

Anishelf comes without videos or a streaming catalog. Add your own files or
configure sources and a download client for releases you have permission to download.

</details>

<details>
<summary>Can I use my existing collection?</summary>

Yes. Add your folders as resource directories. Anishelf scans them in place
and lets you review uncertain matches. For Docker, configure
[media directories](docs/guide/deployment.md#media-directories) during setup.

</details>

<details>
<summary>Can the desktop app connect to a self-hosted server?</summary>

Yes. Open **Settings → Desktop → Server connection**, choose **External server**,
and enter the server address and password. Remote connections require HTTPS.
The desktop app and browser then share the same library and playback history.

</details>

## Documentation

- [User guide](docs/guide/README.md) · [Playback and compatibility](docs/guide/README.md#playback) · [Desktop settings](apps/desktop/README.md)
- [Server deployment](docs/guide/deployment.md) · [Configuration](docs/guide/operations.md) · [Backups](docs/guide/deployment.md#backup-and-recovery) · [Updates](docs/guide/deployment.md#updates)

## Contributing

Start with the [development guide](docs/development/README.md) to run Anishelf
locally and check your changes. The [architecture overview](docs/development/architecture.md)
explains how the modules work together.

## License

[GNU Affero General Public License v3.0](LICENSE).
