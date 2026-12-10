CREATE TABLE `categories` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`normalized_name` text NOT NULL,
	`key` text,
	`hue` integer NOT NULL,
	`position` integer NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`archived_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_normalized_name_active` ON `categories` (`normalized_name`) WHERE "categories"."archived_at" IS NULL;--> statement-breakpoint
ALTER TABLE `items` ADD `category_id` integer REFERENCES categories(id);--> statement-breakpoint
ALTER TABLE `items` ADD `category_source` text;