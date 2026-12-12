/**
 * Product categories: the family's own list ("Zuivel", "Bakspullen") and which product is in
 * which. Only a small badge on the list; never asked for, never used for the walking order.
 *
 * Who decides, strongest first: a family member (`user`), an assistant (`agent`), the name
 * (`seedCategoryKey`, not stored). An assistant can't change a member's pick unless the call says
 * a member confirmed it, and that pick then counts as the member's.
 */
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { MAX_CATEGORY_NAME_LENGTH } from '../../mutations';
import { normalizeName } from '../../normalize';
import type { CategoryView } from '../../types';
import type { Db } from '../db/client';
import { categories, events, items, members, type CategorySource } from '../db/schema';
import type { Locale } from '../../i18n/locales';
import { CATEGORY_DEFAULTS, effectiveCategory } from '../learning/categories';
import { logEvent, MutationError, type Actor, type Tx } from '../list/mutations';

type Reader = Db | Tx;

/** Badge colours offered when picking one; new categories take the least used. */
export const CATEGORY_HUES = [0, 20, 38, 55, 110, 160, 190, 215, 245, 280, 330] as const;

/** Active categories in the family's order. */
export function listCategories(db: Reader): CategoryView[] {
	return db
		.select({ id: categories.id, name: categories.name, hue: categories.hue })
		.from(categories)
		.where(isNull(categories.archivedAt))
		.orderBy(asc(categories.position), asc(categories.id))
		.all();
}

/** Insert the default categories once, on a family that never had any. */
export function seedCategories(tx: Tx, language: Locale): number {
	if (tx.select({ id: categories.id }).from(categories).limit(1).get()) return 0;
	return tx
		.insert(categories)
		.values(
			CATEGORY_DEFAULTS.map((c, i) => ({
				name: c.name[language],
				normalizedName: normalizeName(c.name[language]),
				key: c.key,
				hue: c.hue,
				position: i
			}))
		)
		.run().changes;
}

export interface ItemCategory {
	categoryId: number | null;
	/** null = automatic (from the name) */
	source: CategorySource | null;
}

/** Every active product's category (effective) and who set it. */
export function itemCategories(db: Reader): Map<number, ItemCategory> {
	const cats = db
		.select({ id: categories.id, key: categories.key })
		.from(categories)
		.where(isNull(categories.archivedAt))
		.all();
	const byKey = new Map(cats.filter((c) => c.key).map((c) => [c.key!, c.id]));
	const active = new Set(cats.map((c) => c.id));
	const result = new Map<number, ItemCategory>();
	for (const item of db
		.select({
			id: items.id,
			name: items.name,
			categoryId: items.categoryId,
			categorySource: items.categorySource
		})
		.from(items)
		.where(isNull(items.archivedAt))
		.all()) {
		result.set(item.id, {
			categoryId: effectiveCategory(item, byKey, active),
			source: item.categorySource
		});
	}
	return result;
}

function activeCategory(tx: Tx, id: number) {
	const cat = tx
		.select()
		.from(categories)
		.where(and(eq(categories.id, id), isNull(categories.archivedAt)))
		.get();
	if (!cat) throw new MutationError(404, 'category not found');
	return cat;
}

function cleanName(tx: Tx, name: string, exceptId?: number): { name: string; normalized: string } {
	const trimmed = name.trim().replace(/\s+/g, ' ');
	const normalized = normalizeName(trimmed);
	if (!normalized || trimmed.length > MAX_CATEGORY_NAME_LENGTH)
		throw new MutationError(400, 'invalid name');
	const taken = tx
		.select({ id: categories.id })
		.from(categories)
		.where(and(eq(categories.normalizedName, normalized), isNull(categories.archivedAt)))
		.get();
	if (taken && taken.id !== exceptId) throw new MutationError(409, 'name taken');
	return { name: trimmed.charAt(0).toUpperCase() + trimmed.slice(1), normalized };
}

/** Active category by name (case and accents ignored), if any. */
export function findCategory(db: Reader, name: string): CategoryView | undefined {
	const normalized = normalizeName(name);
	return db
		.select({ id: categories.id, name: categories.name, hue: categories.hue })
		.from(categories)
		.where(and(eq(categories.normalizedName, normalized), isNull(categories.archivedAt)))
		.get();
}

