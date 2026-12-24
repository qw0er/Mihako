# Mihako rename and clean database baseline

**Target** v4.0.0, fresh installations only. P0 records the pre-refactor
snapshot. P1–P5 are implemented. P6 passed on Linux x64. Windows and macOS
native checks, ARM64 validation and the P7 cutover remain open.

## Scope and release contract

Keep Git history, tags, previous releases and historical changelog entries.
Publish a breaking-change notice. No phase reads or modifies the operator's
installation. [Personal migration](mihako-personal-migration.md) is a separate
post-refactor task with no dependency from the release pipeline.

- Ship one naming scheme, one configuration format and one new migration chain.
  Do not ship old environment aliases, dual readers, automatic directory moves,
  old download tag support or an in-place upgrade path.
- Keep the personal tools, exports, secrets and real fixtures outside the repository
  and release artifacts. Use synthetic data in committed tests.
- Preserve current behavior unrelated to the rename. Follow the
  [code style](code-style.md), [architecture](architecture.md) and
  [design system](design-system.md). Review existing screens before UI changes.
- Use disposable profiles, synthetic media, isolated service volumes and
  synthetic fixtures for every phase. Never use the default personal data paths.
- Complete P1 and P2 before switching workspace names in P4. Retire the
  migration-dependent parts of P3 with P2. Validate the candidate before P7.

## P0 — Record the repository baseline

- [x] Pin the reference revision and toolchain. Reproduce with a detached
      checkout of the full commit below and a locked install using Node 26.
- [x] Count tracked name references, paths, migration files and compatibility IDs.
- [x] Map release surfaces and integration boundaries to the responsible phases.
- [x] Record the baseline check results and distinguish environment limitations
      from regressions. Recheck any failures on the same revision before comparison.

### Reference snapshot

| Item | Observation |
| --- | --- |
| Source | `4517fb4fa17507ec16375a151d26cac913f76e6a` on `main`, matching local `origin/main`. Git describes it as `v3.4.0-9-g4517fb4f` |
| Toolchain | Linux x86_64, Node 26.13.1, npm 12.2.3, nine workspaces |
| Case-insensitive text matches | 2,170 occurrences across 513 tracked files. 355 in apps, 79 in packages, 23 in deployment, 21 in docs, 18 in scripts, 5 in E2E, 3 in workflows and 9 at the root |
| Paths | 26 tracked names, including 15 Quadlet units and 11 Python installer paths |
| Environment | 42 distinct tokens matching `ANISHELF_[A-Z0-9_]+` including test and development names |
| Storage | 40 durable SQL migrations from `0000_relational_schema` to `0039_local_tracking`. Seven distinct compatibility IDs in ten TypeScript files |

Reproduce the counts against the reference revision, excluding untracked plans.

```sh
ref=4517fb4fa17507ec16375a151d26cac913f76e6a
git grep -il anishelf "$ref" | wc -l
git grep -io anishelf "$ref" | wc -l
git ls-tree -r --name-only "$ref" | grep -i anishelf
git grep -ohE 'ANISHELF_[A-Z0-9_]+' "$ref" | sort -u
git ls-tree -r --name-only "$ref" apps/server/migrations | grep -E '[.]sql$'
git grep -n 'LEGACY_COMPAT(' "$ref" -- '*.ts'
```

### Change boundaries

| Phase | Source to review together |
| --- | --- |
| P1–P3 | Server schema, bootstrap, migration snapshots, cache initialization and the seven IDs below |
| P4 | Desktop packaging and native update asset matching, shared desktop origin and protocol registration, browser storage keys, server storage and qBittorrent ownership checks |
| P5 | `check.yml`, `deploy-pages.yml`, `publish-image.yml`, installer defaults and Quadlet references. Pair the Astro base `/Anishelf/` with the MAL callback URL in `mal-authorization.tsx` and its test |
| P7 | Repository, Pages, provider redirects, GHCR permissions and release downloads. External settings remain unverified and unchanged in P0 |

### Baseline checks

- The working tree passed Biome and the architecture check. The initial
  `npm run test:all` stopped at Knip because the Astro binary was absent.
- A temporary archive of the pinned commit passed `npm ci`, `npm run check`
  and `npm test` with a writable scratch cache and local Node headers.
  Knip passed with locked dependencies. The seven Vitest suites reported
  2,290 passes and 10 skips. The original dependency tree was left unchanged.
