# Mihako rename and clean database baseline

**Target** v4.0.0, fresh installations only. P0 records the pre-refactor
snapshot. P1–P7 are pending.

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

- [ ] Inventory the current 40 SQL migrations (`0000` through `0039_local_tracking`)
      and Drizzle metadata. Refresh this count at implementation time. Build a
      reference database with the old code and inspect its schema and initialization
      behavior. Identify SQL-only indexes, triggers, constraints, seed data and
      backfills that the TypeScript schema alone may omit.
- [ ] Review persistent historical states before freezing the target schema.
      Trace catalog `decisionOrigin: "legacy"` and acquisition
      `candidateId: "legacy"` through writers, readers, contracts and tests.
      Replace still-needed fallback behavior with explicit current semantics.
      Keep unknown provenance explicit. Never invent a manual decision
      or a candidate ID. Document intentional schema differences.
- [ ] Reconcile `apps/server/src/app/schema.ts` and module schemas with the
      target. Keep disposable cache and Desktop offline schemas separate. If a
      required invariant is missing, correct the schema or initialization owner
      before proceeding.

**Exit** Record the reference schema and intentional differences in a reviewable
comparison using synthetic databases. Resolve missing invariants before generation.

## P2 — Generate the new durable database baseline

- [ ] In the implementation branch replace the old migration directory and
      snapshots as a unit, with the frozen revision retained for recovery.
      Generate the first migration from an empty output directory using
      `apps/server/drizzle.config.ts` before renaming the workspace.

```sh
npm run db:generate --workspace @anishelf/backend -- --name initial
```

- [ ] Review generated SQL, journal and snapshot together. Never hand-write durable
      migration SQL or journal entries. Run generation again and expect no changes.
      Use `@mihako/backend` for subsequent migrations after P4.
- [ ] In the same change retire the three migration and storage shims listed in P3.
      Update bootstrap checks, fixtures and migration tests. Preserve safeguards
      against foreign or unsupported databases. Detect incompatible nonempty stores
      before initialization or migration writes, including an old database renamed
      to the new filename. Fail clearly without modifying it.
- [ ] Compare fresh and reference databases using SQLite schema metadata, foreign
      keys, indexes, checks and default values. Exercise initial startup, restart,
      transaction failure, cache recreation and a disposable follow-up migration.
      Verify integrity and confirm no historical backfill functions are required.

**Exit** A fresh installation and second startup pass on the generated baseline.
All schema differences are explained. The old store remains untouched.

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

- [ ] Audit remaining `LEGACY_COMPAT` markers and untagged fallback paths.
      Retain validation for malformed data and unsupported formats. Keep the
      registry policy for future changes and update its schema history.
- [ ] Log meaningful initialization, validation and failure events at the owning
      boundary. Exclude credentials, raw exports and private file inventories.

**Exit** No shipped path depends on an old store. Each of the seven removals has
current-format coverage and no active registry entry.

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

- [ ] Update [project instructions](../../AGENTS.md), guides, examples and tests.
      Keep historical release facts accurate. Review UI against the design system.
- [ ] Test clean installation and removal on Windows, macOS and Linux. Verify new
      autostart entries in isolated test profiles. Check that new uninstallers leave old data alone.
- [ ] Match `mihako-desktop-<version>-<arch>.<ext>` across packaging, CI and
      update detection. Exercise each platform's architecture spelling and verify
      a manual installation path for the first Mihako release.

**Exit** Clean dependency installation, builds and product startup use Mihako
identifiers. No old client profile or server configuration is required.

## P5 — Rebuild deployment and external integrations

- [ ] Rename development Compose, published templates, Quadlet filenames and
      references, systemd targets, networks, volumes, installer package and saved
      deployment defaults. Verify fresh install, reconfigure, restart and removal
      in disposable environments. Use isolated stack names.
- [ ] Publish targets are `ghcr.io/qw0er/mihako-backend` and
      `ghcr.io/qw0er/mihako-web`. Check registry permissions, tags, image labels,
      release artifacts, installer asset URLs and Pages workflow paths.
- [ ] Stage new app and cache volumes. Use synthetic service state in isolated
      volumes. Preserve UID/GID and downloader paths. Never let both stacks own
      the same writable directory or torrent session.
- [ ] Inventory AniList, Bangumi and MyAnimeList application settings. Verify the
      exact redirect URIs, desktop loopback flows, browser origin checks and MAL
      callback page in `mal-authorization.tsx`. Use the new Pages path unless a
      controlled domain is configured. Do not assume ownership of a domain.
- [ ] Prepare a private rollback record of old provider settings and deployment
      endpoints. Coordinate external changes with P7. Never publish secrets.

**Exit** Staged deployments have isolated storage and a tested configuration.
List any live provider or release checks that still require the final endpoints.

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

- [ ] Record results for static checks, unit, deployment, installer, web and
      Desktop E2E suites. Run package and container smoke tests separately.
- [ ] Review every residual match. Allow both planning documents, historical changelogs and
      explicit transition notices. Require zero runtime references and old
      tracked filenames. A grep exit status of 1 means no matches.
- [ ] Test empty and populated libraries, manual matching, resume, offline playback,
      tracking, disabled subscriptions, cache rebuild and repeated startup.
      Confirm failure paths produce actionable logs without secrets.

**Exit** Record platform coverage, outstanding issues and release blockers.
Do not mark an untested platform or live integration as verified.

## P7 — Release and verify the new identity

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
