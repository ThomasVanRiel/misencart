ALTER TABLE `api_tokens` ADD `locale` text DEFAULT 'en' NOT NULL;--> statement-breakpoint
-- connections made before this answered in Dutch; keep them that way
UPDATE `api_tokens` SET `locale` = 'nl';
