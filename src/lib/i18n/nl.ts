/**
 * All UI strings (Dutch, Flemish usage). Components import from here; no inline copy.
 * Functions are used where a string depends on a value.
 */
export const nl = {
	appName: 'MiseEnCart',

	nav: {
		label: 'Hoofdmenu',
		week: 'Week',
		list: 'Lijst',
		listWithCount: (n: number) => `Lijst · ${n}`,
		recipes: 'Recepten',
		add: 'Toevoegen',
		mealsToCheck: 'Maaltijden om na te kijken'
	},

	sheet: {
		close: 'Sluiten'
	},

	list: {
		title: 'Boodschappenlijst',
		listsLabel: 'Lijsten',
		kind: {
			weekly: 'Wekelijks',
			bulk: 'Grote inkoop'
		},
		tabWithCount: (name: string, n: number) => (n > 0 ? `${name} · ${n}` : name),
		addPlaceholder: 'Product of recept toevoegen…',
		empty: 'Je lijst is leeg. Voeg iets toe met de +.',
		startShopping: 'Start met winkelen'
	},

	add: {
		title: 'Toevoegen',
		done: 'Klaar',
		searchLabel: 'Zoek een product of recept',
		hint: 'Tikfouten mogen · “melk, brood, eieren” voegt er drie toe · plak een hele lijst',
		newRecipe: 'Nieuw recept',
		pasteRecipe: 'Recept plakken'
	},

	week: {
		title: 'Deze week',
		visibleToFamily: 'Zichtbaar voor het gezin',
		comingSoon: 'Het weekmenu komt in een latere versie.'
	},

	recipes: {
		title: 'Recepten',
		comingSoon: 'Recepten komen in een volgende versie.'
	}
} as const;
