CREATE TABLE `shops` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text,
	`home_list_id` integer,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`archived_at` text,
	FOREIGN KEY (`home_list_id`) REFERENCES `lists`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `item_stats` ADD `shop_id` integer REFERENCES shops(id);--> statement-breakpoint
ALTER TABLE `lists` ADD `shop_id` integer REFERENCES shops(id);--> statement-breakpoint
ALTER TABLE `loyalty_cards` ADD `shop_id` integer REFERENCES shops(id);--> statement-breakpoint
ALTER TABLE `trips` ADD `shop_id` integer REFERENCES shops(id);--> statement-breakpoint
-- Every list keeps its walking order in its own unnamed shop.
INSERT INTO `shops` (`home_list_id`) SELECT `id` FROM `lists` ORDER BY `id`;--> statement-breakpoint
UPDATE `lists` SET `shop_id` = (SELECT s.`id` FROM `shops` s WHERE s.`home_list_id` = `lists`.`id`);--> statement-breakpoint
UPDATE `trips` SET `shop_id` = (SELECT l.`shop_id` FROM `lists` l WHERE l.`id` = `trips`.`list_id`);--> statement-breakpoint
UPDATE `item_stats` SET `shop_id` = (SELECT l.`shop_id` FROM `lists` l WHERE l.`id` = `item_stats`.`list_id`);
