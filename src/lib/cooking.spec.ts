import { describe, expect, it } from 'vitest';
import {
	findDurations,
	formatClock,
	servingsFactor,
	splitSteps,
	stepParts,
	stepSections,
	type CookRecipe
} from './cooking';

describe('splitSteps', () => {
	it('is empty without a method', () => {
		expect(splitSteps(null)).toEqual([]);
		expect(splitSteps('  \n ')).toEqual([]);
		expect(splitSteps('Bereiding:')).toEqual([]);
	});

	it('uses numbered lines and drops the numbers', () => {
		expect(splitSteps('1. Snijd de ui.\n2) Bak de ui.\n3: Serveer.')).toEqual([
			'Snijd de ui.',
			'Bak de ui.',
			'Serveer.'
		]);
	});

	it('joins unnumbered lines with the step above', () => {
		expect(splitSteps('1. Snijd de ui\nin ringen.\n2. Bak ze.')).toEqual([
			'Snijd de ui in ringen.',
			'Bak ze.'
		]);
	});

	it('understands "Stap 1" and bullets, and drops headers', () => {
		expect(splitSteps('Bereiding\nStap 1: Kook de pasta.\nStap 2 Giet af.')).toEqual([
			'Kook de pasta.',
			'Giet af.'
		]);
		expect(splitSteps('- Kook.\n• Giet af.')).toEqual(['Kook.', 'Giet af.']);
	});

	it('keeps a line before the first number as its own step', () => {
		expect(splitSteps('Verwarm de oven.\n\n1. Kook.\n2. Bak.')).toEqual([
			'Verwarm de oven.',
			'Kook.',
			'Bak.'
		]);
	});

	it('does not take an amount for a step number', () => {
		expect(splitSteps('2 uien snijden\n1,5 l water koken')).toEqual([
			'2 uien snijden',
			'1,5 l water koken'
		]);
	});

	it('uses one step per line or paragraph when nothing is numbered', () => {
		expect(splitSteps('Snijd alles.\n\nBak alles.\nEet.')).toEqual([
			'Snijd alles.',
			'Bak alles.',
			'Eet.'
		]);
	});

	it('splits a single paragraph into sentences', () => {
		expect(
			splitSteps(
				'Ui, look en wortel fijn snijden en zacht stoven. Gehakt rul bakken, passata erbij. Een uur laten pruttelen.'
			)
		).toEqual([
			'Ui, look en wortel fijn snijden en zacht stoven.',
			'Gehakt rul bakken, passata erbij.',
			'Een uur laten pruttelen.'
		]);
	});

	it('keeps short fragments and abbreviations with their sentence', () => {
		expect(splitSteps('Bak de kip goudbruin. Ca. 10 min. Dan de saus erbij.')).toEqual([
			'Bak de kip goudbruin. Ca. 10 min.',
			'Dan de saus erbij.'
		]);
		expect(splitSteps('Bak 5 min. Ongeveer 2 min. Draai om.')).toEqual([
			'Bak 5 min. Ongeveer 2 min.',
			'Draai om.'
		]);
	});

	it('keeps short sentences that are steps of their own', () => {
		expect(splitSteps('Snijd de ui. Bak 10 min. Klaar.')).toEqual([
			'Snijd de ui.',
			'Bak 10 min.',
			'Klaar.'
		]);
	});
});

