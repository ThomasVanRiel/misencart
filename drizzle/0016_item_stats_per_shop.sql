PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_item_stats` (
	`item_id` integer NOT NULL,
	`shop_id` integer NOT NULL,
	`order_pos` real NOT NULL,
	`order_weight` integer NOT NULL,
	`gap_score` real DEFAULT 0 NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	PRIMARY KEY(`item_id`, `shop_id`),
	FOREIGN KEY (`item_id`) REFERENCES `items`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_item_stats`("item_id", "shop_id", "order_pos", "order_weight", "gap_score", "updated_at") SELECT "item_id", "shop_id", "order_pos", "order_weight", "gap_score", "updated_at" FROM `item_stats`;--> statement-breakpoint
DROP TABLE `item_stats`;--> statement-breakpoint
ALTER TABLE `__new_item_stats` RENAME TO `item_stats`;--> statement-breakpoint
PRAGMA foreign_keys=ON;