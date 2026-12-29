# Using Mihako

Mihako is a self-hosted anime library and watch tracker. Run it as a standalone desktop app with its own built-in server, or deploy a shared server with Docker Compose or rootless Podman Quadlet.

| Task | Guide |
| --- | --- |
| Install and configure the desktop app (offline cache, tray, external server) | [Desktop app](desktop.md) |
| Deploy, maintain, update or uninstall | [Deployment](deployment.md) |
| Configure paths, preparation, logs and startup options | [Configuration](operations.md) |
| Connect Jackett and order sites | [Jackett setup](jackett-setup.md) |
| Subscribe, enable Watching or recover downloads | [Subscriptions and Watching](watching-automation.md) |
| Set release preferences | [Acquisition profiles](acquisition-profiles.md) |
| Customize preparation output | [Transcode profiles](transcode-profiles.md) |
| Play files and select subtitles | [Playback](#playback) |
| Install Mihako on a phone or tablet (PWA) | [Mobile and PWA](#mobile-and-pwa) |
| Browse anime beyond your library | [Discover](#discover) |
| Browse upcoming broadcasts | [Airing schedule](#airing-schedule) |
| Configure Web URL templates and desktop command players | [External players](external-players.md) |

## First use

| Step | Action |
| --- | --- |
| 1. Sign in | **Desktop:** signs you in automatically. **Self-hosted:** read the initial password from Backend logs |
| 2. Add media | Configure resource directories in **Settings → Library**. Desktop offers a system folder picker; containers initially use `/data/media` |
| 3. Review Library | Browse posters/files and resolve uncertain matches in Review |
| 4. Set up tracking (optional) | In Account settings, choose Local or connect a cloud tracking account. See [Tracking](#tracking). |
| 5. Add downloads | Configure Sources, qBittorrent and a validated destination; Subscribe on a work |
| 6. Follow progress | Use Activity/Diagnostics; manage transfers in qBittorrent WebUI |

You can browse local library works without setting up tracking. Watching automation is
optional and off by default. Viewing progress and download state are independent.
See [Development](../development/README.md) for contributor
work, [Requirements](../requirements.md) for scope and [History](../history.md) for
completed iterations.

## Library actions

Right-click a Library poster to open its actions. On supported rows in episode
lists, Files, Subscriptions, Prepared copies and desktop offline cache, use
right-click, **Shift+F10**, or the **Context Menu** key. Where a row menu button
is shown, it opens the same actions. Library posters also show a playback
shortcut when a saved position can be resumed or rewatched.

Anime details show episode titles when metadata is available for a matching
regular episode, including aired episodes without local files. For AniList
works, Mihako can use Bangumi titles after verifying the work and episode
numbering. Custom episode labels take priority.

Choose AniList, Bangumi or MyAnimeList as the default metadata source in
**Settings → Library**. Automatic identification searches the selected default.
MyAnimeList metadata comes from Tenrai by default and is available without
signing in to MyAnimeList. Choose your tracking service separately in Account
settings. Title display preference (original, Chinese, English, or romaji) can
be configured globally, independently of the interface language.

## Navigation

Use **Browse** to open Library, Discover, History and Schedule. On narrow
screens, open **Manage** to reach Playback history, Subscriptions, Files,
Review and Prepared copies. Desktop offline cache appears there when available.
On wider screens, open Files for prepared copies and offline cache.
Subscriptions, Files and Review are available from the main navigation.

## Discover

Open **Discover** to browse anime beyond your local library using external
metadata. The source defaults to your configured metadata provider and can be
switched in Filters for the current view. Presets cover this season, next
season, popular, top-rated and all anime (plus trending on AniList). Search and
filter by year, season, ordering, genres or tags, and format where supported.
Browsing does not add works to your library, start tracking, create
subscriptions or start downloads; open a card to manage those actions on the
detail page. When a provider does not report a total page count, you can still
jump directly to any page you have already visited.

## Mobile and PWA

The Mihako web app can be installed as a Progressive Web App (PWA) on phones
and tablets. Serve your self-hosted server over **HTTPS** so browsers can
register the service worker and offer installation; see
[Deployment](deployment.md).

- **iOS / iPadOS (Safari):** Open your Mihako URL, tap **Share**, then choose
  **Add to Home Screen**.
- **Android (Chrome / Edge):** Open your Mihako URL and choose **Install app**
  (or **Add to Home screen**) from the browser menu.

Once installed, Mihako opens in a standalone window with safe-area support,
adaptive theme colors, a bottom navigation bar (**Library**, **Discover**,
**Schedule**, **Manage**), bottom sheets for filters and media options, and
full-width playback. You can also hand playback off to mobile players such as
Infuse, Outplayer, VLC, mpv-android, or MX Player using
[External players](external-players.md).

The PWA service worker caches the web app shell and player bundle for faster
startup and automatic updates—it does **not** cache video files. Offline video
caching is supported in the
[Desktop app](desktop.md#offline-cache-and-downloads).

## Airing schedule

Open **Schedule** to see broadcasts for the next 14 days, starting today in
your local time zone. The schedule includes works in Watching or Rewatching.
Select a broadcast to open its work details. A play button appears when the
matching local episode is available.

Use the refresh button to request updated times. Broadcasts whose scheduled
time has passed can appear under **Awaiting confirmation** until the provider
confirms them. Cached or partially refreshed times may be outdated. Local
tracking uses cached metadata. Mihako does not have precise broadcast times
for MyAnimeList works.

## Review

When automatic identification cannot match a file with high confidence, it waits
in **Needs review** instead of being mislabeled. Open an item to confirm the
matching anime and episode, or reject it. The **Associated** and **Rejected**
lists show available resources by default. Turn on **Show unavailable items**
in either list to inspect past decisions for resources whose files are
currently unavailable.

## Playback

Mihako uses libmedia-react-player on Web and desktop. It includes a
WebAssembly SIMD software decoding fallback for codecs such as H.264, HEVC
and AV1. Playback depends on the file's container and codec profile, the
browser or desktop runtime, and the device.

Use the player settings to select an audio track, select a subtitle track or
adjust subtitle timing. Open the time display when it shows a chevron to jump
to a chapter. The player can render styled ASS/SSA with fonts attached to the
selected Matroska file and embedded PGS, VobSub and DVB bitmap subtitles.
Matching SRT, WebVTT, ASS and SSA sidecars are also available and load
alongside video preparation without restarting playback. If styled rendering
fails, playback continues with basic subtitles for that track.

Use **Settings → Skip interval** in the player to choose 5, 10, 15, or 30
seconds for the skip buttons and arrow keys. Mihako remembers your skip
interval, volume, audio track selection (including Off), and per-resource
subtitle delay in the current browser or desktop profile. In the desktop app,
streamed and cached offline videos share these preferences.

In supported browsers, system media controls show the current video title and
artwork. They can play, pause, or seek when the browser and operating system
expose those actions.

Playback prefers a ready prepared copy for the current file and uses the original
when no suitable copy is available. Use **Playback options → Playback version** to
choose a specific version or [prepare a compatible copy](manual-preparation.md)
from **Playback options**. You can also [open the original in an external player](external-players.md).
In the desktop app, **Download video** saves the original and shows progress in
the playback menu. You can also cache episodes or videos for offline playback;
see [Desktop app](desktop.md#offline-cache-and-downloads).

In **History**, choose **Resume** to continue from a saved position or
**Rewatch** to start a completed video from the beginning. Use the page controls
to browse older entries. Each page shows up to 20 available entries, with the
most recently viewed first. The server keeps saved positions for the 10,000 most
recently viewed sources across all library roots.

**Continue Watching** shows unfinished videos with a saved position. The Library
resume shortcut appears when your most recent playback record can be resumed.

## Tracking

In **Settings → Account → Tracking service**, select **Local** and choose
**Use local tracking**. Local tracks all works on the Mihako server without a
third-party account. Use **Edit progress** on a work to set its status and the
number of episodes watched. You can mark an episode watched from the player.
When you finish an untracked work's first eligible episode, review the prompt
to choose whether to start tracking it.

For AniList or Bangumi, paste the access token and connect. For MyAnimeList,
follow the [personal app setup](operations.md#myanimelist) and authorize in your
browser. MyAnimeList metadata and local tracking require no registration.

While Local is active,
the saved cloud connection is suspended. Select it and choose **Resume** to
use it again. Both services keep their own records. Cloud Watching automation
pauses while Local is active. To resume it, confirm the Watching setup after
returning to a cloud service.

### Bangumi viewing progress

Set Bangumi as the default metadata source in Library settings, then create a
[personal access token](https://next.bgm.tv/demo/access-token) and connect it in
Account settings. The existing account stays active until a replacement is confirmed
or the account is disconnected.

Use Bangumi work associations for playback updates. Automatic tracking advances
to the next main episode when the watched episodes form a continuous sequence.
A confirmed manual progress edit sets the main-episode range and clears watched
marks beyond it. Special episodes keep their existing marks.
