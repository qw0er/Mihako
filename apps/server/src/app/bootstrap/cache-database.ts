import { createHash } from "node:crypto";
import { lstatSync, rmSync } from "node:fs";
import { join } from "node:path";
import Database from "better-sqlite3";
import type { Logger } from "pino";

/**
 * Bump when cached JSON payload formats change incompatibly without altering SQL DDL.
 * SQL DDL changes automatically invalidate the schema fingerprint.
 * v2: metadata airingAt / next_airing_at normalized to epoch milliseconds.
 */
// v3: project snapshots use collaboration evidence arrays exclusively.
const cacheSchemaVersion = 3;

const cacheSchema = `
	CREATE TABLE IF NOT EXISTS media_inspections (
		scope_id TEXT NOT NULL, file_id TEXT NOT NULL, source_version TEXT NOT NULL,
		format_version TEXT NOT NULL, info TEXT NOT NULL CHECK(json_valid(info)),
		accessed_at INTEGER NOT NULL DEFAULT 0,
		PRIMARY KEY (scope_id, file_id)
	);
	CREATE INDEX IF NOT EXISTS media_inspection_lru ON media_inspections(accessed_at);
	CREATE TABLE IF NOT EXISTS metadata_artwork (
		id TEXT PRIMARY KEY NOT NULL, asset_key TEXT NOT NULL, url TEXT NOT NULL,
		mime_type TEXT NOT NULL, size_bytes INTEGER NOT NULL CHECK(size_bytes >= 0),
		accessed_at INTEGER NOT NULL
	);
	CREATE INDEX IF NOT EXISTS metadata_artwork_lru ON metadata_artwork(asset_key, accessed_at);
	CREATE TABLE IF NOT EXISTS tracking_list_snapshots (
		account_id TEXT PRIMARY KEY NOT NULL,
		fetched_at INTEGER NOT NULL,
		invalidated INTEGER NOT NULL CHECK(invalidated IN (0, 1)),
		entries TEXT NOT NULL CHECK(json_valid(entries))
	);
	CREATE TABLE IF NOT EXISTS metadata_snapshots (
		id TEXT PRIMARY KEY NOT NULL,
		key TEXT NOT NULL,
		kind TEXT NOT NULL CHECK(kind IN ('search', 'detail', 'relations', 'airing', 'episodes')),
		fetched_at INTEGER NOT NULL,
		expires_at INTEGER NOT NULL,
		accessed_at INTEGER NOT NULL,
		failure_present INTEGER NOT NULL CHECK(failure_present IN (0, 1)),
		failure_code TEXT,
		failure_message TEXT,
		failure_retry_at INTEGER,
		data TEXT NOT NULL CHECK(json_valid(data)),
		CHECK(failure_present = 0 OR (failure_code IS NOT NULL AND failure_message IS NOT NULL))
	);
	CREATE INDEX IF NOT EXISTS metadata_cache_key ON metadata_snapshots(key, fetched_at);
	CREATE INDEX IF NOT EXISTS metadata_lru ON metadata_snapshots(kind, accessed_at);
	CREATE TABLE IF NOT EXISTS metadata_works (
		key TEXT PRIMARY KEY NOT NULL,
		provider TEXT NOT NULL,
		provider_id TEXT NOT NULL,
		provider_title TEXT NOT NULL,
		titles TEXT NOT NULL CHECK(json_valid(titles)),
		format TEXT,
		year INTEGER,
		episode_count INTEGER,
		status TEXT,
		next_airing_episode INTEGER,
		next_airing_at INTEGER,
		cover_url TEXT,
		fetched_at INTEGER NOT NULL,
		detail INTEGER NOT NULL CHECK(detail IN (0, 1)),
		detail_snapshot_id TEXT
	);
	CREATE INDEX IF NOT EXISTS metadata_work_filter ON metadata_works(format, year);
	CREATE TABLE IF NOT EXISTS catalog_review_results (
		id TEXT PRIMARY KEY NOT NULL,
		result TEXT NOT NULL CHECK(json_valid(result))
	);
	CREATE TABLE IF NOT EXISTS acquisition_source_snapshots (
		id TEXT PRIMARY KEY NOT NULL,
		snapshot TEXT NOT NULL CHECK(json_valid(snapshot))
	);
	CREATE TABLE IF NOT EXISTS acquisition_feeds (
		revision TEXT NOT NULL,
		id TEXT PRIMARY KEY NOT NULL,
		url TEXT NOT NULL,
		etag TEXT,
		last_modified TEXT,
		checked_at INTEGER,
		next_attempt_at INTEGER NOT NULL CHECK(next_attempt_at >= 0),
		failures INTEGER NOT NULL CHECK(failures >= 0),
		error TEXT
	);
	CREATE TABLE IF NOT EXISTS acquisition_feeds_entries (
		row_id TEXT PRIMARY KEY NOT NULL,
		parent_id TEXT NOT NULL REFERENCES acquisition_feeds(id) ON DELETE CASCADE,
		ordinal_index INTEGER NOT NULL CHECK(ordinal_index >= 0),
		id TEXT NOT NULL,
		observation_id TEXT NOT NULL,
		seeders INTEGER,
		seeders_observed_at INTEGER,
		title TEXT NOT NULL,
		published_at INTEGER,
		download_url TEXT,
		hash TEXT
	);
	CREATE UNIQUE INDEX IF NOT EXISTS acquisition_feeds_entries_order
		ON acquisition_feeds_entries(parent_id, ordinal_index);
	CREATE TABLE IF NOT EXISTS acquisition_candidates_cache (
		work_key TEXT PRIMARY KEY NOT NULL,
		candidates TEXT NOT NULL CHECK(json_valid(candidates))
	);
	CREATE TABLE IF NOT EXISTS acquisition_source_downloads (
		id TEXT PRIMARY KEY NOT NULL,
		source_id TEXT NOT NULL,
		generation TEXT,
		descriptor TEXT NOT NULL CHECK(json_valid(descriptor))
	);
	CREATE TABLE IF NOT EXISTS id_mapping_datasets (
		dataset_id TEXT PRIMARY KEY NOT NULL,
		etag TEXT,
		last_modified TEXT,
		fetched_at INTEGER,
		next_attempt_at INTEGER NOT NULL CHECK(next_attempt_at >= 0),
		failures INTEGER NOT NULL CHECK(failures >= 0),
		entry_count INTEGER NOT NULL CHECK(entry_count >= 0),
		error TEXT
	);
	CREATE TABLE IF NOT EXISTS id_mapping_edges (
		dataset_id TEXT NOT NULL,
		source_provider TEXT NOT NULL,
		source_id TEXT NOT NULL,
		target_provider TEXT NOT NULL,
		target_id TEXT NOT NULL,
		season INTEGER,
		episode_offset INTEGER,
		episode_ranges TEXT CHECK(episode_ranges IS NULL OR json_valid(episode_ranges))
	);
	CREATE INDEX IF NOT EXISTS id_mapping_edges_lookup
		ON id_mapping_edges(source_provider, source_id, target_provider);
	CREATE INDEX IF NOT EXISTS id_mapping_edges_dataset
		ON id_mapping_edges(dataset_id);
`;

