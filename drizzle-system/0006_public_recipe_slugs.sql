CREATE TABLE `public_recipe_slugs` (
	`slug` text PRIMARY KEY NOT NULL,
	`public_recipe_id` integer NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`public_recipe_id`) REFERENCES `public_recipes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `public_recipes` ADD `slug` text;