- Full builds, Web and Desktop E2E, packaging, live services and container
  smoke tests remain in P5–P7. Docker was absent and Podman could not initialize
  its runtime directory in this environment.

**Exit** The reference revision, counts and known check outcomes are recorded.
P0 makes no changes to runtime code, schemas or external services.

## P1 — Audit the target schema and domain states

- [x] Inventory the SQL chain, metadata, startup invariants and empty-store data.
- [x] Compare a migrated reference database to a clean Drizzle Kit projection.
- [x] Trace both historical labels and specify their replacement semantics.

### Evidence and reproduction

Audited at `676a8cb8`. Only the two planning documents differ from the P0
reference. All experiments used a disposable archive of the P0 commit and
synthetic stores. The generated audit projection is disposable.

1. Install the locked dependencies in the archive. From the repository root
   run the following twice to exercise creation and restart.

   ```sh
   node_modules/.bin/tsx -e 'import {ApplicationDatabase as D} from "./apps/server/src/app/bootstrap/database.ts"; D.open("refdb", undefined, undefined, null).close()'
   ```

2. In a separate disposable copy with an empty migrations output, run
   `npm run db:generate --workspace @anishelf/backend -- --name audit`.
   Apply that folder using the Drizzle better-sqlite3 migrator on an empty
   in-memory connection. This isolates schema generation from app bootstrap.
3. Compare the main store only. Inspect `sqlite_master`, normalize quoting and
   whitespace, compare `table_xinfo` by column name, `foreign_key_list` and
   `index_list` by definition, and review differing DDL manually. Exclude
   SQLite internal statistics, autoindexes and the separate cache databases.

| Observation | Migrated reference | Generated projection |
| --- | --- | --- |
| SQL files / journal entries / snapshots | 40 / 40 / 35 | 1 / 1 / 1 |
| Application tables plus Drizzle ledger | 31 + 1 | 31 + 1 |
| Explicit indexes / views / triggers | 35 / 0 / 1 | 35 / 0 / 0 |
| Application rows after initialization | 0 | 0 |
| `user_version` | 1 | 0 |
| `integrity_check` / `foreign_key_check` | ok / no violations | ok / no violations |

The journal covers `0000_relational_schema` through `0039_local_tracking`.
Snapshot files 0017–0021 are absent. The SQL chain ran successfully twice
against the same store with 40 ledger rows after restart. Preserve history in
Git and generate a new snapshot from the schema in P2. No repair of old
snapshots or seed replay is required. Identity splits, acquisition backfills
and inspection transfers operate on historical records only.

Column names, types, nullability, defaults, primary keys, foreign keys and
explicit index definitions agree. Seven tables differ in physical column order
after historical additions (`acquisition_subscriptions`, `acquisition_transfers`,
`acquisition_transfer_files`, `acquisition_transfer_file_targets`,
`playback_progress`, `tracking_connection`, `tracking_operations`). Accept the
generated order and use named columns. The eighth DDL difference moves
`prepared_info` from a column check to an equivalent table check on
`prepared_artifacts.info`. Keep null and valid JSON accepted and reject malformed
JSON. No other missing checks or SQL-only indexes were found.

### Target decisions for the baseline change

**Database identity.** Migration 0000 sets `user_version = 1`. The current
[bootstrap](../../apps/server/src/app/bootstrap/database.ts) rejects a nonempty
version-zero database on restart. A generated migration alone would therefore
break the second launch. Reserve version 2 for the new durable store. Accept
only a genuinely empty version-zero store for initialization. On reopen verify
the new marker and expected baseline ledger before writes. Reject version 1,
unknown stores and mismatched ledgers before WAL or migration changes. Set
the marker in bootstrap after successful initialization and integrity checks,
before exposing the connection. Fail closed on interrupted initialization.
Keep the cache fingerprint independent. Preserve incremental auto-vacuum
before table creation, WAL, full synchronization, busy timeout and foreign-key
enforcement. Report the actual version in the ready log.

