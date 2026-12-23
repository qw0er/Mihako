CREATE TABLE `metadata_references` (
	`id` text PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`provider_id` text NOT NULL,
	`work_id` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `metadata_reference_work` ON `metadata_references` (`work_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `metadata_reference_work_unique` ON `metadata_references` (`work_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `metadata_reference_source` ON `metadata_references` (`provider`,`provider_id`);--> statement-breakpoint
CREATE TABLE `acquisition_subscriptions` (
	`schedule` text,
	`automatic` text,
	`created_by` text,
	`watching_account_id` text,
	`completion` text,
	`last_error` text,
	`last_error_present` integer NOT NULL,
	`work_key` text PRIMARY KEY NOT NULL,
	`feed_id` text,
	`source_input` text,
	`start_episode` integer NOT NULL,
	`profile_id` text,
	`enabled` integer NOT NULL,
	`revision` text NOT NULL,
	CONSTRAINT "acquisition_subscriptions_last_error_present_0" CHECK("acquisition_subscriptions"."last_error_present" IN (0, 1)),
	CONSTRAINT "acquisition_subscriptions_start_episode_0" CHECK("acquisition_subscriptions"."start_episode" >= 1),
	CONSTRAINT "acquisition_subscriptions_enabled_0" CHECK("acquisition_subscriptions"."enabled" IN (0, 1))
);
--> statement-breakpoint
CREATE INDEX `acquisition_subscriptions_feed` ON `acquisition_subscriptions` (`feed_id`);--> statement-breakpoint
CREATE TABLE `acquisition_destination` (
	`id` text PRIMARY KEY NOT NULL,
	`revision` text NOT NULL,
	`scope_id` text NOT NULL,
	`path` text NOT NULL,
	`connection_generation` text NOT NULL,
	`validated` integer NOT NULL,
	`visibility_verified` integer NOT NULL,
	CONSTRAINT "acquisition_destination_validated_0" CHECK("acquisition_destination"."validated" IN (0, 1)),
	CONSTRAINT "acquisition_destination_visibility_verified_0" CHECK("acquisition_destination"."visibility_verified" IN (0, 1)),
	CONSTRAINT "acquisition_destination_singleton" CHECK("acquisition_destination"."id" = 'default')
);
--> statement-breakpoint
CREATE TABLE `acquisition_directories` (
	`work_key` text PRIMARY KEY NOT NULL,
	`directory` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `acquisition_directories_directory_unique` ON `acquisition_directories` (`directory`);--> statement-breakpoint
CREATE TABLE `acquisition_episode_claims` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL,
	`work_key` text NOT NULL,
	`episode` integer NOT NULL,
	`live` integer NOT NULL,
	`accepted_target` text,
	`transfer_id` text,
	`ingestion` text NOT NULL,
	`source_identity` text,
	`association_review` text,
	FOREIGN KEY (`request_id`) REFERENCES `acquisition_requests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`transfer_id`) REFERENCES `acquisition_transfers`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "acquisition_claim_episode" CHECK("acquisition_episode_claims"."episode" >= 1),
	CONSTRAINT "acquisition_claim_live" CHECK("acquisition_episode_claims"."live" IN (0, 1)),
	CONSTRAINT "acquisition_claim_ingestion" CHECK("acquisition_episode_claims"."ingestion" IN ('not-ready', 'pending', 'validating', 'review', 'failed', 'available')),
	CONSTRAINT "acquisition_claim_evidence" CHECK(("acquisition_episode_claims"."accepted_target" IS NULL OR json_valid("acquisition_episode_claims"."accepted_target")) AND ("acquisition_episode_claims"."source_identity" IS NULL OR json_valid("acquisition_episode_claims"."source_identity")))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `acquisition_live_episode_claim` ON `acquisition_episode_claims` (`work_key`,`episode`) WHERE "acquisition_episode_claims"."live" = 1;--> statement-breakpoint
CREATE INDEX `acquisition_claims_work_episode` ON `acquisition_episode_claims` (`work_key`,`episode`);--> statement-breakpoint
CREATE INDEX `acquisition_claims_transfer` ON `acquisition_episode_claims` (`transfer_id`);--> statement-breakpoint
CREATE INDEX `acquisition_claims_request` ON `acquisition_episode_claims` (`request_id`);--> statement-breakpoint
CREATE TABLE `acquisition_manual_episode_sources` (
	`request_id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`content` blob NOT NULL,
	`plan` text NOT NULL,
	FOREIGN KEY (`request_id`) REFERENCES `acquisition_requests`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "acquisition_manual_episode_source_kind" CHECK("acquisition_manual_episode_sources"."kind" IN ('magnet', 'bytes')),
	CONSTRAINT "acquisition_manual_episode_source_plan" CHECK(json_valid("acquisition_manual_episode_sources"."plan"))
);
--> statement-breakpoint
CREATE TABLE `acquisition_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`revision` text NOT NULL,
	`candidate_id` text NOT NULL,
	`title` text NOT NULL,
	`unresolved_hash` text,
	`expected_hash` text,
	`source` text NOT NULL,
	`destination_revision` text NOT NULL,
	`destination_scope_id` text NOT NULL,
	`destination_path` text NOT NULL,
	`destination_connection_generation` text NOT NULL,
	`destination_validated` integer NOT NULL,
	`destination_visibility_verified` integer NOT NULL,
	`directory` text NOT NULL,
	`origin` text NOT NULL,
	`one_off` text,
	`subscription_revision` text,
	`state` text NOT NULL,
	`error` text,
	`attempts` integer NOT NULL,
	`next_attempt_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`last_command_id` text,
	`last_command_kind` text,
	CONSTRAINT "acquisition_request_origin" CHECK("acquisition_requests"."origin" IN ('subscription', 'one-off')),
	CONSTRAINT "acquisition_request_one_off" CHECK("acquisition_requests"."one_off" IS NULL OR json_valid("acquisition_requests"."one_off")),
	CONSTRAINT "acquisition_request_state" CHECK("acquisition_requests"."state" IN ('discovering', 'pending', 'submitting', 'unknown', 'bound', 'blocked', 'missing', 'available')),
	CONSTRAINT "acquisition_request_destination_flags" CHECK("acquisition_requests"."destination_validated" IN (0, 1) AND "acquisition_requests"."destination_visibility_verified" IN (0, 1)),
	CONSTRAINT "acquisition_request_times" CHECK("acquisition_requests"."attempts" >= 0 AND "acquisition_requests"."next_attempt_at" >= 0 AND "acquisition_requests"."created_at" >= 0 AND "acquisition_requests"."updated_at" >= 0),
	CONSTRAINT "acquisition_request_last_command" CHECK(("acquisition_requests"."last_command_id" IS NULL AND "acquisition_requests"."last_command_kind" IS NULL) OR ("acquisition_requests"."last_command_id" IS NOT NULL AND "acquisition_requests"."last_command_kind" IS NOT NULL AND "acquisition_requests"."last_command_kind" IN ('acquisition', 'import')))
);
--> statement-breakpoint
CREATE INDEX `acquisition_requests_due` ON `acquisition_requests` (`state`,`next_attempt_at`,`id`);--> statement-breakpoint
CREATE TABLE `acquisition_transfer_file_targets` (
	`declined` integer DEFAULT false NOT NULL,
	`file_id` text NOT NULL,
	`claim_id` text NOT NULL,
	`accepted_target` text,
	PRIMARY KEY(`file_id`, `claim_id`),
	FOREIGN KEY (`file_id`) REFERENCES `acquisition_transfer_files`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`claim_id`) REFERENCES `acquisition_episode_claims`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "acquisition_file_target_evidence" CHECK("acquisition_transfer_file_targets"."accepted_target" IS NULL OR json_valid("acquisition_transfer_file_targets"."accepted_target"))
);
--> statement-breakpoint
CREATE INDEX `acquisition_file_targets_claim` ON `acquisition_transfer_file_targets` (`claim_id`);--> statement-breakpoint
CREATE TABLE `acquisition_transfer_files` (
	`id` text PRIMARY KEY NOT NULL,
	`transfer_id` text NOT NULL,
	`file_index` integer,
	`path` text NOT NULL,
	`size_bytes` integer,
	`progress` real,
	`role` text NOT NULL,
	`desired_selected` integer NOT NULL,
	`observed_selected` integer,
	`video_file_id` text,
	`source_identity` text,
	`ingestion` text NOT NULL,
	FOREIGN KEY (`transfer_id`) REFERENCES `acquisition_transfers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`video_file_id`) REFERENCES `acquisition_transfer_files`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "acquisition_file_path" CHECK(length("acquisition_transfer_files"."path") > 0),
	CONSTRAINT "acquisition_file_metadata" CHECK("acquisition_transfer_files"."file_index" >= 0 AND "acquisition_transfer_files"."size_bytes" >= 0),
	CONSTRAINT "acquisition_file_role" CHECK(("acquisition_transfer_files"."role" = 'video' AND "acquisition_transfer_files"."video_file_id" IS NULL) OR ("acquisition_transfer_files"."role" = 'subtitle' AND "acquisition_transfer_files"."video_file_id" IS NOT NULL)),
	CONSTRAINT "acquisition_file_flags" CHECK("acquisition_transfer_files"."desired_selected" IN (0, 1) AND ("acquisition_transfer_files"."observed_selected" IS NULL OR "acquisition_transfer_files"."observed_selected" IN (0, 1))),
	CONSTRAINT "acquisition_file_ingestion" CHECK("acquisition_transfer_files"."ingestion" IN ('not-ready', 'pending', 'validating', 'review', 'failed', 'available')),
	CONSTRAINT "acquisition_file_source_identity" CHECK("acquisition_transfer_files"."source_identity" IS NULL OR json_valid("acquisition_transfer_files"."source_identity"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `acquisition_file_path_per_transfer` ON `acquisition_transfer_files` (`transfer_id`,`path`);--> statement-breakpoint
CREATE UNIQUE INDEX `acquisition_file_index_per_transfer` ON `acquisition_transfer_files` (`transfer_id`,`file_index`);--> statement-breakpoint
CREATE TABLE `acquisition_transfers` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL,
	`owner_key` text NOT NULL,
	`hash` text NOT NULL,
	`owned` integer NOT NULL,
	`source` text NOT NULL,
	`destination_revision` text NOT NULL,
	`destination_scope_id` text NOT NULL,
	`destination_path` text NOT NULL,
	`destination_connection_generation` text NOT NULL,
	`destination_validated` integer NOT NULL,
	`destination_visibility_verified` integer NOT NULL,
	`directory` text NOT NULL,
	`state` text,
	`progress` real,
	`observed_at` integer,
	`selection_mode` text DEFAULT 'all' NOT NULL,
	`selection_revision` text NOT NULL,
	`selection_manifest` text,
	`pending_selection` text,
	`observed_selection` text,
	FOREIGN KEY (`request_id`) REFERENCES `acquisition_requests`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "acquisition_transfer_hash" CHECK(length("acquisition_transfers"."hash") = 40 AND "acquisition_transfers"."hash" NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "acquisition_transfer_flags" CHECK("acquisition_transfers"."owned" IN (0, 1) AND "acquisition_transfers"."destination_validated" IN (0, 1) AND "acquisition_transfers"."destination_visibility_verified" IN (0, 1)),
	CONSTRAINT "acquisition_transfer_progress" CHECK("acquisition_transfers"."progress" BETWEEN 0 AND 1),
	CONSTRAINT "acquisition_transfer_selection_mode" CHECK("acquisition_transfers"."selection_mode" IN ('all', 'files')),
	CONSTRAINT "acquisition_transfer_observed_selection" CHECK("acquisition_transfers"."observed_selection" IS NULL OR json_valid("acquisition_transfers"."observed_selection"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `acquisition_transfer_ownership` ON `acquisition_transfers` (`destination_connection_generation`,`hash`) WHERE "acquisition_transfers"."owned" = 1;--> statement-breakpoint
CREATE INDEX `acquisition_transfers_request` ON `acquisition_transfers` (`request_id`);--> statement-breakpoint
CREATE TABLE `acquisition_sources` (
	`id` text PRIMARY KEY NOT NULL,
	`binding` text NOT NULL,
	`enabled` integer NOT NULL,
	`failures` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `acquisition_authorizations` (
	`work_key` text PRIMARY KEY NOT NULL,
	`feed_id` text NOT NULL,
	`start_episode` integer NOT NULL,
	`destination_revision` text NOT NULL,
	`connection_generation` text NOT NULL,
	CONSTRAINT "acquisition_authorizations_start_episode_0" CHECK("acquisition_authorizations"."start_episode" >= 1)
);
--> statement-breakpoint
CREATE TABLE `acquisition_watching_members` (
	`account_id` text NOT NULL,
	`work_key` text NOT NULL,
	`revision` text NOT NULL,
	`title` text NOT NULL,
	`excluded` integer NOT NULL,
	`paused` integer NOT NULL,
	`subscription_revision` text,
	`grant_id` text,
	`start_episode` integer,
	`reason` text NOT NULL,
	`retry_at` integer NOT NULL,
	PRIMARY KEY(`account_id`, `work_key`),
	CONSTRAINT "acquisition_watching_excluded" CHECK("acquisition_watching_members"."excluded" IN (0,1)),
	CONSTRAINT "acquisition_watching_paused" CHECK("acquisition_watching_members"."paused" IN (0,1)),
	CONSTRAINT "acquisition_watching_start" CHECK("acquisition_watching_members"."start_episode" IS NULL OR "acquisition_watching_members"."start_episode" >= 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `acquisition_watching_owner` ON `acquisition_watching_members` (`work_key`) WHERE "acquisition_watching_members"."subscription_revision" IS NOT NULL;--> statement-breakpoint
CREATE TABLE `acquisition_watching_policy` (
	`id` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	CONSTRAINT "acquisition_watching_policy_singleton" CHECK("acquisition_watching_policy"."id" = 'default')
);
--> statement-breakpoint
CREATE TABLE `catalog_associations` (
	`id` text PRIMARY KEY NOT NULL,
	`source_id` text NOT NULL,
	`episode_id` text NOT NULL,
	`raw_numbers` text DEFAULT '[]' NOT NULL,
	`reason` text NOT NULL,
	`operation_key` text NOT NULL,
	`offset` integer NOT NULL,
	FOREIGN KEY (`source_id`) REFERENCES `media_sources`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`episode_id`) REFERENCES `catalog_episodes`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "catalog_associations_raw_numbers" CHECK(json_valid("catalog_associations"."raw_numbers"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `catalog_source_episode` ON `catalog_associations` (`source_id`,`episode_id`);--> statement-breakpoint
CREATE INDEX `catalog_episode_sources` ON `catalog_associations` (`episode_id`);--> statement-breakpoint
CREATE TABLE `catalog_episodes` (
	`id` text PRIMARY KEY NOT NULL,
	`work_id` text NOT NULL,
	`kind` text NOT NULL,
	`number` text NOT NULL,
	`label` text NOT NULL,
	`provenance` text NOT NULL,
	FOREIGN KEY (`work_id`) REFERENCES `catalog_works`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "catalog_episode_kind" CHECK("catalog_episodes"."kind" IN ('regular', 'special', 'movie')),
	CONSTRAINT "catalog_episode_provenance" CHECK("catalog_episodes"."provenance" IN ('confirmed', 'count-derived'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `catalog_episode_identity` ON `catalog_episodes` (`work_id`,`kind`,`number`);--> statement-breakpoint
CREATE TABLE `catalog_provider_links` (
	`work_id` text PRIMARY KEY NOT NULL,
	`metadata_work_id` text NOT NULL,
	`snapshot_id` text NOT NULL,
	FOREIGN KEY (`work_id`) REFERENCES `catalog_works`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX `catalog_metadata_identity` ON `catalog_provider_links` (`metadata_work_id`);--> statement-breakpoint
CREATE TABLE `catalog_reviews` (
	`decision_at` integer DEFAULT 0 NOT NULL,
	`id` text PRIMARY KEY NOT NULL,
	`available` integer NOT NULL,
	`revision` integer NOT NULL,
	`decision` text NOT NULL,
	`decision_origin` text,
	`acquisition` text,
	`reason` text,
	`identification_fingerprint` text,
	FOREIGN KEY (`id`) REFERENCES `media_sources`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "catalog_reviews_origin" CHECK(("catalog_reviews"."decision" = 'pending' AND "catalog_reviews"."decision_origin" IS NULL) OR ("catalog_reviews"."decision" <> 'pending' AND "catalog_reviews"."decision_origin" IS NOT NULL AND "catalog_reviews"."decision_origin" IN ('manual','identification','acquisition'))),
	CONSTRAINT "catalog_reviews_available_0" CHECK("catalog_reviews"."available" IN (0, 1)),
	CONSTRAINT "catalog_reviews_revision_0" CHECK("catalog_reviews"."revision" >= 0),
	CONSTRAINT "catalog_reviews_decision_0" CHECK("catalog_reviews"."decision" IN ('pending', 'confirmed', 'rejected'))
);
--> statement-breakpoint
CREATE INDEX `catalog_reviews_decision` ON `catalog_reviews` (`decision`,`id`);--> statement-breakpoint
CREATE TABLE `catalog_works` (
	`id` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "catalog_works_revision_0" CHECK("catalog_works"."revision" >= 0)
);
--> statement-breakpoint
CREATE TABLE `preparation_tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`source_id` text NOT NULL,
	`execution_plan_id` text NOT NULL,
	`profile_id` text NOT NULL,
	`profile_fingerprint` text NOT NULL,
	`filename` text NOT NULL,
	`extended_snapshot` text NOT NULL,
	`origin` text DEFAULT 'manual' NOT NULL,
	`preset_id` text,
	`preset_fingerprint` text,
	`status` text NOT NULL,
	`created_at_ms` integer NOT NULL,
	`updated_at_ms` integer NOT NULL,
	FOREIGN KEY (`source_id`) REFERENCES `media_sources`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "preparation_snapshot" CHECK(json_valid("preparation_tasks"."extended_snapshot")),
	CONSTRAINT "preparation_tasks_status_0" CHECK("preparation_tasks"."status" IN ('queued', 'processing', 'cancelling', 'ready'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `preparation_tasks_execution_plan_id_unique` ON `preparation_tasks` (`execution_plan_id`);--> statement-breakpoint
CREATE INDEX `preparation_queue` ON `preparation_tasks` (`status`,`updated_at_ms`,`id`);--> statement-breakpoint
CREATE INDEX `preparation_source` ON `preparation_tasks` (`source_id`);--> statement-breakpoint
CREATE TABLE `prepared_artifacts` (
	`id` text PRIMARY KEY NOT NULL,
	`task_id` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`mime_type` text NOT NULL,
	`info` text,
	FOREIGN KEY (`task_id`) REFERENCES `preparation_tasks`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "prepared_size" CHECK("prepared_artifacts"."size_bytes" > 0),
	CONSTRAINT "prepared_info" CHECK("prepared_artifacts"."info" IS NULL OR json_valid("prepared_artifacts"."info"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `prepared_artifacts_task_id_unique` ON `prepared_artifacts` (`task_id`);--> statement-breakpoint
CREATE TABLE `playback_completions` (
	`id` text PRIMARY KEY NOT NULL,
	`source_id` text NOT NULL,
	`attempted_at` integer NOT NULL,
	`context_version` integer NOT NULL,
	`context_account_id` text NOT NULL,
	`context_generation` text NOT NULL,
	`context_manual_version` integer NOT NULL,
	`context_file_id` text NOT NULL,
	`context_source_version` text NOT NULL,
	`context_review_id` text NOT NULL,
	`context_mapping_revision` integer NOT NULL,
	`context_episode_id` text NOT NULL,
	`context_media_id` text NOT NULL,
	`context_episode` integer NOT NULL,
	`outcome_state` text NOT NULL,
	`outcome_reason` text NOT NULL,
	`outcome_operation_id` text,
	`outcome_revision` integer,
	FOREIGN KEY (`source_id`) REFERENCES `media_sources`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "playback_context_version" CHECK("playback_completions"."context_version" = 2),
	CONSTRAINT "playback_context_values" CHECK("playback_completions"."context_manual_version" >= 0 AND "playback_completions"."context_mapping_revision" >= 0 AND "playback_completions"."context_episode" >= 1),
	CONSTRAINT "playback_completions_attempted_at_0" CHECK("playback_completions"."attempted_at" >= 0),
	CONSTRAINT "playback_completions_outcome_state_0" CHECK("playback_completions"."outcome_state" IN ('pending', 'accepted', 'ignored', 'unavailable')),
	CONSTRAINT "playback_completions_outcome_revision_0" CHECK("playback_completions"."outcome_revision" >= 0)
);
--> statement-breakpoint
CREATE INDEX `playback_completion_delivery` ON `playback_completions` (`outcome_state`,`attempted_at`,`id`);--> statement-breakpoint
CREATE INDEX `playback_completion_source` ON `playback_completions` (`source_id`);--> statement-breakpoint
CREATE TABLE `playback_progress` (
	`source_id` text PRIMARY KEY NOT NULL,
	`position_ms` integer DEFAULT 0 NOT NULL,
	`duration_ms` integer,
	`completed` integer,
	`last_viewed_at_ms` integer,
	`generation` integer DEFAULT 1 NOT NULL,
	`last_sequence` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`source_id`) REFERENCES `media_sources`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "progress_position" CHECK("playback_progress"."position_ms" >= 0),
	CONSTRAINT "progress_duration" CHECK("playback_progress"."duration_ms" IS NULL OR ("playback_progress"."duration_ms" > 0 AND "playback_progress"."position_ms" <= "playback_progress"."duration_ms")),
	CONSTRAINT "progress_generation" CHECK("playback_progress"."generation" >= 1),
	CONSTRAINT "progress_sequence" CHECK("playback_progress"."last_sequence" >= 0)
);
--> statement-breakpoint
CREATE INDEX `progress_recent` ON `playback_progress` ("last_viewed_at_ms" desc,`source_id`);--> statement-breakpoint
CREATE TABLE `media_sources` (
	`id` text PRIMARY KEY NOT NULL,
	`root_id` text NOT NULL,
	`file_id` text NOT NULL,
	`relative_path` text NOT NULL,
	`source_version` text NOT NULL,
	`created_at_ms` integer NOT NULL,
	FOREIGN KEY (`root_id`) REFERENCES `resource_roots`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX `media_sources_identity` ON `media_sources` (`root_id`,`file_id`,`source_version`);--> statement-breakpoint
CREATE INDEX `media_sources_root` ON `media_sources` (`root_id`,`id`);--> statement-breakpoint
CREATE TABLE `resource_roots` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at_ms` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `auth_device_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`token_hash` text NOT NULL,
	`fingerprint` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `auth_device_sessions_token_hash_unique` ON `auth_device_sessions` (`token_hash`);--> statement-breakpoint
CREATE INDEX `auth_device_sessions_expiry` ON `auth_device_sessions` (`expires_at`);--> statement-breakpoint
CREATE TABLE `local_tracking_entries` (
	`work_key` text PRIMARY KEY NOT NULL,
	`status` text NOT NULL,
	`progress` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`title` text,
	CONSTRAINT "local_tracking_status" CHECK("local_tracking_entries"."status" IN ('watching', 'planned', 'completed', 'paused', 'dropped', 'rewatching')),
	CONSTRAINT "local_tracking_progress" CHECK("local_tracking_entries"."progress" BETWEEN 0 AND 9007199254740991)
);
--> statement-breakpoint
CREATE TABLE `tracking_bindings` (
	`source_key` text NOT NULL,
	`target_provider` text NOT NULL,
	`target_media_id` text NOT NULL,
	`episode_offset` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`source_key`, `target_provider`),
	CONSTRAINT "tracking_bindings_offset" CHECK("tracking_bindings"."episode_offset" >= -5000 AND "tracking_bindings"."episode_offset" <= 5000)
);
--> statement-breakpoint
CREATE INDEX `tracking_bindings_target` ON `tracking_bindings` (`target_provider`,`target_media_id`);--> statement-breakpoint
CREATE TABLE `tracking_connection` (
	`id` integer PRIMARY KEY NOT NULL,
	`provider_key` text DEFAULT 'anilist' NOT NULL,
	`local_selected` integer DEFAULT false NOT NULL,
	`backend_generation` text,
	`generation` text NOT NULL,
	`account_id` text,
	`account_name` text,
	`credential_id` text,
	`state` text NOT NULL,
	`checked_at` integer,
	CONSTRAINT "tracking_connection_singleton" CHECK("tracking_connection"."id" = 1),
	CONSTRAINT "tracking_connection_state" CHECK("tracking_connection"."state" IN ('disconnected', 'connected', 'authorization-required')),
	CONSTRAINT "tracking_connection_account" CHECK(("tracking_connection"."account_id" IS NULL) = ("tracking_connection"."account_name" IS NULL)),
	CONSTRAINT "tracking_connection_credentials" CHECK("tracking_connection"."state" <> 'connected' OR ("tracking_connection"."account_id" IS NOT NULL AND "tracking_connection"."credential_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE `tracking_intent_versions` (
	`account_id` text NOT NULL,
	`media_id` text NOT NULL,
	`manual_version` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`account_id`, `media_id`),
	CONSTRAINT "tracking_manual_version" CHECK("tracking_intent_versions"."manual_version" >= 0)
);
--> statement-breakpoint
CREATE TABLE `tracking_operations` (
	`origin` text NOT NULL,
	`command_id` text NOT NULL,
	`intent_at` integer NOT NULL,
	`target_present` integer NOT NULL,
	`target_file_id` text,
	`target_source_version` text,
	`target_review_id` text,
	`target_mapping_revision` integer,
	`target_episode_id` text,
	`target_media_id` text,
	`target_episode` integer,
	`decision_reason` text,
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`media_id` text NOT NULL,
	`revision` integer NOT NULL,
	`baseline_present` integer NOT NULL,
	`baseline_id` text,
	`baseline_progress` integer,
	`baseline_status` text,
	`baseline_updated_at` integer,
	`desired_progress` integer,
	`desired_status` text,
	`state` text NOT NULL,
	`remote_present` integer NOT NULL,
	`remote_id` text,
	`remote_progress` integer,
	`remote_status` text,
	`remote_updated_at` integer,
	`attempt_present` integer NOT NULL,
	`attempt_revision` integer,
	`attempt_episode_baseline` text,
	`attempt_automatic` integer,
	`attempt_baseline_present` integer NOT NULL,
	`attempt_baseline_id` text,
	`attempt_baseline_progress` integer,
	`attempt_baseline_status` text,
	`attempt_baseline_updated_at` integer,
	`attempt_desired_progress` integer,
	`attempt_desired_status` text,
	`attempts` integer NOT NULL,
	`retry_at` integer,
	`error` text,
	`updated_at` integer NOT NULL,
	CONSTRAINT "tracking_operations_origin_0" CHECK("tracking_operations"."origin" IN ('manual-detail', 'manual-player', 'automatic')),
	CONSTRAINT "tracking_operations_target_present_0" CHECK("tracking_operations"."target_present" IN (0, 1)),
	CONSTRAINT "tracking_operations_target_mapping_revision_0" CHECK("tracking_operations"."target_mapping_revision" >= 0),
	CONSTRAINT "tracking_operations_target_episode_0" CHECK("tracking_operations"."target_episode" >= 1),
	CONSTRAINT "tracking_operations_decision_reason_0" CHECK("tracking_operations"."decision_reason" IN ('skipped-episodes', 'initial-status-required')),
	CONSTRAINT "tracking_operations_revision_0" CHECK("tracking_operations"."revision" >= 0),
	CONSTRAINT "tracking_operations_baseline_present_0" CHECK("tracking_operations"."baseline_present" IN (0, 1)),
	CONSTRAINT "tracking_operations_baseline_progress_0" CHECK("tracking_operations"."baseline_progress" >= 0),
	CONSTRAINT "tracking_operations_baseline_status_0" CHECK("tracking_operations"."baseline_status" IN ('watching', 'planned', 'completed', 'paused', 'dropped', 'rewatching')),
	CONSTRAINT "tracking_operations_desired_progress_0" CHECK("tracking_operations"."desired_progress" >= 0),
	CONSTRAINT "tracking_operations_desired_status_0" CHECK("tracking_operations"."desired_status" IN ('watching', 'planned', 'completed', 'paused', 'dropped', 'rewatching')),
	CONSTRAINT "tracking_operations_state_0" CHECK("tracking_operations"."state" IN ('decision-required', 'pending', 'submitting', 'failed', 'conflict', 'authorization-required', 'succeeded', 'cancelled')),
	CONSTRAINT "tracking_operations_remote_present_0" CHECK("tracking_operations"."remote_present" IN (0, 1)),
	CONSTRAINT "tracking_operations_remote_progress_0" CHECK("tracking_operations"."remote_progress" >= 0),
	CONSTRAINT "tracking_operations_remote_status_0" CHECK("tracking_operations"."remote_status" IN ('watching', 'planned', 'completed', 'paused', 'dropped', 'rewatching')),
	CONSTRAINT "tracking_operations_attempt_present_0" CHECK("tracking_operations"."attempt_present" IN (0, 1)),
	CONSTRAINT "tracking_operations_attempt_revision_0" CHECK("tracking_operations"."attempt_revision" >= 0),
	CONSTRAINT "tracking_operations_attempt_baseline_present_0" CHECK("tracking_operations"."attempt_baseline_present" IN (0, 1)),
	CONSTRAINT "tracking_operations_attempt_baseline_progress_0" CHECK("tracking_operations"."attempt_baseline_progress" >= 0),
	CONSTRAINT "tracking_operations_attempt_baseline_status_0" CHECK("tracking_operations"."attempt_baseline_status" IN ('watching', 'planned', 'completed', 'paused', 'dropped', 'rewatching')),
	CONSTRAINT "tracking_operations_attempt_desired_progress_0" CHECK("tracking_operations"."attempt_desired_progress" >= 0),
	CONSTRAINT "tracking_operations_attempt_desired_status_0" CHECK("tracking_operations"."attempt_desired_status" IN ('watching', 'planned', 'completed', 'paused', 'dropped', 'rewatching')),
	CONSTRAINT "tracking_operations_attempts_0" CHECK("tracking_operations"."attempts" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tracking_operations_account_media` ON `tracking_operations` (`account_id`,`media_id`);--> statement-breakpoint
CREATE INDEX `tracking_operations_due` ON `tracking_operations` (`account_id`,`state`,`retry_at`);