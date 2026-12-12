-- Families from before the family language existed named everything in Dutch. A brand-new
-- database (no members or products yet) gets its language from the seed instead.
INSERT OR IGNORE INTO `settings` (`key`, `value`)
SELECT 'language', 'nl'
WHERE EXISTS (SELECT 1 FROM `members`) OR EXISTS (SELECT 1 FROM `items`);
