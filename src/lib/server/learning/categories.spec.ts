import { describe, expect, it } from 'vitest';
import { CATEGORY_DEFAULTS, effectiveCategory, seedCategoryKey } from './categories';

describe('seedCategoryKey', () => {
	it.each([
		['Uien', 'produce'],
		['Rode uien', 'produce'],
		['Ijsbergsla', 'produce'],
		['Stokbrood', 'bread'],
		['Kippendijen', 'meat'],
		['Gehakt', 'meat'],
		['Hesp', 'deli'],
		['Salami', 'deli'],
		['Melk', 'dairy'],
		['Karnemelk', 'dairy'],
		['Eieren', 'dairy'],
		['Spaghetti', 'pasta'],
		['Rijst', 'pasta'],
		['Bloem', 'baking'],
		['Bakpoeder', 'baking'],
		['Kokosmelk', 'pantry'],
		['Kippenbouillon', 'pantry'],
		['Diepvriespizza', 'frozen'],
		['Roomijs', 'frozen'],
		['Spuitwater', 'drinks'],
		['Wc-papier', 'household'],
		// compounds end in what they are
		['Stoofvlees', 'meat'],
		['Roomboter', 'dairy'],
		['Groentebouillon', 'pantry'],
		['Currypasta', 'pantry'],
		['Pindakaas', 'pantry']
	])('%s → %s', (name, key) => {
		expect(seedCategoryKey(name)).toBe(key);
	});

	it.each([
		['Onions', 'produce'],
		['Red onions', 'produce'],
		['Bell pepper', 'produce'],
		['Bell peppers', 'produce'],
		['Eggplant', 'produce'],
		['Iceberg lettuce', 'produce'],
		['Sliced bread', 'bread'],
		['Chicken thighs', 'meat'],
		['Minced beef', 'meat'],
		['Ham', 'deli'],
		['Milk', 'dairy'],
		['Eggs', 'dairy'],
		['Peanut butter', 'pantry'],
		['Spaghetti', 'pasta'],
		['Basmati rice', 'pasta'],
		['Flour', 'baking'],
		['Coconut milk', 'pantry'],
		['Chicken stock', 'pantry'],
		['Tomato sauce', 'pantry'],
		['Frozen peas', 'frozen'],
		['Ice cream', 'frozen'],
		['Orange juice', 'drinks'],
		['Sparkling water', 'drinks'],
		['Toilet paper', 'household']
	])('%s → %s (English: the last word decides)', (name, key) => {
		expect(seedCategoryKey(name)).toBe(key);
	});

	it('leaves products it has no word for without a category', () => {
		for (const name of ['Komijn', 'Chips', 'Kattenvoer', 'Zout', 'Paprikapoeder', 'Koekjes'])
			expect(seedCategoryKey(name), name).toBeNull();
		expect(seedCategoryKey('Kruidenboter')).toBe('dairy');
		for (const name of ['Cumin', 'Crisps', 'Cat food', 'Salt', 'Curry powder', 'Biscuits'])
			expect(seedCategoryKey(name), name).toBeNull();
	});

	it('has unique keys and names', () => {
		const keys = CATEGORY_DEFAULTS.map((c) => c.key);
		expect(new Set(keys).size).toBe(keys.length);
		for (const lang of ['en', 'nl', 'fr'] as const)
			expect(new Set(CATEGORY_DEFAULTS.map((c) => c.name[lang])).size).toBe(keys.length);
	});
});

describe('effectiveCategory', () => {
	const byKey = new Map([
		['dairy', 1],
		['bread', 2]
	]);
	const active = new Set([1, 2, 3]);
	const item = (
		name: string,
		categoryId: number | null = null,
		categorySource: string | null = null
	) => ({
		name,
		categoryId,
		categorySource
	});

	it('follows the name until someone picks', () => {
		expect(effectiveCategory(item('Melk'), byKey, active)).toBe(1);
		expect(effectiveCategory(item('Melk', 3, 'user'), byKey, active)).toBe(3);
		expect(effectiveCategory(item('Melk', 3, 'agent'), byKey, active)).toBe(3);
	});

	it('keeps an explicit "none"', () => {
		expect(effectiveCategory(item('Melk', null, 'user'), byKey, active)).toBeNull();
	});

	it('finds nothing for a removed default or a removed pick', () => {
		expect(effectiveCategory(item('Spaghetti'), byKey, active)).toBeNull();
		expect(effectiveCategory(item('Melk', 9, 'user'), byKey, active)).toBeNull();
	});
});
