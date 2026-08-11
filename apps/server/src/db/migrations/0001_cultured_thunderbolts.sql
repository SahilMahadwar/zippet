CREATE TABLE `save` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`source_type` text NOT NULL,
	`url` text NOT NULL,
	`canonical_url` text NOT NULL,
	`title` text NOT NULL,
	`author` text,
	`preview_text` text,
	`preview_image_url` text,
	`source_data` text,
	`summary` text,
	`enrichment_status` text DEFAULT 'pending' NOT NULL,
	`enrichment_attempts` integer DEFAULT 0 NOT NULL,
	`enrichment_error` text,
	`enriched_at` integer,
	`status` text DEFAULT 'inbox' NOT NULL,
	`is_favorite` integer DEFAULT false NOT NULL,
	`saved_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `save_user_canonical_url_idx` ON `save` (`user_id`,`canonical_url`);--> statement-breakpoint
CREATE INDEX `save_user_saved_at_idx` ON `save` (`user_id`,`saved_at`);--> statement-breakpoint
CREATE INDEX `save_user_status_saved_at_idx` ON `save` (`user_id`,`status`,`saved_at`);--> statement-breakpoint
CREATE INDEX `save_enrichment_status_idx` ON `save` (`enrichment_status`,`saved_at`);