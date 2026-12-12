import { beforeEach, describe, expect, it } from 'vitest';
import { migrateDb, openDb, type Db } from '../db/client';
import { seed } from '../db/seed';
import { getCookRecipe } from './cook';
import { archiveRecipe, saveRecipe } from './recipes';

let db: Db;
const actor = { memberId: null };

beforeEach(() => {
	db = openDb(':memory:');
	migrateDb(db);
	seed(db, 'nl');
});

describe('getCookRecipe', () => {
	it('expands sub-recipes in place, in editor order', () => {
		const sauce = saveRecipe(db, actor, {
			name: 'Saus',
			servings: 4,
			instructions: 'Roer.',
			ingredients: [{ item: { name: 'Melk' }, qty: [{ value: 500, unit: 'ml' }], optional: false }]
		});
		const dish = saveRecipe(db, actor, {
			name: 'Ovenschotel',
			servings: 6,
			minutes: 60,
			instructions: 'Bak.',
			ingredients: [
				{ item: { name: 'Kaas' }, qty: [{ value: 100, unit: 'g' }], optional: true },
				{ recipe: { id: sauce }, multiplier: 2, optional: false }
			]
		});
		const view = getCookRecipe(db, dish)!;
		expect(view).toMatchObject({
			name: 'Ovenschotel',
			servings: 6,
			minutes: 60,
			instructions: 'Bak.'
		});
		expect(view.lines).toMatchObject([
			{ kind: 'item', name: 'Kaas', qty: [{ value: 100, unit: 'g' }], optional: true },
			{
				kind: 'recipe',
				id: sauce,
				name: 'Saus',
				multiplier: 2,
				recipe: { instructions: 'Roer.', lines: [{ kind: 'item', name: 'Melk' }] }
			}
		]);
	});

	it('still shows an archived sub-recipe, but not an archived recipe itself', () => {
		const sauce = saveRecipe(db, actor, {
			name: 'Saus',
			servings: 4,
			instructions: null,
			ingredients: []
		});
		const dish = saveRecipe(db, actor, {
			name: 'Schotel',
			servings: 4,
			instructions: null,
			ingredients: [{ recipe: { id: sauce }, multiplier: 1, optional: false }]
		});
		archiveRecipe(db, actor, sauce);
		expect(getCookRecipe(db, dish)!.lines[0]).toMatchObject({ recipe: { name: 'Saus' } });
		expect(getCookRecipe(db, sauce)).toBeNull();
		expect(getCookRecipe(db, 999)).toBeNull();
	});
});
