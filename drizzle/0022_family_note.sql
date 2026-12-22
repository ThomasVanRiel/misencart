CREATE TABLE `family_note` (
	`id` integer PRIMARY KEY NOT NULL,
	`note` text NOT NULL,
	`member_id` integer,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE no action
);
