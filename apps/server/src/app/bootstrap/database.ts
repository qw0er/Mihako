import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { readMigrationFiles } from "drizzle-orm/migrator";
import type { Logger } from "pino";
import {
	type AcquisitionStore,
	createAcquisitionPersistence,
	createDownloadPersistence,
	type DownloadStore,
} from "../../modules/acquisition/persistence.js";
import { createCatalogPersistence } from "../../modules/catalog/persistence.js";
import { createReferenceStore } from "../../modules/identity/persistence.js";
import {
	createMediaPersistence,
	type MediaPersistence,
} from "../../modules/media/persistence.js";
import { createMetadataPersistence } from "../../modules/metadata/persistence.js";
import type { PlaybackPolicy } from "../../modules/playback/create.js";
import {
	createPlaybackPersistence,
	type PlaybackPersistence,
} from "../../modules/playback/persistence.js";
import { createResourcesPersistence } from "../../modules/resources/persistence.js";
import { createAuthenticationPersistence } from "../../modules/system/persistence.js";
import type { AuthenticationStore } from "../../modules/system/public.js";
import {
	createTrackingPersistence,
	type TrackingPersistence,
} from "../../modules/tracking/persistence.js";
import type { Store } from "../../platform/database/store.js";
import { storageRules } from "../../platform/storage.js";
import type { DeepReadonly } from "../../shared/policy.js";
import { createMappingStore } from "../composition/id-mapping.js";

import * as schema from "../schema.js";
import { openCacheDatabase } from "./cache-database.js";
import { startRetention } from "./retention.js";

const databaseVersion = 2;
const migrationConfig = {
	migrationsFolder: fileURLToPath(
		new URL("../../../migrations/", import.meta.url),
	),
};

function isFreshStore(connection: Database.Database): boolean {
	const version = connection.pragma("user_version", { simple: true });
	const empty = !connection
		.prepare("SELECT 1 FROM sqlite_schema LIMIT 1")
		.get();
	if (version === 0 && empty) return true;
	if (
		version === databaseVersion &&
		connection
			.prepare(
				"SELECT 1 FROM sqlite_schema WHERE type='table' AND name='__drizzle_migrations'",
			)
			.get()
	) {
		const applied = connection
			.prepare("SELECT hash, created_at FROM __drizzle_migrations ORDER BY id")
			.all() as { hash: string; created_at: number }[];
		// A valid prefix allows newer releases to append migrations.
		const expected = readMigrationFiles(migrationConfig);
		if (
			applied.length &&
			applied.every(
				(row, i) =>
					row.hash === expected[i]?.hash &&
					row.created_at === expected[i]?.folderMillis,
			)
		)
			return false;
	}
	throw new Error(
		"Unsupported database format or migration history. Existing files were preserved.",
	);
}

const databaseBusyTimeoutMs = 5000;

/** Owns the connection; repositories must not outlive this object. */
export class ApplicationDatabase {
	readonly acquisition: AcquisitionStore;
	readonly acquisitionDownloads: DownloadStore;
	readonly authentication: AuthenticationStore;
	readonly trackingOperations: TrackingPersistence["trackingOperations"];
	readonly localTracking: TrackingPersistence["localTracking"];
	readonly trackingLists: TrackingPersistence["trackingLists"];
	readonly tracking: TrackingPersistence["tracking"];
	readonly trackingBindings: TrackingPersistence["trackingBindings"];
	readonly metadata: ReturnType<typeof createMetadataPersistence>;
	readonly identity: ReturnType<typeof createReferenceStore>;
	readonly idMappings: ReturnType<typeof createMappingStore>;
	readonly catalog: ReturnType<typeof createCatalogPersistence>;
	readonly playback: PlaybackPersistence["playback"];
	readonly inspections: MediaPersistence["inspections"];
	readonly preparation: MediaPersistence["preparation"];
	private readonly flushMetadataAccess: () => void;
	private readonly flushPlaybackProgress: () => void;
	private retention?: NodeJS.Timeout;
	private constructor(
		private readonly connection: Database.Database,
		private readonly cacheConnection: Database.Database,
		store: Store,
		playbackPolicy?: DeepReadonly<PlaybackPolicy>,
		logger?: Logger,
	) {
		const cache = drizzle(cacheConnection);
		this.authentication = createAuthenticationPersistence(store);
		this.acquisition = createAcquisitionPersistence(store, cache);
		this.acquisitionDownloads = createDownloadPersistence(store);
		const { sources } = createResourcesPersistence(store);
		this.identity = createReferenceStore(store);
		this.metadata = createMetadataPersistence(this.identity, cache, logger);
		this.flushMetadataAccess = this.metadata.flushAccess.bind(this.metadata);
		const tracking = createTrackingPersistence(store, cache);
		this.catalog = createCatalogPersistence(
			store,
			sources,
			cache,
			this.metadata.summaries,
		);
		const media = createMediaPersistence(store, sources, cache);
		const playback = createPlaybackPersistence(
			store,
			sources,
			playbackPolicy,
			logger,
		);
		this.flushPlaybackProgress = () => playback.playback.flush?.();

		this.tracking = tracking.tracking;
		this.localTracking = tracking.localTracking;
		this.trackingBindings = tracking.trackingBindings;
		this.trackingLists = tracking.trackingLists;
		this.trackingOperations = tracking.trackingOperations;

		this.idMappings = createMappingStore(cache);
		this.playback = playback.playback;
		this.preparation = media.preparation;
		this.inspections = media.inspections;
	}

