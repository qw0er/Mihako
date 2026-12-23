import { randomUUID } from "node:crypto";

import { join } from "node:path";
import { Type } from "typebox";
import { Check } from "typebox/value";
import {
	readPrivateConfiguration,
	writePrivateConfiguration,
} from "../../platform/private-configuration-file.js";
import { DomainError } from "../../shared/errors.js";
import type { JackettBootstrapState, JackettConfiguration } from "./model.js";

const bootstrapStateSchema = Type.Object({
	version: Type.Literal(1),
	instance: Type.Union([Type.String(), Type.Null()]),
	phase: Type.Union([
		Type.Literal("pending"),
		Type.Literal("attempted"),
		Type.Literal("complete"),
		Type.Literal("manual"),
	]),
});

const jackettConfigurationSchema = Type.Object({
	version: Type.Literal(1),
	generation: Type.String({ minLength: 1, maxLength: 64 }),
	configured: Type.Optional(Type.Boolean()),
	bootstrap: Type.Optional(bootstrapStateSchema),
	connection: Type.Union([
		Type.Null(),
		Type.Object({
			url: Type.String({ minLength: 1, maxLength: 2048 }),
			apiKey: Type.Union([
				Type.Null(),
				Type.String({ minLength: 1, maxLength: 4096 }),
			]),
			origin: Type.Union([Type.Literal("bundled"), Type.Literal("external")]),
			indexers: Type.Array(Type.String({ minLength: 1, maxLength: 80 }), {
				maxItems: 32,
			}),
		}),
	]),
});

/** Private plaintext credentials and bootstrap state; never part of settings.json. */
export class JackettConfigurationFile {
	private readonly path: string;

	constructor(dataDir: string) {
		this.path = join(dataDir, "acquisition", "jackett.json");
	}
	read(): Promise<JackettConfiguration | null> {
		return readPrivateConfiguration(
			this.path,
			(value): value is JackettConfiguration =>
				Check(jackettConfigurationSchema, value),
			() =>
				new DomainError(
					"ACQUISITION_UNAVAILABLE",
					"Jackett configuration could not be read.",
				),
		);
	}
	async write(value: JackettConfiguration): Promise<void> {
		let merged = value;
		if (value.bootstrap === undefined) {
			const existing = await this.read().catch(() => null);
			if (existing?.bootstrap)
				merged = { ...value, bootstrap: existing.bootstrap };
		}
		await writePrivateConfiguration(
			this.path,
			merged,
			() =>
				new DomainError(
					"ACQUISITION_UNAVAILABLE",
					"Jackett configuration could not be saved.",
				),
		);
	}
	async readBootstrap(): Promise<JackettBootstrapState | null> {
		return (await this.read())?.bootstrap ?? null;
	}
	async writeBootstrap(state: JackettBootstrapState): Promise<void> {
		const existing = await this.read().catch(() => null);
		const next: JackettConfiguration = existing
			? { ...existing, bootstrap: state }
			: {
					version: 1,
					generation: randomUUID(),
					configured: false,
					bootstrap: state,
					connection: null,
				};
		await writePrivateConfiguration(
			this.path,
			next,
			() =>
				new DomainError(
					"ACQUISITION_UNAVAILABLE",
					"Jackett configuration could not be saved.",
				),
		);
	}
}
