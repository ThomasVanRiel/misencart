import { describe, expect, it } from 'vitest';
import { LOCALES } from './i18n/index.ts';
import { canonicalPath, localizePath, SEGMENTS, SUBSEGMENTS } from './paths.ts';

describe('translated URLs', () => {
	it('writes paths in the device language', () => {
		expect(localizePath('/recipes/12', 'nl')).toBe('/recepten/12');
		expect(localizePath('/recipes/12', 'fr')).toBe('/recettes/12');
		expect(localizePath('/recipes/12', 'en')).toBe('/recipes/12');
		expect(localizePath('/recipes/import', 'nl')).toBe('/recepten/importeren');
		expect(localizePath('/check?undo=4', 'nl')).toBe('/nakijken?undo=4');
		expect(localizePath('/public/pasta-pesto', 'fr')).toBe('/partage/pasta-pesto');
		expect(localizePath('/', 'fr')).toBe('/');
	});

	it('reads every language on every device', () => {
		expect(canonicalPath('/recettes/importer')).toBe('/recipes/import');
		expect(canonicalPath('/recepten/12')).toBe('/recipes/12');
		expect(canonicalPath('/gedeeld/pasta-pesto')).toBe('/public/pasta-pesto');
		expect(canonicalPath('/semaine')).toBe('/week');
		// already canonical: unchanged (old links, bookmarks, the installed app)
		expect(canonicalPath('/recipes/12')).toBe('/recipes/12');
		// a language's word in another language's path still reads
		expect(localizePath('/recepten/12', 'fr')).toBe('/recettes/12');
	});

	it('leaves fixed paths and recipe names alone', () => {
		for (const path of ['/login', '/setup', '/admin', '/api/recipes/3', '/mcp', '/oauth/token'])
			expect(localizePath(path, 'nl')).toBe(path);
		expect(canonicalPath('/public/recepten')).toBe('/public/recepten');
		expect(canonicalPath('/recipes/12/importeren')).toBe('/recipes/12/importeren');
	});

	it('never gives two pages the same word', () => {
		const words = Object.entries(SEGMENTS).flatMap(([canonical, w]) =>
			[...new Set([canonical, ...LOCALES.map((l) => w[l])])].map((word) => ({ word, canonical }))
		);
		for (const { word, canonical } of words)
			expect(words.filter((w) => w.word === word).map((w) => w.canonical)).toEqual([canonical]);
		for (const subs of Object.values(SUBSEGMENTS))
			for (const w of Object.values(subs))
				for (const l of LOCALES) expect(w[l]).toMatch(/^[a-z-]+$/);
	});
});
