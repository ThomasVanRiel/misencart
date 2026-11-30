CREATE TABLE `public_recipe_lines` (
	`id` integer PRIMARY KEY NOT NULL,
	`public_recipe_id` integer NOT NULL,
	`position` integer NOT NULL,
	`name` text,
	`normalized_name` text,
	`qty` text DEFAULT '[]' NOT NULL,
	`component_id` integer,
	`multiplier` real DEFAULT 1 NOT NULL,
	`optional` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`public_recipe_id`) REFERENCES `public_recipes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`component_id`) REFERENCES `public_recipes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `public_recipe_lines_recipe` ON `public_recipe_lines` (`public_recipe_id`,`position`);--> statement-breakpoint
CREATE TABLE `public_recipes` (
	`id` integer PRIMARY KEY NOT NULL,
	`household_id` integer NOT NULL,
	`source_recipe_id` integer NOT NULL,
	`name` text NOT NULL,
	`normalized_name` text NOT NULL,
	`author` text,
	`normalized_author` text,
	`servings` integer,
	`minutes` integer,
	`instructions` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`removed_at` text,
	FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `public_recipes_source` ON `public_recipes` (`household_id`,`source_recipe_id`);