describe('findDurations', () => {
	const secs = (s: string) => findDurations(s).map((d) => d.seconds);

	it('finds Dutch and English units', () => {
		expect(secs('Laat 20 min sudderen')).toEqual([1200]);
		expect(secs('Kook 8 minuten.')).toEqual([480]);
		expect(secs('Bak 1 uur in de oven')).toEqual([3600]);
		expect(secs('Bake for 25 minutes')).toEqual([1500]);
		expect(secs('Rest 2 hours')).toEqual([7200]);
		expect(secs('Roer 30 seconden')).toEqual([30]);
		expect(secs('Laat 2 u rijzen')).toEqual([7200]);
	});

	it('takes the short end of a range', () => {
		expect(secs('Bak 10-15 min')).toEqual([600]);
		expect(secs('Bak 10 à 12 minuten')).toEqual([600]);
		expect(secs('Bake 20 to 25 minutes')).toEqual([1200]);
	});

	it('reads decimals, halves and hours with minutes', () => {
		expect(secs('Laat 1,5 uur garen')).toEqual([5400]);
		expect(secs('Laat 1½ uur garen')).toEqual([5400]);
		expect(secs('Stoof 1 uur en 15 minuten')).toEqual([4500]);
		expect(secs('Stoof 1 u 30 min')).toEqual([5400]);
	});

	it('reads fractions and compact hours', () => {
		expect(secs('Laat 1/2 uur rusten')).toEqual([1800]);
		expect(secs('Laat 1 1/2 uur garen')).toEqual([5400]);
		expect(secs('Bak 3/4 uur')).toEqual([2700]);
		expect(secs('Gaar in 1u30.')).toEqual([5400]);
		expect(secs('Rest 2h15')).toEqual([8100]);
		expect(secs('Bak 1u')).toEqual([3600]);
	});

	it('reads diminutives', () => {
		expect(secs('ca. 3-4 minuutjes')).toEqual([180]);
		expect(secs('Nog een uurtje: 1 uurtje rusten')).toEqual([3600]);
		expect(secs('10 secondjes roeren')).toEqual([10]);
	});

	it('reads words', () => {
		expect(secs('Laat een kwartier rusten')).toEqual([900]);
		expect(secs('Laat een half uur rusten')).toEqual([1800]);
		expect(secs('Stoof anderhalf uur')).toEqual([5400]);
		expect(secs('Een uur laten pruttelen.')).toEqual([3600]);
		expect(secs('Leave for half an hour')).toEqual([1800]);
	});

	it('reads French', () => {
		expect(secs('Cuire 20 minutes')).toEqual([1200]);
		expect(secs('Laisser reposer 2 heures')).toEqual([7200]);
		expect(secs('Cuire 1 heure et 15 minutes')).toEqual([4500]);
		expect(secs('Cuire 10 à 12 min')).toEqual([600]);
		expect(secs('Cuire 1h30')).toEqual([5400]);
		expect(secs('Laisser mijoter une demi-heure')).toEqual([1800]);
		expect(secs("Laisser reposer un quart d'heure")).toEqual([900]);
		expect(secs('Cuire une heure et demie')).toEqual([5400]);
	});

	it('ignores amounts, temperatures and words that start like a unit', () => {
		expect(secs('Snijd 2 uien en 200 g kaas')).toEqual([]);
		expect(secs('Verwarm de oven op 180 °C')).toEqual([]);
		expect(secs('Doe er 3 minuscule stukjes bij')).toEqual([]);
		expect(secs('Bewaar tot 3 dagen')).toEqual([]);
		expect(secs('Bewaar 2 uien')).toEqual([]);
		expect(secs('Neem 1/2 ui')).toEqual([]);
	});

	it('finds several in order with their positions', () => {
		const step = 'Bak 5 min, draai om en bak nog 3 min.';
		const found = findDurations(step);
		expect(found.map((d) => [d.text, d.seconds])).toEqual([
			['5 min', 300],
			['3 min', 180]
		]);
		expect(step.slice(found[1].start, found[1].end)).toBe('3 min');
	});
});

describe('stepParts', () => {
	it('splits around durations', () => {
		const parts = stepParts('Laat 20 min sudderen.');
		expect(parts.map((p) => p.text)).toEqual(['Laat ', '20 min', ' sudderen.']);
		expect('duration' in parts[1] && parts[1].duration.seconds).toBe(1200);
	});
});

describe('stepSections', () => {
	const recipe = (
		id: number,
		instructions: string | null,
		lines: CookRecipe['lines'] = []
	): CookRecipe => ({
		id,
		name: `R${id}`,
		servings: 4,
		minutes: null,
		instructions,
		originalText: null,
		linked: false,
		lines,
		structure: null,
		structureStale: false
	});
	const sub = (r: CookRecipe | null, id = r?.id ?? 0) =>
		({ kind: 'recipe', id, name: `R${id}`, multiplier: 1, optional: false, recipe: r }) as const;

	it('puts sub-recipes first, each once, and skips those without a method', () => {
		const sauce = recipe(2, 'Maak de saus.');
		const base = recipe(3, null, [sub(sauce)]);
		const root = recipe(1, '1. Alles samen.\n2. Bakken.', [sub(base), sub(sauce), sub(null, 9)]);
		expect(stepSections(root)).toEqual([
			{ recipeId: 2, name: 'R2', steps: ['Maak de saus.'] },
			{ recipeId: 1, name: 'R1', steps: ['Alles samen.', 'Bakken.'] }
		]);
	});
});

describe('helpers', () => {
	it('formats a clock', () => {
		expect(formatClock(0)).toBe('0:00');
		expect(formatClock(65)).toBe('1:05');
		expect(formatClock(59.2)).toBe('1:00');
		expect(formatClock(3725)).toBe('1:02:05');
	});

	it('scales to the chosen servings', () => {
		expect(servingsFactor(4, 6)).toBe(1.5);
		expect(servingsFactor(null, 6)).toBe(1);
		expect(servingsFactor(4, null)).toBe(1);
	});
});