**Decision timestamp.** Migration 0037 recreates `catalog_review_decision_time`
from 0034. A rolled-back synthetic update confirmed that it overwrites an
explicit timestamp with second-resolution time on a decision transition.
The [catalog repository](../../apps/server/src/modules/catalog/infrastructure/repository.ts)
already writes `Date.now()` on decisions and the schema supplies an insertion
timestamp. Keep the repository as the sole update owner and omit the trigger.
Verify decision writes update the timestamp, while availability refresh and
unchanged scan upserts preserve it. No custom migration SQL is needed.

**Review origin.** A fresh pending scan explicitly writes `legacy` and the
column also defaults to that value. The repository returns it through the
domain record and optional contract field. Acquisition resolution distinguishes
manual, identification and acquisition origins. Use SQL NULL for a pending
review with no decision and omit the optional field in the public response.
Remove the default and legacy literal together across schema, model and
contract. Preserve prior origins on rescan and require an explicit known origin
for a resolved decision. Test manual rejection, automatic identification,
acquisition confirmation and rescan stability. Retire the old migration fixture
only with the old chain.

**Acquisition receipt.** The single-file importer captures a missing target
when the port supports it, then conditionally passes provenance. Manifest
import already supplies provenance and a commit guard. Direct ingestion tests
also omit provenance. [Download ingestion](../../apps/server/src/app/workflows/download-ingestion.ts)
then synthesizes an intent hash and a fake candidate. The catalog uses intent
identity to reconcile prior associations. Require real provenance at the
ingestion port and implementation. Capture the target before association and
fail explicitly if unavailable. Preserve warnings, guard checks and idempotency.
Update test doubles and direct calls in `acquisition-ingestion.test.ts` to
use explicit receipts. Cover missing target and repeated import of one intent.

**Exit** The comparison and target decisions are recorded. Apply schema and
bootstrap changes atomically with P2 to keep the old chain runnable until then.

## P2 — Generate the new durable database baseline

- [x] Implement the four P1 decisions before freezing the new baseline.
      Cover version rejection, restart, decision timestamps, pending origins
      and real acquisition receipts. Keep the new Drizzle output and its
      application changes in the same review.
- [x] In the implementation branch replace the old migration directory and
      snapshots as a unit, with the frozen revision retained for recovery.
      Generate the first migration from an empty output directory using
      `apps/server/drizzle.config.ts` before renaming the workspace.

```sh
npm run db:generate --workspace @anishelf/backend -- --name initial
```

- [x] Review generated SQL, journal and snapshot together. Never hand-write durable
      migration SQL or journal entries. Run generation again and expect no changes.
      Use `@mihako/backend` for subsequent migrations after P4.
- [x] In the same change retire the three migration and storage shims listed in P3.
      Update bootstrap checks, fixtures and migration tests. Preserve safeguards
      against foreign or unsupported databases. Detect incompatible nonempty stores
      before initialization or migration writes, including an old database renamed
      to the new filename. Fail clearly without modifying it.
- [x] Compare fresh and reference databases using SQLite schema metadata, foreign
      keys, indexes, checks and default values. Exercise initial startup, restart,
      transaction failure, cache recreation and a disposable follow-up migration.
      Verify integrity and confirm no historical backfill functions are required.

**Exit** A fresh installation and second startup pass on the generated baseline.
All schema differences are explained. The old store remains untouched.

### P2 verification

- Generated `0000_initial` and its metadata with Drizzle Kit. A second run found
  no changes. The store retains 31 business tables and 35 explicit indexes.
  Relative to P1 the only additional table difference is the nullable catalog
  origin and its decision consistency check. The timestamp trigger is absent.
- Opened a copy of the format-1 reference with the new bootstrap. Startup
  rejected it and the database file checksum remained unchanged.
- In a disposable copy, generated an additive column migration with Drizzle Kit.
  The ledger advanced from one row to two, integrity and foreign keys passed,
  and a restart kept two rows. Adding a required column without a default to
  a populated table failed as intended. The row and previous schema survived
  and the ledger stayed at two. Neither probe ships.
- Retired the three database and storage shims below. P3 owns the four remaining
  registry entries.

## P3 — Retire legacy behavior

Use the [compatibility registry](legacy-compatibility.md) as the checklist.
Remove each shim, its dedicated legacy fixtures and its registry row together.
Retain current-format tests and replace any lost coverage of current invariants.

