CREATE TABLE `save_content` (
	`save_id` text PRIMARY KEY NOT NULL,
	`text` text NOT NULL,
	`source` text DEFAULT 'extracted' NOT NULL,
	`extracted_at` integer NOT NULL,
	FOREIGN KEY (`save_id`) REFERENCES `save`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `save` ADD `embedded_at` integer;--> statement-breakpoint
ALTER TABLE `save` ADD `last_opened_at` integer;--> statement-breakpoint
CREATE INDEX `save_embedded_at_idx` ON `save` (`embedded_at`,`enrichment_status`);