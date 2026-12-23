# Personal data migration after the Mihako refactor

**Deferred.** This independent operator runbook is outside the release gates.
Start only after the refactor is complete. Recheck the deployed source revision
and final target schema then. No tooling or backup has been created by this plan.
Keep scripts, real fixtures, secrets and exports outside the repository and all
release artifacts. Never mount old application data into a new backend.

## Inventory the actual installation

- [ ] Record the source commit, release, installer version, platform, image digests,
      deployment method and actual service names. Keep a runnable copy of the old
      build, templates and configuration independent of remote tags.
- [ ] Record each independent installation. A Desktop connected to a remote server
      has client state locally and authoritative library data on the server.
      Inventory any separate local backend too. Do not merge profiles implicitly.
- [ ] Resolve actual data, cache, offline, log and media paths, mounted volumes,
      container-to-host path mappings, owner IDs and permissions. Include custom
      overrides, external disks, symlinks and the downloader's view of each path.
- [ ] Capture library counts and representative examples covering
      specials, multiple releases of one episode, manual matches, unavailable files,
      partially watched episodes and active subscriptions.

## Back up everything durable and export selected records

### Consistent rollback backup

Follow [deployment recovery](../guide/deployment.md#backup-and-recovery) and
[storage operations](../guide/operations.md#database-migrations-and-backups).
Use a separate, access-restricted, encrypted destination outside all managed roots.

1. Pause new downloads, automatic subscriptions, scans, playback and tracking
   writes. Record pending or failed tracking operations and their target accounts.
   Let safe operations settle. Save unresolved intent for manual reconciliation.
   Record torrent hashes, categories, tags, save paths, status and remaining work.
2. Quit Desktop including its tray process. Stop every backend and each service
   owning a volume before copying it. Confirm there are no writers. Keep the
   original directories and volumes intact. Never copy a live SQLite file alone.
3. Copy the stores below with ownership, permissions and link structure preserved.
   Include SQLite WAL and SHM sidecars when present. Keep a dated manifest of
   versions, paths, sizes and checksums. Protect credentials and backup keys.
4. Verify checksums and restore to isolated scratch paths. Run SQLite
   `PRAGMA integrity_check` and `PRAGMA foreign_key_check` on copies. Expect
   `ok` and zero violations respectively. Start the matching old build on a
   disposable clone with outbound writes blocked. Verify sample records and files.
   Never use the only backup as a working database.

| Store | Rollback contents | Fresh Mihako installation |
| --- | --- | --- |
| Application data or `anishelf-app` | Entire data directory including `anishelf.sqlite`, settings, credentials and `prepared-media/` | Import selected logical records only. Rebuild prepared copies when originals exist |
| `anishelf-media` or host roots | Originals, completed downloads, subtitles, fonts, audio, sidecars and custom assets | Reuse verified originals at mapped paths. Mount read-only during rehearsal |
| Desktop profile and offline storage | Profile, custom offline locations and any unique local files | New profile and offline index. Recover unique media separately before discarding anything |
| qBittorrent config, connection and incomplete volumes | Settings, credentials, resume state, unfinished payloads and corresponding save paths | Restore as a consistent set if retaining tasks. Reconcile ownership before enabling automation |
| Jackett config volume | Indexers, credentials and site configuration | Retain configuration and verify connectivity |
| Deployment and local configuration | Environment files, installer state, Compose or Quadlet units, proxy settings and custom transcode profiles | Recreate current settings explicitly using new names |
| Disposable cache | Optional artwork, inspection and metadata caches | Start empty. Rebuild derived data, browser caches and temporary files |

### Private logical export

Build an exporter pinned to the frozen source schema. Read a consistent backup
clone without running Mihako against it. Verify the actual database revision first.
Write a versioned manifest and structured records with source build, export time,
units, counts, checksums and stable cross-references. Keep a separate exceptions
report. Exclude passwords, cookies, provider tokens and API keys from the export.
Inspect each field against the owning module before implementing the mapping.

| Domain | Capture | Restore rule |
| --- | --- | --- |
| Resources | Root aliases, relative paths, size, source version and file fingerprints where needed | Map old roots to explicit new roots. Verify file identity, including duplicate names and moved files |
| Catalog and identity | Library membership including missing media, provider and external IDs, alternate links, seasons, episode identities, associations, manual decisions and exclusions | Preserve user choices ahead of automatic matches. Never merge on title or episode number alone |
| Playback | Source reference, position and duration in milliseconds, nullable completion flag, last-viewed time and available history | Resolve the exact media source before writing progress. Preserve unknown versus false. Keep historical receipts for audit without replaying events |
| Tracking | Local list entries, status, progress, scores and other stored personal fields, account identities, bindings and unresolved intent | Recreate local state independently. Compare provider state before linking. Do not replay an old queue against new credentials |
| Acquisition | Source settings, destination mappings, subscriptions, filters, watching policy, enabled state, prior claims and task references | Restore rules disabled. Reconcile existing files, completed episodes and active torrents before scheduling |
| Preferences | Custom playback, resource, identification and transcoding choices worth retaining | Re-enter selected settings. Recreate users, sessions and third-party authorizations |

Use a private old-ID to new-ID map per entity type. The original
`playback_progress.source_id` references a media source. A rescan may assign a
different ID. Keep distinct encodes distinct and quarantine missing, ambiguous or
changed files. Retain original IDs as export references only. Do not transplant
database rows, migration journals, queue leases or synchronization counters.

**Exit** A verified rollback copy exists. The export accounts for every selected
record and reports all unresolved references. Rehearse using the copy. If the old
installation resumes use, repeat backup and export at final cutover.

## Rehearse and perform the personal restore

1. Create a fresh isolated Mihako instance with a new account. Block outbound
   writes to trackers and downloaders and keep scheduled acquisition disabled.
   If no pause control exists, isolate the environment at the network boundary.
2. Validate manifest version, checksums, field ranges and path containment.
   Dry-run the importer and list unmatched, duplicate and conflicting records.
   Reject invalid input before applying changes. Use a disposable target and
   transactional batches. Recreate it from scratch after a partial failure.
3. Map roots and scan read-only originals. Resolve works by provider identity,
   restore manual matches and exclusions, then map episodes and exact sources.
   Preserve missing-library entries in the exception report if the current model
   cannot represent them. Do not silently drop them.
4. Restore progress, completion flags, available history and local tracking entries
   through current invariants without emitting new completion or sync events.
   Restore acquisition settings disabled. Rebuild caches and derived metadata.
5. Compare source and target per domain. Reconcile every exported record as
   restored, deliberately skipped or unresolved. Check actual progress in
   milliseconds, recent ordering, manual matches, alternate encodes and local
   scores. Run database integrity and foreign key checks again. Restart and
   repeat the comparison. Resolve unexpected differences before cutover.
6. Rehearse rollback on isolated copies. For the real run, freeze the old stack,
   repeat the backup and export, and repeat steps 1–5 against new empty production volumes. Keep the
   old installation stopped. Retain the final reconciliation report privately.
7. After live callbacks work, reauthorize each provider and verify account identity.
   Compare remote and local lists before allowing writes. Resolve pending intent
   individually. Do not let a fresh empty list overwrite a populated account.
8. Reconcile qBittorrent tasks by hash, path and verified ownership. Preserve
   unrelated tasks and seeding state. Only assign new tags with a valid new owner
   mapping. Leave uncertain tasks unmanaged and affected subscriptions paused.
   Check for duplicate episode claims before enabling rules one at a time.

**Exit** No unexplained loss, duplicate downloads or unintended remote changes.
Keep the verified backup and private tools until the rollback window closes.

## Roll back the personal installation

- [ ] If integrity fails, media disappears, mappings diverge or unexpected writes
      occur, stop Mihako and its workers immediately. Preserve diagnostics and
      new state separately. Reconcile any remote changes and torrent activity
      before resuming the old stack. A local backup cannot undo remote writes.
- [ ] Restore matching old service settings, paths, permissions, provider redirects
      and pinned binaries or images. Use untouched old volumes or a verified
      backup clone. Validate library counts, playback and tasks before enabling
      automation. Never run the old build against the Mihako database.
- [ ] After acceptance and a successful backup of Mihako, retire private tooling
      and temporary copies according to the operator's retention decision.
      Deleting original data or old volumes is a separate explicit action.
