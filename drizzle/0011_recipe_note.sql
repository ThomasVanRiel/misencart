ALTER TABLE `recipes` ADD `note` text;--> statement-breakpoint
ALTER TABLE `recipes` ADD `note_by` integer REFERENCES members(id);--> statement-breakpoint
ALTER TABLE `recipes` ADD `note_at` text;