# Legacy Compatibility Registry

This document tracks backwards-compatibility shims, one-off migrations, and persistent legacy states across the repository so transitional code can be located quickly and retired cleanly.

## Classification

- **Transitional compatibility shims (`LEGACY_COMPAT`)**: Code that exists only to migrate or read older on-disk formats, storage keys, or persisted snapshots. Every shim must carry a `// LEGACY_COMPAT(<id>): ...` comment in code (and in any dedicated compatibility test) and be listed in the table below.
- **Persistent legacy domain states**: Values stored in long-lived relational records or historical Drizzle SQL migrations. These are not removed casually; they stay until a major data cleanup or migration baseline squash.

## Rules for adding new compatibility code

1. **Isolate at I/O boundaries**: Normalize old formats when reading from disk, SQLite, or browser storage so core domain logic only handles the current schema.
2. **Read legacy, write current**: When a legacy file or storage key is read, persist it in the current format and remove the old key when safe.
3. **Tag and register**: Add a `// LEGACY_COMPAT(<id>): <reason>` comment at the compatibility entry point and record it in the table below with an explicit removal condition.
4. **Keep compatibility tests separate**: Put legacy-format tests in dedicated test cases so they can be removed cleanly alongside the shim.

## Retirement checklist (minor/major releases)

1. Review the **Removal condition** column below against the minimum supported upgrade version.
2. Run `git grep "LEGACY_COMPAT(<id>)"` to locate every implementation site and test for each retired ID.
3. Remove the shim, its dedicated tests, and its row in this table in a dedicated cleanup commit.

## Transitional compatibility shims

| ID | Area and location | Behavior | Removal condition |
| --- | --- | --- | --- |
| installer-device-http | Installer, `scripts/installer/mihako_install/config.py` | Missing remote HTTP consent in older installation settings defaults to disabled. | Remove when pre-option installation profiles are no longer supported. |

## Durable baseline

The format-2 baseline starts at `0000_initial`. A pending catalog review has
no origin. Resolved decisions identify their origin and download ingestion
requires a receipt with an accepted target. Keep the migration ledger and
generated snapshots together for subsequent releases.

## Explicitly rejected legacy formats

- **Desktop offline index** — initialize an empty index as version 1. Reject unsupported indexes without removing downloaded files.
- **Earlier SQLite stores** (`apps/server/src/app/bootstrap/database.ts`) — only empty version-zero stores and format-2 stores with a matching migration prefix are accepted.
- **v1 transcode profile YAML** (`apps/server/src/modules/system/configuration/infrastructure/transcode-profiles.ts`): Rejects `transcode-profiles.yaml` files with `version !== 2` and instructs the user to migrate manually.
