import type { MetadataSnapshot } from "./model.js";
import type { WorkDetails } from "./source-model.js";

export type ArtworkEvidence = Partial<Record<"cover" | "banner", WorkDetails>>;

interface PeerSnapshotProof {
	peer: WorkDetails["reference"];
	snapshotId: string;
}

export interface CollaborationEvidence {
	capability: string;
	verificationVersion?: string;
	originSnapshotId: string;
	peers: PeerSnapshotProof[];
}

export interface ProjectDocument {
	/** Durable proofs apply only while origin and participating peer snapshots remain unchanged. */
	evidences?: CollaborationEvidence[];
	project: MetadataSnapshot;
	sourceIds: string[];
	artwork: ArtworkEvidence;
}