function computeSchemaFingerprint(version: number, ddl: string): number {
	const digest = createHash("sha256").update(`${version}\n${ddl}`).digest();
	// Keep a positive non-zero 31-bit integer so it fits SQLite's signed 32-bit
	// PRAGMA user_version and never collides with the uninitialized default (0).
	return digest.readUInt32BE(0) & 0x7fffffff || 1;
}

const cacheSchemaFingerprint = computeSchemaFingerprint(
	cacheSchemaVersion,
	cacheSchema,
);

class CacheSchemaMismatchError extends Error {
	constructor(
		readonly currentVersion: number,
		readonly expectedVersion: number,
	) {
		super(
			`Cache schema version mismatch (found ${currentVersion}, expected ${expectedVersion}).`,
		);
		this.name = "CacheSchemaMismatchError";
	}
}

function removeDatabaseFiles(path: string): void {
	for (const suffix of ["", "-wal", "-shm", "-journal"])
		rmSync(`${path}${suffix}`, { force: true });
}

function open(path: string): Database.Database {
	const connection = new Database(path);
	try {
		connection.pragma("busy_timeout = 500");
		if (connection.pragma("quick_check(1)", { simple: true }) !== "ok")
			throw Object.assign(new Error("SQLite cache integrity check failed."), {
				code: "SQLITE_CORRUPT",
			});
		const currentVersion = Number(
			connection.pragma("user_version", { simple: true }),
		);
		const existingTables = connection
			.prepare(
				"SELECT count(*) AS count FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
			)
			.get() as { count: number };
		const isFreshDatabase = currentVersion === 0 && existingTables.count === 0;
		if (!isFreshDatabase && currentVersion !== cacheSchemaFingerprint)
			throw new CacheSchemaMismatchError(
				currentVersion,
				cacheSchemaFingerprint,
			);
		connection.pragma("journal_mode = WAL");
		connection.pragma("synchronous = OFF");
		connection.pragma("foreign_keys = ON");
		connection.exec(cacheSchema);
		if (currentVersion !== cacheSchemaFingerprint)
			connection.pragma(`user_version = ${cacheSchemaFingerprint}`);
		return connection;
	} catch (error) {
		connection.close();
		throw error;
	}
}

function isCorruption(error: unknown): boolean {
	const code = (error as NodeJS.ErrnoException).code;
	return (
		!!code && (code.startsWith("SQLITE_CORRUPT") || code === "SQLITE_NOTADB")
	);
}

export function openCacheDatabase(
	cacheDir: string | undefined,
	logger?: Logger,
): Database.Database {
	if (!cacheDir) return open(":memory:");
	const path = join(cacheDir, "cache.sqlite");
	try {
		for (const suffix of ["", "-wal", "-shm", "-journal"]) {
			const info = lstatSync(`${path}${suffix}`, { throwIfNoEntry: false });
			if (info && !info.isFile())
				throw new Error("Invalid cache database path.");
		}
		try {
			return open(path);
		} catch (error) {
			if (error instanceof CacheSchemaMismatchError) {
				logger?.info(
					{
						event: "database.cache_schema_changed",
						previousVersion: error.currentVersion,
						expectedVersion: error.expectedVersion,
					},
					"Rebuilding the disposable cache database after a schema change.",
				);
				removeDatabaseFiles(path);
				return open(path);
			}
			if (!isCorruption(error)) throw error;
			logger?.warn(
				{ event: "database.cache_corrupt", err: error },
				"Rebuilding the disposable cache database.",
			);
			removeDatabaseFiles(path);
			return open(path);
		}
	} catch (error) {
		logger?.warn(
			{ event: "database.cache_unavailable", err: error },
			"Using a temporary cache database.",
		);
		return open(":memory:");
	}
}