| ID | Work and verification |
| --- | --- |
| `sqlite-migration-udfs` | Remove migration-only SQLite functions in server bootstrap with P2. Verify clean startup without registrations |
| `cache-legacy-inspections` | Remove main-to-cache inspection copying with P2. Verify fresh media inspection populates the cache |
| `storage-legacy-caches` | Remove retired path cleanup and callers with P2. Confirm unrelated directories remain untouched |
| `metadata-artwork-key` | Use scoped artwork keys exclusively. Verify banner lookup and cache misses |
| `metadata-name-evidence` | Keep the current evidence collection format. Test fresh snapshots and multiple collaborators |
| `desktop-cache-index` | Build a fresh offline index. Keep required constraints and deterministic ordering. Test download, restart, playback and removal |
| `web-external-players-key` | Remove the prior dot-delimited key reader. Test save, reload and reset with the new key |

- [x] Audit remaining `LEGACY_COMPAT` markers and untagged fallback paths.
      Retain validation for malformed data and unsupported formats. Keep the
      registry policy for future changes and update its schema history.
- [x] Log meaningful initialization, validation and failure events at the owning
      boundary. Exclude credentials, raw exports and private file inventories.

**Exit** No shipped path depends on an old store. Each of the seven removals has
current-format coverage and no active registry entry.

### P3 verification

- Cleared the four remaining registry entries. Disposable cache version 3
  invalidates pre-collection metadata snapshots. Current multi-peer evidence
  survives restart and a changed peer invalidates the projected titles.
- Banner lookups use the scoped variant even on upstream failure. Web player
  preferences use a single read-only lookup and retain validation on reload.
- The fresh Desktop index uses an explicit insertion sequence. Updating a
  record preserves its position. Startup logs the index version and rejects
  unsupported indexes without resetting them.
- The untagged audit also removed Jackett's separate bootstrap file migration,
  one-time airing field backfill and reconstruction of missing grouping evidence.
  Incomplete extraction results remain individual reviews. Current Jackett
  bootstrap state lives in the validated connection configuration.
- Keep ordinary recovery paths for provider failures, stale current-format
  artwork and changed preparation plans. These remain possible on fresh installs.

## P4 — Rename the product, workspaces and runtime identifiers

| Surface | Target and follow-through |
| --- | --- |
| Brand | Mihako, Mihako Desktop and Mihako Server. Update localized strings, windows, tray, notifications, accessibility labels, assets, manifests, website and screenshots |
| Repository | `qw0er/Mihako`. Update release API clients, user agents, badges, issue templates, links and Pages paths |
| Workspaces | `@mihako/*`. Update manifests, imports, scripts, packaging exclusions, Docker builds, CI filters, architecture checks and contributor instructions. Regenerate the lockfile with npm |
| Desktop | `app.mihako.desktop`, `mihako-desktop`, `mihako://desktop`. Update protocol registration, trusted origins, profile directories, startup entries, icons, packaging and test launchers |
| Server | `MIHAKO_*`, `mihako.sqlite`, `mihako.log`, `mihako_session`. Update platform defaults, cache ownership marker, bootstrap files, auth realm and service logging |
| Web | Fresh `mihako:` preference keys, cache names, channels, events, CSS hooks and PWA metadata. Verify current defaults on a clean origin |
| Integrations | qBittorrent category `mihako` and tags `mihako-<ownerKey>`. Update both creation and ownership checks, Jackett bootstrap and provider callback handling |

- [x] Update [project instructions](../../AGENTS.md), guides, examples and tests.
      Keep historical release facts accurate. Review UI against the design system.
- [x] Verify Linux autostart registration and removal in an isolated AppImage
      profile with a pre-existing Anishelf startup entry.
- [x] Verify native DEB installation, autostart and removal on Linux with a
      disposable previous profile and startup entry.
- [ ] Verify Windows and macOS installation, autostart and removal with the
      same preservation checks. Verify native RPM installation separately.
- [x] Match `mihako-desktop-<version>-<arch>.<ext>` across packaging, CI and
      update detection. Exercise each platform's architecture spelling and verify
      a manual installation path for the first Mihako release.

**Exit** Clean dependency installation, builds and product startup use Mihako
identifiers. No old client profile or server configuration is required.

**P4 verification** A clean npm install, build, Desktop package preparation,
`npm run check` and `npm test` passed (2,283 passed, 10 skipped). All three Linux
Desktop E2E tests passed. All 13 Web E2E tests passed with two workers after a
navigation test missed a transient loading state with five workers.

