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

	common: {
		undo: 'Ongedaan maken',
		offline: 'Geen verbinding · je wijzigingen worden bewaard',
		failed: 'Dat lukte niet. Probeer het opnieuw.'
	},

	time: {
		today: 'vandaag',
		yesterday: 'gisteren',
		daysAgo: (n: number) => `${n} dagen geleden`,
		weeksAgo: (n: number) => (n === 1 ? '1 week geleden' : `${n} weken geleden`),
		monthsAgo: (n: number) => (n === 1 ? '1 maand geleden' : `${n} maanden geleden`)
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
		startShopping: 'Start met winkelen',
		tick: (name: string) => `${name} afvinken`,
		ticked: (name: string) => `${name} afgevinkt`,
		edit: (name: string) => `${name} bewerken`,
		addedBy: (names: string[]) => `Door ${names.join(', ')}`,
		saving: 'Wordt bewaard…'
	},

	entry: {
		qtyLabel: 'Hoeveelheid',
		qtyHint: 'Bv. 2, 600 g of 1 pak + 200 g. Leeg = geen hoeveelheid.',
		qtyInvalid: 'Dat begrijp ik niet. Probeer bv. “2” of “600 g”.',
		save: 'Opslaan',
		tick: 'Afvinken',
		remove: 'Van de lijst halen',
		removed: (name: string) => `${name} van de lijst gehaald`
	},

	add: {
		title: 'Toevoegen',
		done: 'Klaar',
		searchLabel: 'Zoek een product of recept',
		hint: 'Tikfouten mogen · “melk, brood, eieren” voegt er drie toe · plak een hele lijst',
		newRecipe: 'Nieuw recept',
		pasteRecipe: 'Recept plakken',
		results: 'Resultaten',
		tagProduct: 'Product',
		tagProductEnter: 'Product · Enter voegt toe',
		addButton: '+ Voeg toe',
		addLabel: (name: string) => `${name} toevoegen`,
		onListWillBe: (from: string, to: string) => `Staat al op de lijst ${from} → wordt ${to}`,
		onList: 'Staat al op de lijst',
		lastAdded: (when: string) => `${when} toegevoegd`,
		createNew: (query: string) => `+ “${query}” als nieuw product aanmaken`,
		didYouMean: (name: string) => `Bedoel je ${name}?`,
		alreadyExists: 'Dat product bestaat al.',
		added: (name: string) => `${name} toegevoegd`,
		addedTo: (name: string, list: string) => `${name} toegevoegd aan ${list}`,
		addedMany: (n: number) => `${n} producten toegevoegd`,
		addMany: (n: number) => `${n} producten toevoegen`,
		isNew: 'nieuw product',
		library: 'Jouw producten'
	},

	auth: {
		loginTitle: 'Welkom terug',
		loginIntro: 'Vul de gezinscode in. Dit toestel blijft daarna een jaar aangemeld.',
		pinLabel: 'Gezinscode',
		login: 'Aanmelden',
		wrongPin: 'Die code klopt niet.',
		locked: (minutes: number) =>
			`Te veel foute pogingen. Probeer het over ${minutes} ${minutes === 1 ? 'minuut' : 'minuten'} opnieuw.`,

		setupTitle: 'Welkom bij MiseEnCart',
		setupIntro:
			'Kies een gezinscode. Iedereen in het gezin gebruikt die code één keer per toestel om zich aan te melden.',
		setupCodeLabel: 'Installatiecode',
		setupCodeHint: 'Staat in het serverlog (docker compose logs).',
		wrongSetupCode: 'Die installatiecode klopt niet.',
		newPinLabel: 'Gezinscode (minstens 6 tekens)',
		repeatPinLabel: 'Herhaal de gezinscode',
		pinTooShort: 'Kies minstens 6 tekens.',
		pinTooLong: 'Dat is te lang.',
		pinMismatch: 'De twee codes zijn niet gelijk.',
		yourName: 'Jouw naam',
		nameRequired: 'Vul je naam in.',
		start: 'Starten',

		whoTitle: 'Wie ben je?',
		whoIntro: 'Zo zie je op de lijst wie iets toevoegde. Je kiest dit één keer per toestel.',
		someoneElse: 'Iemand anders',
		newName: 'Naam',
		addMe: 'Dat ben ik',
		thisDevice: (name: string) => `Dit toestel: ${name}`,
		change: 'Wijzigen',
		logout: 'Afmelden op dit toestel'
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
