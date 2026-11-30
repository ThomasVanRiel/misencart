import { describe, expect, it } from 'vitest';
import { parseCardInput } from '../../cards';
import { migrateDb, openDb } from '../db/client';
import { events } from '../db/schema';
import { listCards, removeCard, saveCard } from './cards';

describe('loyalty cards', () => {
	it('saves, updates, lists in order and removes', () => {
		const db = openDb(':memory:');
		migrateDb(db);
		const actor = { memberId: null };
		const xtra = saveCard(db, actor, { name: 'Xtra', code: '2200123456789', format: 'code128' });
		saveCard(db, actor, { name: 'Bon', code: 'PROMO-10', format: 'qr' });
		saveCard(db, actor, {
			id: xtra,
			name: 'Colruyt Xtra',
			code: '2200123456789',
			format: 'code128'
		});
		expect(listCards(db).map((c) => c.name)).toEqual(['Colruyt Xtra', 'Bon']);
		removeCard(db, actor, xtra);
		expect(listCards(db).map((c) => c.name)).toEqual(['Bon']);
		// codes are not copied into the event log
		expect(JSON.stringify(db.select().from(events).all())).not.toContain('2200123456789');
	});

	it('validates input', () => {
		expect(parseCardInput({ name: 'X', code: '400638133393', format: 'ean13' })).toMatchObject({
			code: '4006381333931'
		});
		expect(parseCardInput({ name: 'X', code: '4006381333932', format: 'ean13' })).toBe(
			'invalid ean13'
		);
		expect(parseCardInput({ name: 'X', code: 'café', format: 'code128' })).toBe('invalid code128');
		expect(parseCardInput({ name: 'X', code: 'café', format: 'qr' })).toMatchObject({
			code: 'café'
		});
		expect(parseCardInput({ name: ' ', code: '1', format: 'qr' })).toBe('invalid name');
	});
});