Linux x64 packaging produced AppImage, DEB and RPM files matching the release
workflow. The extracted DEB and AppImage launched with fresh profiles and the
bundled backend using `mihako://desktop/`, `mihako.sqlite` and `mihako.log`.
Development profiles now live under `.temp/mihako/`. Windows and macOS artifact
selection was covered by tests only. Repository links target the planned rename.
Publish images and deployment assets only during the coordinated cutover.

## P5 — Rebuild deployment and external integrations

- [x] Rename deployment templates, Quadlet files, systemd targets, networks,
      volumes, installer modules, environment keys and saved defaults. Rebuild
      `scripts/install.pyz`. Require matching bundle metadata before removal or
      reconfiguration. Reject production units in testing bundles.
- [x] Separate the development Compose project (`mihako-dev`, project-scoped
      volumes) from the published `mihako` and installer `mihako-test` stacks.
      Preserve UID/GID 1000, `/data/media` and `/data/incomplete`. Use independent
      writable directories, downloader sessions and credentials for each stack.
- [x] Review both GHCR image targets, OCI labels, tag rules, workflow permissions,
      Desktop release globs, raw installer links and the Pages artifact layout.
      The publishing jobs request package write access for
      `ghcr.io/qw0er/mihako-backend` and `ghcr.io/qw0er/mihako-web`.
- [x] Inventory the provider flows below. Keep the previous public endpoints and
      rollback steps in a private, ignored local record. No operator data or
      account settings were inspected.

| Integration | Locally verified contract |
| --- | --- |
| AniList and Bangumi | Users supply access tokens. Neither flow registers a client callback in this project. |
| MyAnimeList Desktop | `http://127.0.0.1:38471/mal-callback.html` with a one-use listener, matching host, path and state |
| MyAnimeList Web | `/mal-callback.html` on the current HTTPS or HTTP loopback origin with same-origin BroadcastChannel delivery |
| MyAnimeList manual | `https://qw0er.github.io/Mihako/mal-callback.html` with the adjacent script, manual copy and no Pages broadcast. Custom HTTPS redirects remain user-configured. |

**P5 verification** All 42 installer tests, five bootstrap tests, 13 MAL tests
and `npm run check` passed. The packaged installer generated eight bundles
covering both engines, production and testing, and full and backend-only setups.
Compose configuration was parsed with podman-compose. The system Quadlet
generator produced 14 full or five backend-only services per profile in dry-run
mode. Installer lifecycle tests used simulated engines and systemd. A real
backend using disposable directories retained its database and cache over two
restarts. Chromium verified the local callback and a simulated Pages origin.
The Backend and website builds passed.

**Remaining validation**

- [x] P6 ran the deployment CI commands in a disposable Debian VM and tested
      live rootless Quadlet. See the P6 results for the scope of each test.
- [ ] Before P7 changes, capture the actual private endpoint and registration
      overrides. Verify GHCR access and visibility, published tags and labels,
      downloads, Pages and real provider authorization after cutover. No domain,
      repository, package or account settings were changed during P5.

## P6 — Validate the release candidate

Run from a clean checkout with the required local services and browser binaries.

```sh
npm ci
npm run biome:check
npm run test:all
npm run build
git diff --check
git grep -in anishelf
git ls-files | grep -i anishelf
```

- [x] Record results for static checks, unit, deployment, installer, web and
      Desktop E2E suites. Run package and container smoke tests separately.
- [x] Review every residual match. Allow both planning documents, historical changelogs and
      explicit transition notices. Require zero runtime references and old
      tracked filenames. A grep exit status of 1 means no matches.
- [x] Test empty and populated libraries, manual matching, resume, offline playback,
      tracking, disabled subscriptions, cache rebuild and repeated startup.
      Confirm failure paths produce actionable logs without secrets.

### P6 results

Tested commit `5b3519a7e6166d8d708a846c7de33ffd3a7d85b2` on Linux x64 with
Node 26.13.1 and npm 12.2.3. Tests and builds used separate clean clones of
the same commit, locked dependencies and disposable profiles. The source
checkout and both clones had no tracked changes after the checks.

