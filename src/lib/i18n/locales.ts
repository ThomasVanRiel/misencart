/** The UI languages; a module of its own so the service worker can use it (no DOM there). */
export const LOCALES = ['en', 'nl', 'fr'] as const;
export type Locale = (typeof LOCALES)[number];
