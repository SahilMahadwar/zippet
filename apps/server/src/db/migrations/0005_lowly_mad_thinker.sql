CREATE TABLE `for_you_dismissal` (
	`user_id` text NOT NULL,
	`save_id` text NOT NULL,
	`dismissed_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `save_id`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`save_id`) REFERENCES `save`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `for_you_dismissal_user_dismissed_at_idx` ON `for_you_dismissal` (`user_id`,`dismissed_at`);