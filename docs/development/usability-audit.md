# New user experience and usability audit

Mihako 4.2.1 at `c03d1496` makes it easy to watch a file that is already on
the computer. The hardest task is starting with an empty library and getting
the first scheduled download to appear as a playable episode. For NAS owners,
the main risks are choosing an inaccessible address and mounting the wrong folder.

This review separates observed behavior from proposed changes. The scores are
reviewer estimates on a ten-point scale, with ten meaning easiest. They have
not been validated in a study with new users. See the [user guide](../guide/README.md)
for current instructions and [validation](#validation) for test coverage.

## Who can get started easily?

| Scenario | Ease | Main obstacle |
| --- | ---: | --- |
| Desktop with existing videos | 8.5 | Installer trust and unmatched files |
| Desktop without videos | 5 | Finding a way to obtain a playable episode |
| Desktop joining an existing server | 8 | Server address and HTTP restrictions |
| Server operator familiar with Docker | 8 | Mounts, permissions and initial password |
| First-time NAS operator | 6 | Shell commands, container paths and network access |
| Phone or tablet | 7.5 | HTTPS, app installation and secondary actions |
| Automatic downloads | 4.5 | Connecting services, mapping paths and selecting releases |
| Using the full feature set | 5.5 | Understanding dependencies across settings and pages |

## Desktop and the empty library

[Desktop](../guide/desktop.md) starts its bundled server and signs in locally.
Adding a folder from the empty library saves it and starts a scan. Files can play
before identification finishes. Scan diagnostics distinguish empty folders from
missing mounts and offer a recheck. Preserve this short route to playback.

Keep first launch focused on playback. Cloud services remain the primary
tracking option. Users can explicitly select Local in Account settings.

A user without files can browse Discover, open a work, try to subscribe and land
in download settings with no destination. Explain early that Discover supplies
metadata and Mihako does not supply videos. Offer four optional starting actions
without forcing a setup tour.

| Starting action | Where it should lead |
| --- | --- |
| Add local videos | Open the folder picker, scan and show playable files |
| Discover anime | Browse titles and start a watchlist without downloading |
| Set up downloads | Explain prerequisites and guide the first subscription |
| Connect to a server | Enter the server address and password, with a way back |

Retain the existing folder, Discover and server connection shortcuts where
available. In a browser or remote session, explain whose filesystem is being
edited. After a scan, show counts for videos found, matched and awaiting review.
Offer Library, Review and Files directly. Label Review with its purpose, such as
“Match unidentified videos”.

## Self-hosting and administration

The [deployment guide](../guide/deployment.md) and [command generator](../../apps/website/src/InstallCommand.astro)
cover Docker Compose, rootless Podman Quadlet, multiple folders, optional
services, ports and backend-only operation. The generator shows mappings, a
password lookup command and a login address. Its defaults use a managed volume
and `127.0.0.1:3000`. A NAS owner accepting both defaults cannot reach that
listener from another computer or see an existing collection.

Offer explicit presets while retaining advanced controls.

| User goal | Suggested choices and checks |
| --- | --- |
| Try on this computer | Keep loopback and a managed volume |
| Share a home NAS | Ask for the LAN address and existing folder, explain HTTP exposure and test from a second device |
| Use a public hostname | Ask for the HTTPS origin and explain the separate reverse proxy configuration |
| Add automatic downloads | Offer qBittorrent and Jackett alongside the selected access and storage settings |

Show what each process sees. For example, one host folder at
`/volume1/Anime` might appear as `/data/media` in Mihako and
`/downloads/anime` in an external qBittorrent container. Entering the NAS
path in Settings cannot create a container mount. Offer a directory picker
limited to available server roots, with readable, writable and free-space
indicators. Explain which operations need write access.

After startup, check backend readiness and report the address, mounted folders,
service checks and password retrieval step. Distinguish a successful start
command from a healthy service. Finish with a second-device sign-in and playback
of a known file. Link a proposed server status page to [operations](../guide/operations.md)
and deployment instructions for updates, backup and restore, password recovery,
port changes, new mounts, optional services and logs.

## Everyday tasks

### Organizing and discovering anime

| Task | Ease | Observation or recommendation |
| --- | ---: | --- |
| Add a folder | 9 | Keep the direct empty-library action |
| Manage multiple folders | 7 | Make the separate Add and Save steps clear |
| Identify works automatically | 8 | Show scan results and explain uncertain matches |
| Play an unidentified file | 9 | Keep Files available during identification |
| Correct a work match | 7 | Explain pending, associated and rejected resources |
| Correct episode numbers | 6 | Show the filename, work and resulting episode together |
| Search and Discover | 8 | Keep presets and filters, clarify local availability |
| Change metadata source | 6 | Explain that identification and tracking can use different providers |
| Move or delete files | 7 | Expose the context menu through a visible action on touch devices |

A Discover result, local file, tracked work and subscription can refer to the
same anime. Work details should answer four questions at a glance. Can I play
it now? Which episodes have downloaded? Where did I stop? When does it air next?
Offer the appropriate action for each state.

### Playback and storage

| Task | Ease | Observation or recommendation |
| --- | ---: | --- |
| Play, resume, view history or advance to the next episode | 9 | Preserve poster shortcuts and explicit next-episode playback |
| Select audio, embedded subtitles or sidecar subtitles | 8 | Explain when a selected track needs preparation |
| Use an external player | 7 | Retain desktop detection and explain browser setup |
| Cache offline or save a video | 7 | Explain where each copy goes and how to remove it |
| Prepare a compatible version | 5 | Offer preparation at the point of playback failure |
| Edit encoding profiles | 4 | Keep codec details and YAML under advanced settings |

Explain that Desktop offline cache works inside Mihako without the server,
Download video saves a standalone file, and [pre-transcoding](../guide/manual-preparation.md)
creates a reusable server copy. When compatibility prevents playback, offer
preparation and an [external player](../guide/external-players.md) where supported.
Show expected storage use when available, explain that preparation takes time,
and link to progress, retry and cleanup.

### Tracking and the schedule

A fresh Chinese session prompted the user to connect a tracking service.
Account settings initially showed AniList and an access token field. Selecting
Local and confirming enabled the schedule without a cloud account. The schedule
then explained that Watching entries are needed and cached times may change.
The subscription page still named AniList after switching to Local.

Keep cloud tracking first and preserve the Watching default. Proposed changes
focus on the information shown at each step.

- Explain that playback positions and history are saved automatically. Tracking
  manages list status and cumulative episode counts. Metadata identifies works.
- Keep cloud connection as the primary schedule action when disconnected.
  Mention Local as an optional account setting. Explain that switching to
  Local pauses cloud Watching automation.
- Use the active provider name or neutral wording for automation and progress.
  Explain which features require a cloud account.
- When Watching hides existing works, show the active filter and offer the
  existing reset action. Keep this state distinct from an empty library.

### Subscriptions and automatic downloads

[Manual subscriptions](../guide/watching-automation.md) can use RSS without
Jackett or a cloud account. Searching configured sites requires [Jackett](../guide/jackett-setup.md).
Creating subscriptions from the cloud Watching list additionally requires a
connected account, a starting policy, a preview and confirmation. Explain these
choices before asking for credentials.

The [empty subscription list](../../packages/client-ui/src/features/acquisition/subscriptions/subscriptions-page.tsx)
links “Browse works” to the library. With no files, this leads back to an empty
page. Offer Discover directly and retain a separate library route.

Build on the existing download readiness checks with a guided setup.

1. **Choose storage.** Select a resource root and check access.
2. **Connect qBittorrent.** Detect a bundled service or explain how to connect
   an existing WebUI. Save and test reachability. Validate the completed path
   against the selected root and explain the separate incomplete directory.
3. **Choose a source.** For RSS, continue to the work and request the feed there.
   For Jackett, load, select and order sites, then run a diagnostic title search.
4. **Choose preferences.** Reuse existing built-in profiles and keep their
   wait times and fallback rules available. Keep [custom profiles](../guide/acquisition-profiles.md)
   under advanced settings.
5. **Review and finish.** Show saved settings, verified checks and outstanding
   steps separately. Return to the original work or Discover. Explain when
   saving enables downloads and offer cloud automation separately.

A successful API test cannot prove that both services see the same files.
Follow the first authorized download through completion, import and playback.
Distinguish waiting for a preferred release, no search results, failed transfers
and failed imports. Link to the relevant diagnostic or retry action.

### Mobile and settings

Keep the mobile bottom navigation and Manage page. Make secondary actions
visible without a right-click.

| Settings area | Show first | Keep available in advanced controls |
| --- | --- | --- |
| Library | Folders, language, scanning | Metadata and matching options |
| Playback | Playback choices and external players | Encoding details and custom profiles |
| Downloads | Guided setup, readiness and preferences | Manual path mapping, diagnostics and YAML |
| Account | Cloud connection and optional Local tracking | Provider credentials and OAuth setup |
| Server (proposed) | Health, version and storage | Logs, diagnostics and maintenance guides |

## P0 implementation notes

The observations above describe the audited version. The first implementation
keeps cloud tracking first and Watching selected by default.

- Empty libraries offer Discover and download setup alongside the existing
  folder and server actions. Unavailable mounts retain their recovery actions.
- Empty subscriptions lead to Discover, with Library as a secondary choice.
  Watching automation uses provider-neutral wording.
- Library links directly to Account. The interface explains playback history,
  tracking and metadata. Schedule explains how to add a Watching entry.
- If Watching alone hides every result, Library shows the number of hidden
  titles and offers to show all statuses in the same scope.
- The Files root shows the last scan's video count and warning count. Once
  identification finishes, links show current available confirmed and pending
  files. Rejected files are excluded from both counts. A warning can concern
  a directory, so the warning count does not represent failed videos.

## Priorities at the time of review

Keep the existing navigation, tracking defaults and built-in profiles. Reuse
current actions and diagnostics where possible. These estimates guide planning.

| Priority | Work | Relative effort |
| --- | --- | --- |
| P0 | Route empty subscriptions to Discover and keep Library available | Small |
| P0 | Correct provider labels and clarify history, tracking, schedule and automation requirements | Small |
| P0 | Make the next action clear after scanning or filtering, including unmatched files | Small |
| P1 | Return from download setup to the original work and follow the first transfer through import | Large |
| P1 | Add NAS deployment presets, mount and permission checks, and startup diagnostics | Medium per item |
| P1 | Offer preparation or an external player on compatibility failures | Medium |
| P2 | Evaluate server folder selection, server status, advanced settings grouping and touch actions | Medium per item |

Defer Chinese translations of built-in profiles and user guides. Keep PWA
installation guidance outside the app. Store distribution, package signing
and notarization are outside the current scope.

## Validation

At the reviewed revision, 76 automated tests passed. These results establish
functional coverage. They do not measure whether new users can find each action.

| Command | Passed | Coverage |
| --- | ---: | --- |
| `npm run test:e2e:web` | 23 | First folder, discovery, mapping, tracking, playback, mobile and download settings |
| `MIHAKO_DESKTOP_E2E_SHOW=1 npm run test:e2e:desktop` | 5 | Linux Electron, folder selection with a simulated picker, remote login, tray and offline playback |
| `npm run test:deployment` | 48 | 43 installer tests and 5 optional-service initialization tests |

Additional checks covered a clean Chinese Web session, a narrow viewport,
switching to Local and generated commands for default and LAN NAS configurations.
Windows and macOS installer runs, a real NAS deployment, physical mobile devices,
live provider authorization and a real download through import remain unverified.

For a follow-up study, ask first-time users to complete these tasks without
coaching. Record elapsed time, wrong turns, requests for help and completion.

- Start playback within one minute of first desktop launch with a known file.
- Connect a cloud tracker, mark a title Watching and find its schedule.
- Verify that Local remains available by explicit choice.
- Deploy once, sign in from a second device and play an existing NAS file.
- Complete a first subscription in one guided flow and locate the imported episode.
- Recover from a missing mount, incorrect match or incompatible file.
- Find advanced settings and apply a custom profile without losing existing choices.
