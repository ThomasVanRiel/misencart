PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_meals` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`date` text,
	`position` integer DEFAULT 0 NOT NULL,
	`recipe_id` integer,
	`title` text NOT NULL,
	`multiplier` real DEFAULT 1 NOT NULL,
	`added_by` integer,
	`status` text DEFAULT 'planned' NOT NULL,
	`status_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`added_by`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_meals`("id", "date", "position", "recipe_id", "title", "multiplier", "added_by", "status", "status_at", "created_at") SELECT "id", "date", "position", "recipe_id", "title", "multiplier", "added_by", "status", "status_at", "created_at" FROM `meals`;--> statement-breakpoint
DROP TABLE `meals`;--> statement-breakpoint
ALTER TABLE `__new_meals` RENAME TO `meals`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `meals_date` ON `meals` (`date`,`position`);--> statement-breakpoint
-- Removed meals left list entries pointing at their id, and SQLite handed that id to the next
-- meal: the new meal then claimed those entries. Unlink sources that point at no meal, or at a
-- meal created after the source was added.
UPDATE `entry_sources` SET `meal_id` = NULL WHERE `meal_id` IS NOT NULL AND NOT EXISTS (
	SELECT 1 FROM `meals` m WHERE m.`id` = `entry_sources`.`meal_id` AND m.`created_at` <= `entry_sources`.`added_at`
);
