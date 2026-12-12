/**
 * The family's language: the language its product, category and recipe names are in. Set from
 * the device that created the family (families from before it existed are Dutch, see migration
 * 0019) and changeable in Settings. It decides what a new family starts with (staples,
 * categories) and what a pasted recipe's ingredient names are translated to. The screens follow
 * each device's own language instead (`t`).
 */
import { eq } from 'drizzle-orm';
import { isLocale, type Locale } from '../../i18n/index';
import { logEvent, type Actor, type Tx } from '../list/mutations';
import type { Db } from './client';
import { settings } from './schema';

type Reader = Db | Tx;

export const LANGUAGE_KEY = 'language';

/** The stored language, or null on a database that has none yet (before the first seed). */
export function storedFamilyLanguage(db: Reader): Locale | null {
	const value = db.select().from(settings).where(eq(settings.key, LANGUAGE_KEY)).get()?.value;
	return isLocale(value) ? value : null;
}

export function familyLanguage(db: Reader): Locale {
	return storedFamilyLanguage(db) ?? 'en';
}

/** A member changes the family's language (Settings). */
export function setFamilyLanguage(db: Db, actor: Actor, language: Locale): void {
	db.transaction((tx) => {
		const from = familyLanguage(tx);
		if (from === language) return;
		writeFamilyLanguage(tx, language);
		logEvent(tx, actor, 'family_language_set', { payload: { from, to: language } });
	});
}

/** Write the language without an event (the seed). */
export function writeFamilyLanguage(db: Reader, language: Locale): void {
	db.insert(settings)
		.values({ key: LANGUAGE_KEY, value: language })
		.onConflictDoUpdate({ target: settings.key, set: { value: language } })
		.run();
}