| Check | Result |
| --- | --- |
| Static checks and builds | Clean installs, Biome, module boundaries, Knip, workspace type checks, all workspace builds and `git diff --check` passed. |
| Regular tests | 20 architecture, 42 installer and 5 service bootstrap tests passed. Vitest reported 2,283 passed and 10 skipped. |
| Additional integrations | All six opt-in Caddy TLS tests passed. The live qBittorrent season-pack test passed with the LinuxServer 5.3.1 image and synthetic files. Three Windows-only filesystem tests remain unexecuted. |
| Web E2E | 13 passed, including first root setup, library scans, Local tracking, manual mapping at two widths, progress recovery and next-episode playback. |
| Desktop E2E | 3 passed, including tray and close behavior plus cached video and sidecar playback after restarting without the server. |
| Data and logging | Tests covered subscription gating, manual pauses, disabled subscriptions, tracking, durable state after cache corruption and redaction of credentials. A container rejected a malformed public origin, named the invalid setting and omitted the synthetic credential. |
| Name audit | All 75 matching lines were reviewed at the tested commit. Only the two planning documents, historical changelog and history document matched. Zero other tracked files and zero tracked paths matched. |

### Linux packaging and deployment

- Electron Builder produced the x86_64 AppImage, amd64 DEB and x86_64 RPM
  using the locally available Electron 45.6.1 runtime. Both extracted AppImage
  and DEB launched with the bundled backend at `mihako://desktop/`. Verified
  RPM metadata. Installed the DEB in a disposable Debian 13 VM, launched it
  under Xvfb, toggled autostart and removed it. The synthetic prior profile
  and startup entry survived removal.
- The host lacked Docker and could not create a rootless Podman namespace.
  A disposable KVM guest ran the deployment job from `check.yml` with Docker
  26.1.5 and Compose 2.26.1. Both images built locally. The first run was
  interrupted by temporary storage pressure. After reclaiming space, a fresh
  run passed with new volumes, UID/GID 1000, API health, database creation,
  cache persistence across container recreation and volume preservation on
  removal. This was a local run of the workflow commands.
- Rootless Podman 5.4.2 used the same images under a systemd user session.
  Installing the missing networking tools resolved an initial Netavark
  startup failure. Verified the Quadlet target, API readiness after startup
  and restart, cache persistence and removal preserving volumes.
- Both installer lifecycles passed with real engines, including a port change
  from 3131 to 3132, health checks, cache retention and removal. Only the
  image pull commands were replaced with checks for the locally built images
  because the testing tags have not been published. Both engines retained
  their app and cache volumes after removal. The VM was shut down afterward.
- The stock Debian qBittorrent 5.1.0 did not advertise the API capability
  required by the selective-file test. Use Web API 2.11.9 or newer for this
  feature. The live test used an isolated downloader and a simulated indexer.

### Release gates

- The P6 candidate reported `3.4.0`. Before tagging, set the release version,
  synchronize the lockfile, add the breaking-change notes and rerun validation
  on the exact release commit. At P6 the release notes command rejected
  `v4.0.0` because its changelog section was missing.
- Confirm native Windows and macOS packages, Windows-only tests, RPM installation
  and ARM64 containers on their target platforms. Verify live providers,
  Jackett, the published installer, registry permissions and public pulls
  against the final endpoints. External publication and personal data migration
  remain separate.

**Exit** Record platform coverage, outstanding issues and release blockers.
Do not mark an untested platform or live integration as verified.

## P7 — Release and verify the new identity

- [x] Rename the repository to `qw0er/Mihako`, set the root and lockfile
      version to 4.0.0 and verify release note extraction. Publish SHA-256
      checksums alongside the desktop packages through the tag workflow.

- [ ] Coordinate the GitHub rename, Pages deployment, provider settings and
      package publication. Verify new links and callbacks with test accounts.
- [ ] Publish from a verified main-branch commit using the existing workflow.
      Document fresh installation, the database break and the prohibition on
      starting Mihako against an old application volume.
- [ ] Verify downloads, checksums, public container pulls and update detection
      on disposable installations. Confirm previous releases remain accessible.
- [ ] If release validation fails, pause distribution, revert affected external
      settings and restore the previous release links. Preserve published history.

**Exit** New installations work through the published channels and known
limitations are documented. Personal migration remains a separate operation.