export function createCategory(tx: Tx, actor: Actor, name: string, hue?: number): number {
	const clean = cleanName(tx, name);
	const active = listCategories(tx);
	const used = (h: number) => active.filter((c) => c.hue === h).length;
	const pick = hue ?? [...CATEGORY_HUES].sort((a, b) => used(a) - used(b))[0];
	const position =
		(tx
			.select({ max: sql<number | null>`max(${categories.position})` })
			.from(categories)
			.get()?.max ?? -1) + 1;
	const { id } = tx
		.insert(categories)
		.values({ name: clean.name, normalizedName: clean.normalized, hue: pick, position })
		.returning({ id: categories.id })
		.get();
	logEvent(tx, actor, 'category_created', {
		payload: { categoryId: id, name: clean.name, hue: pick }
	});
	return id;
}

export function renameCategory(tx: Tx, actor: Actor, categoryId: number, name: string): void {
	const cat = activeCategory(tx, categoryId);
	const clean = cleanName(tx, name, categoryId);
	if (clean.name === cat.name) return;
	tx.update(categories)
		.set({ name: clean.name, normalizedName: clean.normalized })
		.where(eq(categories.id, categoryId))
		.run();
	logEvent(tx, actor, 'category_renamed', {
		payload: { categoryId, from: cat.name, to: clean.name }
	});
}

export function setCategoryHue(tx: Tx, actor: Actor, categoryId: number, hue: number): void {
	const cat = activeCategory(tx, categoryId);
	if (cat.hue === hue) return;
	tx.update(categories).set({ hue }).where(eq(categories.id, categoryId)).run();
	logEvent(tx, actor, 'category_hue_set', { payload: { categoryId, hue, previous: cat.hue } });
}

/**
 * Remove a category: its products go back to automatic (which no longer finds this one).
 * Archived, so the history still names it.
 */
export function removeCategory(tx: Tx, actor: Actor, categoryId: number): void {
	const cat = activeCategory(tx, categoryId);
	tx.update(items)
		.set({ categoryId: null, categorySource: null })
		.where(eq(items.categoryId, categoryId))
		.run();
	tx.update(categories)
		.set({ archivedAt: new Date().toISOString() })
		.where(eq(categories.id, categoryId))
		.run();
	logEvent(tx, actor, 'category_removed', { payload: { categoryId, name: cat.name } });
}

export type SetCategoryOutcome = 'set' | 'unchanged' | 'conflict';

/**
 * Put a product in a category (null = none). A member's pick always applies. An assistant's
 * pick doesn't replace a member's unless `confirmed` (a member said yes in the conversation);
 * then it is stored as the member's.
 */
export function setItemCategory(
	tx: Tx,
	actor: Actor,
	itemId: number,
	categoryId: number | null,
	by: CategorySource,
	confirmed = false
): SetCategoryOutcome {
	const item = tx
		.select()
		.from(items)
		.where(and(eq(items.id, itemId), isNull(items.archivedAt)))
		.get();
	if (!item) throw new MutationError(404, 'item not found');
	if (categoryId !== null) activeCategory(tx, categoryId);
	if (by === 'agent' && item.categorySource === 'user' && !confirmed) {
		return item.categoryId === categoryId ? 'unchanged' : 'conflict';
	}
	const source: CategorySource = by === 'agent' && item.categorySource === 'user' ? 'user' : by;
	const current = itemCategories(tx).get(itemId)?.categoryId ?? null;
	if (item.categorySource === source && item.categoryId === categoryId) return 'unchanged';
	tx.update(items).set({ categoryId, categorySource: source }).where(eq(items.id, itemId)).run();
	logEvent(tx, actor, 'item_category_set', {
		itemId,
		payload: { categoryId, previous: current, source }
	});
	return 'set';
}

/** Who last picked a category for these products by hand (for an assistant's conflicts). */
export function categoryPickers(db: Reader, itemIds: number[]): Map<number, string> {
	if (!itemIds.length) return new Map();
	const rows = db
		.select({ itemId: events.itemId, name: members.name })
		.from(events)
		.leftJoin(members, eq(members.id, events.memberId))
		.where(and(eq(events.type, 'item_category_set'), inArray(events.itemId, itemIds)))
		.orderBy(desc(events.id))
		.all();
	const result = new Map<number, string>();
	for (const r of rows)
		if (r.itemId && r.name && !result.has(r.itemId)) result.set(r.itemId, r.name);
	return result;
}
