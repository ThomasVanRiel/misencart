CREATE TABLE `recipe_components` (
	`id` integer PRIMARY KEY NOT NULL,
	`recipe_id` integer NOT NULL,
	`component_id` integer NOT NULL,
	`multiplier` real DEFAULT 1 NOT NULL,
	`optional` integer DEFAULT false NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`component_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `recipe_components_recipe` ON `recipe_components` (`recipe_id`,`position`);--> statement-breakpoint
CREATE INDEX `recipe_components_component` ON `recipe_components` (`component_id`);--> statement-breakpoint
CREATE TABLE `recipe_flat` (
	`recipe_id` integer NOT NULL,
	`item_id` integer NOT NULL,
	`qty` text DEFAULT '[]' NOT NULL,
	`optional` integer DEFAULT false NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`recipe_id`, `item_id`),
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`item_id`) REFERENCES `items`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `recipe_flat_item` ON `recipe_flat` (`item_id`);--> statement-breakpoint
ALTER TABLE `recipe_ingredients` ADD `linked_name` text;--> statement-breakpoint
ALTER TABLE `recipes` ADD `minutes` integer;--> statement-breakpoint
ALTER TABLE `recipes` ADD `linked_public_id` integer;--> statement-breakpoint
ALTER TABLE `recipes` ADD `linked_version` text;--> statement-breakpoint
INSERT INTO `recipe_flat` (`recipe_id`, `item_id`, `qty`, `optional`, `position`) SELECT `recipe_id`, `item_id`, `qty`, `optional`, min(`position`) FROM `recipe_ingredients` GROUP BY `recipe_id`, `item_id`;
