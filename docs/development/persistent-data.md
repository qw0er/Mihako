# Persistent Data and Cache

[Database design](database-design.md) lists the SQLite record families.
[Operations](../guide/operations.md#disposable-cache-and-sqlite-maintenance)
covers cache clearing, backups and maintenance. The
[O24 delivery record](../implemented-requirements.md#disposable-cache-and-persistent-data-o24)
describes the original storage split.

## Backend storage layout

[StorageLayout](../../apps/server/src/platform/storage-layout.ts) resolves the
durable and disposable directories. Modules receive their assigned paths.

| Location | Contents |
| --- | --- |
| `MIHAKO_DATA_DIR` | Settings and optional profile files, authentication and provider credentials, `mihako.sqlite`, and user-managed prepared copies in `prepared-media/` |
| `MIHAKO_CACHE_DIR` | Rebuildable `cache.sqlite`, `metadata-artwork/`, and active-job scratch files in `media-processing/` |
| `MIHAKO_LOG_PATH` | Rotating server log file when file output is enabled |
| Configured resource roots | Original media and sidecar files |

Paths and defaults depend on the host and launch mode. The
[environment variable reference](../guide/operations.md#environment-variables)
lists deployment settings. Backend checks that the disposable cache directory
is separate from the data directory, resource roots, file logs and desktop
offline storage. Stop Backend and let outstanding work drain before clearing its
cache. Prepared copies and their artifact records belong to durable storage.

The [main database bootstrap](../../apps/server/src/app/bootstrap/database.ts)
applies packaged migrations and verifies the durable store. The
[cache bootstrap](../../apps/server/src/app/bootstrap/cache-database.ts) uses a
schema fingerprint and can rebuild a cache on corruption or schema mismatch.
When the disk cache is unavailable, it can fall back to a temporary in-memory
database. See [database initialization](database-design.md#initialization-and-failure-handling)
for the supported durable format and upgrade constraints.

## Desktop and browser data

Electron keeps its server connection, securely stored per-origin device
credentials where supported, window state and preferences in its profile.
The bundled backend's durable data lives under `backend/`. The profile's
`offline-cache/` holds the download index, video files, external subtitles and
local resume positions. It is managed by the desktop client and sits outside the
backend's disposable cache. See the [desktop host architecture](architecture.md#desktop-host-and-offline-cache).

The Web and Desktop renderers use browser storage for preferences such as theme,
language and player settings. Web authentication uses an HTTP-only cookie and
server-side sessions. The production Web build configures its static asset and
navigation cache in [Vite](../../apps/web/vite.config.ts). Authenticated server
data in TanStack Query belongs to the active client runtime.

## O24 benchmark record

Build Backend with `npm run build --workspace @mihako/backend` and run
`npm run benchmark:persistence --workspace @mihako/backend`. The benchmark uses
a temporary data directory, 5,000 library files, 12 concurrent synthetic cover
requests, and 240 playback heartbeats spaced 15 seconds apart in simulated playback
time. Its JSON includes elapsed time, peak and sampled RSS, heap and external buffers,
artwork bytes, transaction count and WAL growth. To compare with another checkout,
set `MIHAKO_BENCHMARK_BACKEND_DIR` to its built Backend `dist` directory and keep
that checkout's migrations alongside the build.

A local comparison on Linux with Node 26 used the same inputs on the pre-O24 and O24
builds. The results describe this fixture and process run.

| Scenario | Before | O24 |
| --- | ---: | ---: |
| Backend ready | 1,137 ms | 1,147 ms |
| Cold scan complete | 1,427 ms | 1,431 ms |
| Cold scan peak RSS | 282 MiB | 288 MiB |
| Single-file index update | 2 ms | 2 ms |
| Concurrent cover workload | 30 ms | 76 ms |
| Concurrent cover peak RSS | 265 MiB | 303 MiB |
| Cached cover data | 171,228 bytes | 6,144 bytes |
| Playback transactions | 240 | 240 |
| Playback WAL growth | 1,977,600 bytes | 1,977,600 bytes |

WebP trades decode and encode time and native memory for smaller cache files. The
workload uses a flat 1,200 × 800 test image, so the size ratio depends on real cover
content. In a separate warm-cache comparison, 12 requests completed in 4 ms before
O24 and 6 ms with O24, with zero upstream requests in both cases. An unchanged
projected detail schedules a recency touch without saving or pruning snapshots.

Run `npm run benchmark:persistence --workspace @mihako/backend -- --sqlite`
to compare SQLite settings independently. Set `MIHAKO_BENCHMARK_WORK_DIR` to
a directory on the volume being measured. Each trial uses a fresh copy of the
same main database with 12,000 metadata snapshots, 20 read and sort samples, and
240 direct playback commits. Each row changes one setting from the baseline.

| SQLite setting on Btrfs | Point reads, median | Sort, median / p95 | Total commit time | Sampled RSS increase |
| --- | ---: | ---: | ---: | ---: |
| Baseline | 4.99 ms | 17.78 / 22.78 ms | 824.58 ms | 22.6 MiB |
| `cache_size = -32000` | 4.83 ms | 17.34 / 22.90 ms | 801.20 ms | 22.8 MiB |
| `temp_store = MEMORY` | 4.79 ms | 17.54 / 22.39 ms | 851.79 ms | 22.6 MiB |
| `synchronous = NORMAL` | 4.83 ms | 17.63 / 21.78 ms | 20.39 ms | 22.9 MiB |

All four trials grew the WAL by 1,977,632 bytes. The observed read savings were
small enough to retain the existing pager and temporary storage settings. The direct commits in this
trial measure SQLite independently of the application’s playback buffering.
