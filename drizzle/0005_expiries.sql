CREATE TABLE `expiries` (
	`id` integer PRIMARY KEY NOT NULL,
	`item_id` integer NOT NULL,
	`entry_id` integer,
	`meal_id` integer,
	`date` text NOT NULL,
	`kind` text NOT NULL,
	`created_by` integer,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`item_id`) REFERENCES `items`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `expiries_item` ON `expiries` (`item_id`);