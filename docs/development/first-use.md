# Installation and first use

This audit follows new users from the download page to their first successful
playback, tracking update or subscription. The changes below are proposals.
Priorities reflect how directly an issue blocks that goal.

The baseline is commit `603bbd00`. The audit covered the website, guides,
client and server code, and installer output from `--generate-only` for default
Compose, Compose with host media and both optional services, rootless Quadlet,
and Backend-only Compose. It did not exercise published installers, start
containers, contact live providers or measure user completion rates.

## Choosing a path

The [website](../../apps/website/src/data/site.ts) and
[README](../../README.md) lead with installation options. Someone interested in
automatic downloads can easily choose Desktop before learning that they need
additional services. Offer a goal selector in both English and Chinese. Keep
the advanced guides available from each relevant choice.

| User goal | Recommended starting point | First success |
| --- | --- | --- |
| Watch files on this computer | [Standalone Desktop](../guide/desktop.md) | Play a file from a chosen folder without creating an account |
| Track shows without files | Discover and [Local tracking](../guide/README.md#tracking) | Save a status and episode count without setting up storage |
| Sync progress with a provider | Account settings and provider-specific instructions | Verify the intended work and its progress on the connected service |
| Use an existing server | Browser or Desktop external connection | See the existing library and resume a known episode |
| Watch on a phone or tablet | [Web and PWA](../guide/README.md#mobile-and-pwa) | Open the HTTPS site, sign in and play an episode |
| Share a NAS library | [Compose with host media](../guide/deployment.md#media-directories) | Reach Web from the intended device and find a known file |
| Start downloading from scratch | Compose with bundled qBittorrent and Jackett | Confirm readiness and subscribe to one work |
| Reuse existing download services | External connections and a validated destination | Import a completed download into the expected directory |
| Automate a Watching list | Working acquisition setup plus cloud tracking | Preview and confirm the intended works and starting episodes |
| Manage services directly | [Manual Compose, Quadlet or source installation](../guide/deployment.md) | Verify Backend health and connect the intended client |

## P0 — Reach the first useful action

### Show the right action in an empty library

[Library filters](../../packages/client-ui/src/features/anime/library/api.ts)
default to `all`. The [library view](../../packages/client-ui/src/features/anime/library/components/anime-library.tsx)
only shows the directory setup and first scan prompts outside that scope.
An empty default library can therefore send a new user to Files and then
Settings before they can choose a folder.

Select the empty state using the actual library and scan state. Preserve
existing results in All, including tracked shows without files.

| State | Proposed action |
| --- | --- |
| No directories and no works | Offer Add folder and Discover. On standalone Desktop, open the native picker directly |
| Remote server without directories | Open server directory settings and explain which filesystem the path refers to |
| Directory configured, scan pending or active | Offer the first scan or show progress. Avoid starting a duplicate scan |
| Scan found no files | Show the scanned path and offer to check directory access or container mounts |
| Files exist without identified works | Offer playback through Files and matching through Review |
| Filters hide results | Offer to clear filters |

**Acceptance.** Test fresh Desktop and Web profiles, both scopes, a tracking-only
library and an empty filtered result. Selecting and saving a local folder
starts scanning. A user can play a file even if identification needs review.
Cancelling the picker leaves the existing configuration intact.

### Make the first deployment fit the host

The default CLI command binds to `127.0.0.1:3000`, uses a managed media volume
and starts Backend and Web only. A NAS user following it from another device
can encounter two independent failures. The browser cannot reach the host,
and entering a host path in Settings cannot create a container mount.

Offer a command generator backed by the existing [installer options](../../scripts/installer/mihako_install/cli.py).
Keep local-only access as the default. Ask where the client runs, whether files
already exist, and which optional services to include. Show the resulting
listener, host-to-container paths and services before copying the command.
Explain that a public origin alone does not configure TLS.

For example, a host directory supplied as `--media /srv/anime` appears as
`/data/media` in Backend. Show this mapping again after installation, alongside
the health check, initial password log command and first sign-in steps.
For existing deployments, link to [reconfiguration](../guide/deployment.md#managing-installer-deployments)
and explain that switching mounts does not move existing files.

**Acceptance.** Generate and inspect local, NAS, bundled and Backend-only
configurations, including a path with spaces. Verify shell quoting and
explicit network exposure. In a running NAS test, sign in from the selected
device and play a known host file without editing Compose or remounting it.
Backend-only instructions should lead to a client and omit browser UI steps.

### Show download readiness before enabling automation

Users must currently reconcile information across Downloads, Account,
service dashboards and diagnostics. A successful API connection alone cannot
establish whether a completed file will be accessible.

Build one checklist from existing service state. Show which steps completed
automatically, which are pending, and which failed. Each failure should link
to the relevant setting and offer a retry where supported.

| Check | Evidence and recovery |
| --- | --- |
| Storage | Show the selected root and whether Backend can access the destination |
| Downloader | Show connection status. Offer credential checks for an external client |
| Destination | Use the [destination validation result](../../apps/server/src/modules/acquisition/downloads/application/destination.ts). Show pending retries for bundled setup |
| Sources | Distinguish a connected [Jackett](../guide/jackett-setup.md) from usable sites. Offer site selection, a diagnostic search or the relevant RSS setup |
| Manual subscription | Show the selected work, starting episode and release profile. Allow saving intent when no release matches |
| Watching automation | Check the active cloud account, preview the affected works and destination, then require explicit confirmation |

Fresh bundled deployments can import credentials, initialize the download
destination and attempt to add Nyaa.si once. Report actual outcomes. Preserve
existing service choices, intentional disconnections and removed sites.

**Acceptance.** Test a fresh bundled stack, a delayed initializer, an unavailable
site, invalid credentials and a mismatched destination. Distinguish a successful
search with no matches from a failed search. Manual subscriptions work without
cloud tracking. Opening the checklist or preview creates no downloads. Preserve
the [Watching confirmation rules](../guide/watching-automation.md#setup).

## P1 — Reduce setup decisions and recovery work

### Offer skippable first-use choices

A Desktop user with an existing server initially sees a separate local library.
A tracking-only user can mistake an empty library for a storage requirement.

Offer Add local files, Track shows, Set up downloads and, on Desktop, Connect
to an existing server. Reuse existing settings and allow reopening the choices
after dismissal. Explain when a choice applies to a shared server.

**Acceptance.** Skip setup and browse Discover. Connect to an existing server
without adding a local folder. Explain HTTPS, loopback HTTP and opt-in LAN HTTP before
submission, and preserve the option to return to the local server after failure.

### Explain metadata, tracking and subscriptions at the decision point

Choosing a metadata provider affects identification. Connecting a tracker
controls progress synchronization. Marking a show as Watching only triggers
automatic acquisition when the corresponding automation is enabled.

Show the default metadata provider before the first scan. When connecting a
tracker, explain relevant work associations and the effect of switching to
Local on cloud automation. Link directly to token instructions for AniList
and Bangumi and to [MyAnimeList application setup](../guide/operations.md#myanimelist).
Keep registration out of metadata browsing and local tracking.

**Acceptance.** Save local progress without files or credentials. Verify that
changing accounts does not silently reidentify existing works or enable
downloads. Show how to resume cloud automation after using Local.

### Diagnose external service paths

A single directory may appear as `/volume1/anime` on the NAS, `/downloads/anime`
in qBittorrent and `/data/media` in Backend. Users also need to know that
`localhost` inside a container refers to that container.

Display downloader and Backend paths together. Test API reachability separately
from file visibility and destination validation. Explain incomplete-directory
and Web API requirements when season-pack selection is unavailable.

**Acceptance.** Reproduce a working API connection with an inaccessible
completed path. Identify the failing path, correct the mapping, revalidate
and verify import using a controlled test file.

## P2 — Platform and advanced setup

| Problem | Proposed improvement and verification |
| --- | --- |
| Unsigned builds, macOS notarization and architecture limits | Show supported packages before download. Evaluate signing and notarization. Test clean Windows x64 and Apple silicon installs |
| Media tool availability varies by package | Verify bundled FFmpeg and FFprobe on Windows, macOS and AppImage, executable permissions on AppImage, and dependency resolution on DEB and RPM. Check published assets separately from the source baseline |
| Personal MyAnimeList app registration and callback selection | Explain the correct callback for each client and evaluate shared OAuth registration feasibility. Test automatic and manual returns |
| Mobile installation depends on HTTPS | Separate joining an existing site from provisioning TLS and trusted proxies. Test browser playback and home-screen installation on iOS and Android |
| Advanced deployment choices obscure the common path | Keep manual Compose, rootless Quadlet, source and API-only procedures in the deployment guide. Verify service-user access, startup persistence and client reachability for each applicable route |

## Validation plan

Start each route with a clean profile or isolated deployment and a known test
file where applicable. Record the first successful action, unexpected trips
to Settings or external documentation, any configuration repeated after
installation, and the recovery step for each failure. Repeat with an existing
library to check that setup prompts do not displace useful content. Compare
results with the baseline before claiming a reduction in setup effort.