	static open(
		dataDir: string,
		playbackPolicy?: DeepReadonly<PlaybackPolicy>,
		logger?: Logger,
		cacheDir: string | null = dataDir,
	): ApplicationDatabase {
		mkdirSync(dataDir, { recursive: true, mode: storageRules.directoryMode });
		return ApplicationDatabase.initialize(
			new Database(join(dataDir, storageRules.databaseFile)),
			playbackPolicy,
			logger,
			cacheDir ?? undefined,
		);
	}

	/** Isolated SQLite connection for consumers that do not need disk persistence. */
	static openMemory(
		playbackPolicy?: DeepReadonly<PlaybackPolicy>,
	): ApplicationDatabase {
		return ApplicationDatabase.initialize(
			new Database(":memory:"),
			playbackPolicy,
		);
	}

	private static initialize(
		connection: Database.Database,
		playbackPolicy?: DeepReadonly<PlaybackPolicy>,
		logger?: Logger,
		cacheDir?: string,
	): ApplicationDatabase {
		let cache: Database.Database | undefined;
		try {
			const fresh = isFreshStore(connection);
			if (fresh) connection.pragma("auto_vacuum = INCREMENTAL");
			connection.pragma("foreign_keys = ON");
			connection.pragma(`busy_timeout = ${databaseBusyTimeoutMs}`);
			connection.pragma("journal_mode = WAL");
			connection.pragma("synchronous = FULL");
			const store = drizzle(connection, { schema });
			migrate(store, migrationConfig);
			if ((connection.pragma("foreign_key_check") as unknown[]).length)
				throw new Error("Database schema contains invalid foreign keys.");
			if (fresh) {
				if (connection.pragma("integrity_check", { simple: true }) !== "ok")
					throw new Error("Database failed integrity check.");
				connection.pragma(`user_version = ${databaseVersion}`);
				logger?.info(
					{ event: "database.initialized", schemaVersion: databaseVersion },
					"Initialized the application database.",
				);
			}
			cache = openCacheDatabase(cacheDir, logger);
			return new ApplicationDatabase(
				connection,
				cache,
				store,
				playbackPolicy,
				logger,
			);
		} catch (error) {
			cache?.close();
			connection.close();
			throw error;
		}
	}

	startMaintenance(logger: Logger): void {
		this.retention ??= startRetention(this.connection, logger);
	}
	close(): void {
		if (!this.connection.open) return;
		clearInterval(this.retention);
		try {
			this.flushMetadataAccess();
			this.flushPlaybackProgress();
			if (!this.connection.memory) {
				this.connection.pragma("optimize");
				this.connection.pragma("wal_checkpoint(TRUNCATE)");
			}
		} finally {
			try {
				this.connection.close();
			} finally {
				this.cacheConnection.close();
			}
		}
	}
}

export function openDatabase(
	dataDir: string,
	logger: Logger,
	playbackPolicy?: DeepReadonly<PlaybackPolicy>,
	cacheDir?: string | null,
): ApplicationDatabase {
	try {
		const database = ApplicationDatabase.open(
			dataDir,
			playbackPolicy,
			logger,
			cacheDir,
		);
		logger.info(
			{
				event: "database.ready",
				schemaVersion: databaseVersion,
				busyTimeoutMs: databaseBusyTimeoutMs,
			},
			"Relational database is ready.",
		);
		database.startMaintenance(logger);
		return database;
	} catch (err) {
		logger.error(
			{ event: "database.unavailable", err },
			"Database unavailable; startup is blocked.",
		);
		throw err;
	}
}
