/**
 * UI strings in Dutch (Flemish usage). Same shape as en.ts (the reference); see there for what
 * each one is.
 */
import type { Messages } from './index.ts';
import type { Unit } from '../quantity';
import type { IconGroup, RecipeIcon } from '../recipe-icons';

export const nl: Messages = {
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

	/** number formatting (Intl) */
	intl: 'nl-BE',

	/** how a unit looks on screen: [one, more]. Must be among its words in words/nl.ts. */
	units: {
		g: ['g', 'g'],
		kg: ['kg', 'kg'],
		ml: ['ml', 'ml'],
		l: ['l', 'l'],
		el: ['el', 'el'],
		tl: ['tl', 'tl'],
		bosje: ['bosje', 'bosjes'],
		handvol: ['handvol', 'handvol'],
		blik: ['blik', 'blik'],
		pot: ['pot', 'pot'],
		pak: ['pak', 'pak'],
		zak: ['zak', 'zak'],
		bakje: ['bakje', 'bakjes']
	} satisfies Record<Unit, readonly [string, string]>,

	dates: {
		/** Sunday first, like Date.getDay() */
		dayShort: ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'],
		dayLong: ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'],
		months: ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']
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

	wheel: {
		today: 'vandaag',
		hint: 'Scrol om een dag te kiezen, tik voor de kalender.',
		placeholder: 'Scrol of tik om te kiezen'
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
		remove: (name: string) => `${name} van de lijst halen`,
		swipeRemove: 'Weg',
		addedBy: (names: string[]) => `Door ${names.join(', ')}`,
		regulars: 'Vaste producten die nog niet op de lijst staan',
		addRegular: (name: string) => `+ ${name}`,
		addRegularLabel: (name: string) => `${name} toevoegen`,
		pendingOne: (who: string | null, title: string) =>
			who ? `${who} voegde ${title} toe` : `${title} wacht om nagekeken te worden`,
		pendingMany: (n: number) => `${n} maaltijden wachten om nagekeken te worden`,
		pendingItems: (n: number) =>
			n === 1 ? 'nog 1 ingrediënt na te kijken' : `nog ${n} ingrediënten na te kijken`,
		checkLink: 'Nakijken ›',
		groupOther: 'Overige',
		order: 'Volgorde',
		orderBy: {
			category: 'Per categorie',
			added: 'Laatst toegevoegd'
		},
		recentlyRemoved: (n: number) => `Recent verwijderd (${n})`,
		restore: 'Terugzetten',
		restoreLabel: (name: string) => `${name} terugzetten op de lijst`,
		notBoughtOn: (day: string, reason: string | null) =>
			reason ? `${day} niet gekocht: ${reason}` : `${day} niet gekocht`,
		continueShopping: 'Verder winkelen',
		reminderTitle: (n: number) =>
			n === 1 ? 'Nog 1 ingrediënt na te kijken' : `Nog ${n} ingrediënten na te kijken`,
		reminderText: 'Kijk ze eerst na, dan staat alles op de lijst.',
		reminderCheck: 'Nakijken',
		reminderSkip: 'Toch winkelen',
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
		usual: (qty: string) => `Meestal ${qty}`,
		createNew: (query: string) => `+ “${query}” als nieuw product aanmaken`,
		didYouMean: (name: string) => `Bedoel je ${name}?`,
		alreadyExists: 'Dat product bestaat al.',
		added: (name: string) => `${name} toegevoegd`,
		addedTo: (name: string, list: string) => `${name} toegevoegd aan ${list}`,
		addedMany: (n: number) => `${n} producten toegevoegd`,
		addMany: (n: number) => `${n} producten toevoegen`,
		isNew: 'nieuw product',
		library: 'Jouw recepten & producten',
		tagRecipe: 'Recept',
		tagRecipeCount: (n: number) => `Recept · ${n}`,
		recipeSub: (n: number) => `${n} ingrediënten · daarna nakijken`,
		filterAll: 'Alles',
		filterRecipes: 'Recepten',
		filterProducts: 'Producten'
	},

	shop: {
		title: 'In de winkel',
		back: '‹ Lijst',
		awake: 'Scherm blijft aan',
		remaining: (left: number, total: number) => `nog ${left} van ${total}`,
		progress: 'Voortgang',
		inCart: (n: number) => `${n} in de kar`,
		notBought: (n: number) => `${n} niet gekocht`,
		groupNew: 'Nog geen plek · vink aan waar je ze vindt',
		groupAll: 'Hele lijst · in de volgorde van je ronde',
		new: 'Nieuw',
		hint: 'Tik om af te vinken · veeg naar links voor “Niet gekocht”',
		notBoughtRow: 'Niet gekocht · blijft op de lijst',
		why: 'Waarom? Optioneel',
		reasons: { sold_out: 'Uitverkocht', too_pricey: 'Te duur', not_needed: 'Niet nodig' },
		reasonsLower: { sold_out: 'uitverkocht', too_pricey: 'te duur', not_needed: 'niet nodig' },
		undo: 'Ongedaan',
		expiryAsk: 'Houdbaar tot? Optioneel',
		expiryAskWhy: 'Houdbaar tot? Optioneel · gevraagd omdat je dit vorige keer ook invulde',
		expiryDateLabel: (name: string) => `Datum voor ${name}`,
		useBy: 'Te gebruiken tot',
		bestBefore: 'Ten minste houdbaar',
		expiryClose: 'Klaar',
		expiryClear: 'Geen datum',
		longPressHint: 'Lang drukken voor een houdbaarheidsdatum',
		add: 'Iets toevoegen',
		newOnList: 'nieuw',
		addedWhileShopping: (who: string, name: string) => `${who} zette ${name} op de lijst`,
		markNotBought: (name: string) => `${name}: niet gekocht`,
		tickLabel: (name: string) => `${name} afvinken`,
		untickLabel: (name: string) => `${name} terugzetten`,
		done: 'Klaar met winkelen',
		doneHint: 'Wat niet afgevinkt of niet gekocht is, blijft op de lijst',
		finished: (n: number) =>
			n === 1 ? 'Klaar! 1 product gekocht' : `Klaar! ${n} producten gekocht`,
		noTrip: 'Je bent niet aan het winkelen.',
		start: 'Start met winkelen',
		empty: 'De lijst is leeg.',
		usualShop: 'Gewone winkel',
		otherShop: 'Andere winkel?',
		shopLabel: (name: string) => `Winkel: ${name}. Wijzigen`,
		shopsTitle: 'In welke winkel?',
		shopsHint:
			'Elke winkel leert zijn eigen volgorde. Wat de winkel nog niet kent, krijgt een plek uit je andere winkel.',
		addShop: '+ Andere winkel',
		newShopTitle: 'Andere winkel',
		newShopName: 'Waar ben je?',
		newShopPlaceholder: 'bv. Delhaize',
		currentShopName: 'En hoe heet je gewone winkel? Optioneel',
		currentShopPlaceholder: 'bv. Colruyt',
		renameShop: (name: string) => `${name} hernoemen`,
		renameShopTitle: 'Winkel hernoemen',
		shopName: 'Naam',
		shopSave: 'Bewaren',
		shopNameTaken: 'Die naam is al in gebruik.'
	},

	settings: {
		title: 'Instellingen',
		back: '‹ Terug',
		open: (name: string) => `Instellingen · ${name}`,
		device: 'Dit toestel',
		youAre: (name: string) => `Je bent ${name}`,
		change: 'Wijzigen',
		language: 'Taal',
		theme: 'Weergave',
		themeAuto: 'Automatisch',
		themeLight: 'Licht',
		themeDark: 'Donker',
		accent: 'Kleur',
		accents: {
			green: 'Groen',
			teal: 'Petrol',
			blue: 'Blauw',
			plum: 'Pruim',
			berry: 'Framboos'
		},
		structuredDefault: 'Bereiding gestructureerd tonen',
		structuredDefaultHint: 'Bij recepten met een structuur van je assistent',
		family: 'Gezin',
		familyLanguage: 'Namen in',
		familyLanguageHint: 'Voor nieuwe producten en geplakte recepten',
		cards: 'Klantenkaarten',
		cardsHint: 'Je kaart voor aan de kassa',
		products: 'Producten opruimen',
		productsHint: 'Dubbels samenvoegen, namen aanpassen',
		families: 'Gezinnen beheren',
		familiesHint: 'Vrienden uitnodigen, gezinnen hernoemen',
		connections: 'Koppelingen',
		connectionsHint: 'AI-assistenten, Home Assistant, dashboards',
		categories: 'Categorieën',
		categoriesHint: 'Labels op de lijst: zuivel, diepvries…',
		logout: 'Afmelden op dit toestel'
	},

	connections: {
		title: 'Koppelingen',
		back: '‹ Instellingen',
		intro:
			'Met een koppeling kan een assistent (een AI-chatapp, een spraakassistent, Home Assistant, een dashboard) jullie lijst, weekmenu en recepten lezen en, als je dat toelaat, aanpassen. Maak er één per assistent.',
		honestTitle: 'Eerlijk is eerlijk',
		honestText:
			'Wat een assistent leest, gaat naar de dienst achter die assistent: jullie lijst verlaat dan deze server. Koppel dus alleen een assistent die je vertrouwt. Een assistent zet nooit zelf de ingrediënten van een maaltijd op de lijst; dat kijkt iemand van jullie na in de app. Intrekken kan hier altijd, en werkt meteen.',
		signIn: 'Aanmelden vanuit de assistent',
		signInText:
			'Werkt je assistent met MCP en aanmelden via de browser? Geef hem dan alleen dit adres. Hij opent een pagina van deze app waar je kiest wie hij is en wat hij mag; daarna staat hij hieronder bij de actieve koppelingen.',
		mcpUrl: 'Adres van de MCP-server',
		active: 'Actieve koppelingen',
		empty: 'Nog geen koppelingen.',
		lastUsed: (when: string) => `laatst gebruikt ${when}`,
		neverUsed: 'nog niet gebruikt',
		revoke: 'Intrekken',
		revokeLabel: (label: string) => `${label} intrekken`,
		confirmRevoke: (label: string) =>
			`${label} intrekken? De assistent kan daarna niets meer lezen of wijzigen.`,
		revoked: (label: string) => `${label} ingetrokken`,
		new: 'Koppeling met sleutel',
		newHint:
			'Voor wat om een sleutel vraagt: een MCP-client zonder aanmelden, Home Assistant, een dashboard of een script.',
		label: 'Naam',
		labelPlaceholder: 'bv. Home Assistant',
		labelRequired: 'Geef de koppeling een naam.',
		member: 'Handelt als',
		memberHint: 'Op de lijst zie je deze naam bij wat de assistent toevoegt.',
		scope: 'Mag',
		scopes: {
			read: 'Alleen lezen',
			add: 'Lezen en toevoegen',
			full: 'Alles'
		},
		scopeHints: {
			read: 'Lijst, weekmenu en recepten bekijken',
			add: 'Lijst bekijken, producten en maaltijden toevoegen. Voor spraakassistenten en een keukentablet.',
			full: 'Ook afvinken, verwijderen, maaltijden verplaatsen en recepten bewaren'
		},
		create: 'Koppeling maken',
		created: (label: string) => `Koppeling ${label} gemaakt`,
		tokenOnce: 'Kopieer deze sleutel nu: hij wordt maar één keer getoond.',
		tokenLabel: 'Sleutel',
		copy: 'Kopiëren',
		copied: 'Gekopieerd',
		useKey: 'Zet de sleutel in een header, nooit in het adres:',
		header: 'Header',
		bearer: 'Of: “Authorization: Bearer …”.',
		endpoints: 'Adressen',
		endpointMcp: 'MCP-server, voor assistenten',
		endpointAdd: 'Toevoegen zonder MCP, voor spraak en snelkoppelingen',
		endpointSummary: 'Cijfers voor een dashboard',
		done: 'Klaar'
	},

	/** Spoken answers of POST /api/add (voice assistants read them out). */
	voice: {
		added: (names: string, list: string) => `${names} op ${list} gezet.`,
		nothing: 'Er is niets op de lijst gezet.',
		failed: (names: string) => `Niet gelukt: ${names}.`,
		and: 'en',
		lists: { weekly: 'de lijst', bulk: 'de grote inkoop' }
	},

	mcpResources: {
		weekly: 'Boodschappenlijst (Wekelijks)',
		bulk: 'Boodschappenlijst (Grote inkoop)',
		week: 'Weekmenu',
		recipes: 'Recepten',
		recipe: 'Recept'
	},

	/** MCP prompts: people pick these in their assistant, in the connection's language. */
	mcpPrompts: {
		whatToBuy: {
			title: 'Wat moet ik nog kopen?',
			description: 'Wat er op de lijst staat en wat we meestal kopen maar er niet op staat.',
			text: 'Wat moet ik nog kopen? Geef wat er open op de wekelijkse lijst staat (get_list), kort en gegroepeerd. Noem daarna wat we meestal kopen maar er nu niet op staat (get_regulars), als vraag. Zet niets op de lijst zonder dat ik het zeg.'
		},
		addToList: {
			title: 'Op de lijst zetten',
			description: 'Zet producten op de boodschappenlijst.',
			itemsArg: 'Wat er op moet, bv. "melk, 2 uien, koffie"',
			text: (items: string) =>
				`Zet dit op de boodschappenlijst: ${items}. Gebruik add_items met de namen zoals ik ze zeg. Als een naam op meerdere producten lijkt, vraag welk ik bedoel in plaats van zelf te kiezen. Zeg kort wat er op de lijst staat.`
		},
		planWeek: {
			title: 'Plan mijn week',
			description: 'Stel maaltijden voor deze week voor en plan ze na akkoord.',
			mealsArg: 'Hoeveel maaltijden (standaard: de dagen die nog leeg zijn)',
			notesArg: 'Wensen, bv. "vegetarisch op maandag, snel op woensdag"',
			text: (meals: string | undefined, notes: string | undefined) =>
				[
					`Help me de week plannen${meals ? `: ${meals} maaltijden` : ''}.`,
					'Bekijk eerst het weekmenu (get_week) en wat we al even niet gegeten hebben (suggest_meals), en kijk of er iets snel vervalt (get_expiring).',
					notes ? `Wensen: ${notes}.` : '',
					'Stel een plan per dag voor met onze eigen recepten waar het kan, en plan pas in (add_meal) als ik akkoord ga.',
					'Zet geen ingrediënten op de lijst: die kijken we zelf na in de app (Nakijken).'
				]
					.filter(Boolean)
					.join(' ')
		},
		categorize: {
			title: 'Producten indelen',
			description: 'Deel de producten op de lijst (of alle producten) in categorieën in.',
			scopeArg: '"lijst" (wat er nu op staat, standaard) of "alles"',
			text: (all: boolean) =>
				[
					`Deel ${all ? 'al onze producten' : 'de producten op onze boodschappenlijst'} in categorieën in voor de app. Bekijk ze met get_categories (scope "${all ? 'all' : 'list'}").`,
					'Geef elk product zonder categorie, of met een categorie geraden uit de naam (set_by "name") die niet past, een categorie uit onze lijst. Maak alleen een nieuwe categorie (new_categories) als er echt geen past.',
					'Laat wat wij zelf kozen (set_by "family") staan. Vind je dat daar iets niet klopt, noem het dan en vraag of je het mag aanpassen; gebruik override_family alleen voor wat ik bevestig.',
					'Sla op met set_categories en zeg kort wat je deed.'
				].join(' ')
		},
		expiring: {
			title: 'Vervalt er iets?',
			description: 'Wat deze week vervalt en of een maaltijd beter verschuift.',
			text: 'Vervalt er deze week iets? Gebruik get_expiring en get_week. Als een maaltijd beter vroeger komt zodat niets weggegooid wordt, stel dat voor; verschuif pas na mijn akkoord.'
		},
		structure: {
			title: 'Recept structureren',
			description:
				'Zet de bereiding van een recept (of van alle recepten) om in onderdelen en stappen voor de app.',
			recipeArg: 'Welk recept, of "alle"',
			redoArg: '"ja" om recepten met een actuele structuur ook opnieuw te doen',
			text: (recipe: string, redo: boolean) =>
				[
					/^(alle|all|toutes)$/i.test(recipe.trim())
						? `Structureer onze recepten voor de app (Bereiding → Gestructureerd). Neem uit list_recipes de recepten met structure "none" of "stale"${redo ? ', en ook die met "current"' : ''}, en doe ze één voor één.`
						: `Structureer het recept "${recipe}" voor de app (Bereiding → Gestructureerd). Zoek het met list_recipes.`,
					'Lees elk recept met get_recipe. Verdeel de bereiding in een paar onderdelen (bv. "Saus", "Deeg", "Afwerken"). Een deelrecept wordt een eigen onderdeel met recipe = zijn ref en zonder stappen; structureer het deelrecept zelf apart als het nog geen actuele structuur heeft.',
					'Geef bij elke stap de refs van wat hij gebruikt, met een korte bereidingswijze ("fijn gesneden") als die in de tekst staat. Geef elke stap minutes: uit de tekst, of je eigen schatting als die niets zegt (de tijdlijn verschijnt pas als de meeste stappen een duur hebben); hands_off bij wachten (sudderen, oven, rusten, marineren), en after als een stap op iets anders wacht dan de vorige stap, zodat onderdelen naast elkaar kunnen lopen (oven voorverwarmen: after = []).',
					'Behoud de taal en de woorden van het recept; splits lange stappen, maar verzin geen ingrediënten of stappen. Sla op met set_recipe_structure en zeg kort wat je gedaan hebt.'
				].join(' ')
		},
		cook: {
			title: 'Kook mee',
			description: 'Begeleid me stap voor stap bij het koken van een recept, geschikt voor spraak.',
			recipeArg: 'Welk recept, bv. "puttanesca"',
			servingsArg: 'Voor hoeveel personen (standaard: zoals in het recept)',
			text: (recipe: string, servings: string | undefined) =>
				[
					`Kook met mij mee: ${recipe}${servings ? `, voor ${servings} personen` : ''}. Ik heb mijn handen vol en praat met je, dus houd elk antwoord kort en gesproken: geen lijstjes, opmaak of emoji, getallen zoals je ze zegt.`,
					'Zoek het recept met list_recipes en lees het met get_recipe (include_structure, en servings als ik een aantal personen noem). Staat er een note_next_time, zeg die eerst.',
					'Zeg kort wat ik klaar moet zetten en vraag of ik klaar ben. Geef daarna telkens één stap, met de hoeveelheden van wat die stap gebruikt, en wacht tot ik "volgende", "klaar" of "ok" zeg. "Herhaal" zegt de stap opnieuw, "terug" gaat een stap terug.',
					'Heeft het recept een structuur, volg die: begin met wat lang wacht (water opzetten, oven voorverwarmen), en geef tijdens een wachtstap (handsOff) de stappen die ondertussen kunnen. Zeg bij een wachtstap hoe lang hij duurt en zet een timer als je dat kunt, anders vraag me er een te zetten; zeg wanneer ik terug moet komen. De minuten van een werkstap zijn een schatting, geen timer. Zonder structuur volg je de stappen uit steps.',
					'Beantwoord tussendoor vragen (vervangen, hoeveel zout, is het gaar) kort en ga dan verder waar we waren. Verander niets aan het recept, de lijst of het weekmenu.'
				].join(' ')
		}
	},

	oauth: {
		title: 'Koppeling toestaan',
		intro: (client: string, family: string) =>
			`${client} vraagt toegang tot de lijst, het weekmenu en de recepten van ${family}.`,
		defaultClient: 'Een assistent',
		defaultLabel: 'Assistent',
		label: 'Naam van de koppeling',
		labelHint: 'Zo staat ze onder Instellingen → Koppelingen. Daar kan je ze altijd intrekken.',
		returnTo: (host: string) => `Daarna ga je terug naar ${host}.`,
		allow: 'Toestaan',
		deny: 'Weigeren',
		invalidTitle: 'Deze koppeling werkt niet',
		invalid:
			'De aanvraag van de assistent klopt niet of is verlopen. Begin opnieuw met koppelen in de assistent.'
	},

	products: {
		title: 'Producten opruimen',
		back: '‹ Instellingen',
		intro: 'Voeg dubbele producten samen, hernoem ze of geef ze andere namen.',
		search: 'Zoek een product',
		duplicates: 'Mogelijk dubbel',
		duplicatesHint: 'Samenvoegen houdt de meest gebruikte naam; de andere blijft vindbaar.',
		merge: 'Samenvoegen',
		notDuplicate: 'Niet dubbel',
		mergeLabel: (a: string, b: string) => `${a} en ${b} samenvoegen`,
		meta: {
			uses: (n: number) => `${n}× toegevoegd`,
			aliases: (n: number) => (n === 1 ? '1 andere naam' : `${n} andere namen`),
			onList: 'op de lijst',
			recipes: (n: number) => (n === 1 ? 'in 1 recept' : `in ${n} recepten`)
		},
		open: (name: string) => `${name}: bewerken`,
		name: 'Naam',
		save: 'Bewaren',
		aliases: 'Andere namen',
		aliasesHint: 'Ook zo vind je dit product, bv. “onions” of een tikfout.',
		addAlias: 'Andere naam toevoegen',
		add: 'Toevoegen',
		removeAlias: (alias: string) => `${alias} weghalen`,
		sameAs: 'Is hetzelfde als…',
		sameAsHint: 'Alles van dit product (lijst, recepten, geschiedenis) gaat naar het andere.',
		confirmMerge: (from: string, into: string) =>
			`${from} samenvoegen met ${into}? ${from} verdwijnt, maar blijft vindbaar als andere naam van ${into}.`,
		merged: (from: string, into: string) => `${from} samengevoegd met ${into}`,
		order: 'Plek in de winkel',
		place: (list: string, n: number, total: number) => `${list}: plek ${n} van ${total}`,
		noPlace: (list: string) => `${list}: nog geen plek`,
		earlier: 'Eerder in de winkel',
		later: 'Later in de winkel',
		remove: 'Product verwijderen',
		removeBlocked: 'Kan niet weg zolang het op de lijst of in een recept staat.',
		confirmRemove: (name: string) =>
			`${name} verwijderen? Je kan het later gewoon opnieuw toevoegen.`,
		removed: (name: string) => `${name} verwijderd`,
		taken: 'Die naam heeft al een ander product.',
		renamed: 'Naam aangepast'
	},

	categories: {
		title: 'Categorieën',
		back: '‹ Instellingen',
		intro:
			'Een klein label op de lijst, zodat je snel ziet of er iets ontbreekt. Een nieuw product krijgt er een op basis van zijn naam; klopt dat niet voor jullie, kies dan zelf.',
		assistant:
			'Een gekoppelde assistent kan alle producten in één keer indelen. Wat jullie zelf kozen, verandert hij pas als jullie akkoord gaan.',
		label: 'Categorie',
		none: 'Geen',
		new: '+ Nieuw',
		newName: 'Naam van de categorie',
		add: 'Toevoegen',
		create: 'Nieuwe categorie',
		name: 'Naam',
		color: 'Kleur',
		colorLabel: (n: number) => `Kleur ${n}`,
		save: 'Bewaren',
		edit: (name: string) => `${name} bewerken`,
		products: (n: number) => (n === 1 ? '1 product' : `${n} producten`),
		remove: 'Categorie verwijderen',
		confirmRemove: (name: string) =>
			`${name} verwijderen? De producten erin krijgen weer een categorie op basis van hun naam, of geen.`,
		removed: (name: string) => `${name} verwijderd`,
		created: (name: string) => `${name} toegevoegd`,
		taken: 'Die categorie bestaat al.',
		missing: (names: string[]) =>
			`Nog niets uit ${names.length > 1 ? `${names.slice(0, -1).join(', ')} of ${names.at(-1)}` : names[0]}`
	},

	admin: {
		title: 'Gezinnen',
		loginTitle: 'Beheer',
		loginIntro: 'Alleen voor wie de server beheert.',
		password: 'Beheerwachtwoord',
		newPassword: 'Beheerwachtwoord (minstens 12 tekens)',
		repeatPassword: 'Herhaal het wachtwoord',
		passwordTooShort: 'Kies minstens 12 tekens.',
		passwordMismatch: 'De twee wachtwoorden zijn niet gelijk.',
		wrongPassword: 'Dat wachtwoord klopt niet.',
		login: 'Aanmelden',
		setupTitle: 'Beheer instellen',
		setupIntro:
			'Kies een beheerwachtwoord. Daarmee nodig je gezinnen uit en beheer je ze; het staat los van elke gezinscode.',
		logout: 'Afmelden',
		intro: 'Gezinnen op deze server. Elk gezin heeft zijn eigen lijst, recepten en code.',
		members: (n: number) => (n === 1 ? '1 persoon' : `${n} personen`),
		since: (date: string) => `sinds ${date}`,
		disabled: 'uitgeschakeld',
		disable: 'Uitschakelen',
		enable: 'Weer inschakelen',
		confirmDisable: (name: string) =>
			`${name} uitschakelen? Ze kunnen zich dan niet meer aanmelden. Hun gegevens blijven bewaard.`,
		invite: 'Uitnodiging maken',
		inviteHint: 'Stuur deze link naar een vriend. Hij werkt één keer en 14 dagen lang.',
		copy: 'Kopiëren',
		copied: 'Link gekopieerd',
		openInvites: 'Openstaande uitnodigingen',
		expires: (date: string) => `geldig tot ${date}`,
		revoke: 'Intrekken',
		link: 'Gezinnen beheren',
		resetCode: 'Nieuwe gezinscode',
		confirmResetCode: (name: string) =>
			`Nieuwe gezinscode voor ${name}? Hun toestellen worden afgemeld en hebben de nieuwe code nodig.`,
		newCode: (name: string) => `Nieuwe gezinscode voor ${name}`,
		newCodeHint: 'Geef deze code door; hij wordt maar één keer getoond.',
		rename: 'Naam wijzigen',
		renameLabel: (name: string) => `Nieuwe naam voor ${name}`,
		save: 'Bewaren',
		renameHint: 'Met deze naam meldt het gezin zich aan op nieuwe toestellen.',
		sharedTitle: 'Gedeelde recepten',
		sharedBy: (family: string, author: string | null) =>
			author ? `${family} · door ${author}` : family,
		removeShared: 'Verwijderen',
		removeSharedLabel: (name: string) => `${name} verwijderen`,
		confirmRemoveShared: (name: string) =>
			`${name} van de server halen? Gezinnen die het toegevoegd hebben, houden een eigen kopie. Het gezin kan het later opnieuw delen.`
	},

	import: {
		back: '‹ Recepten',
		title: 'Recept plakken',
		intro:
			'Plak een recept uit een website of bericht, gerust in het Engels. Je kijkt alles na voor het bewaard wordt.',
		textLabel: 'Recepttekst',
		convert: 'Omzetten',
		converting: 'Bezig…',
		nothing: 'Geen ingrediënten gevonden. Staat er een lijst met hoeveelheden in de tekst?',
		reviewTitle: 'Nieuw recept',
		reviewSub: 'Geplakt recept · omgezet naar jouw producten',
		reviewSubLlm: 'Geplakt recept · omgezet naar jouw producten (deels vertaald door AI)',
		name: 'Naam',
		ingredients: 'Ingrediënten',
		tapToChange: 'tik om te wijzigen',
		status: { known: 'Bekend', new: 'Nieuw', choose: 'Kies' },
		whichOne: 'Welke bedoel je?',
		newSuffix: (name: string) => `${name} (nieuw)`,
		approx: (qty: string) => `± ${qty}`,
		product: 'Product',
		amount: 'Hoeveelheid',
		remove: 'Weglaten',
		edit: (source: string) => `${source}: wijzigen`,
		remembered: (names: string) => `${names} … worden onthouden. Volgende keer gaat het vanzelf.`,
		save: (n: number) => `Recept bewaren · ${n} ${n === 1 ? 'ingrediënt' : 'ingrediënten'}`,
		saveHint: 'De originele tekst blijft bewaard om mee te koken',
		chooseFirst: 'Kies eerst bij de oranje regels welk product je bedoelt.',
		saved: (name: string) => `${name} bewaard`
	},

	cards: {
		title: 'Klantenkaarten',
		back: '‹ Lijst',
		finished: 'Klaar met winkelen',
		finishedText: (n: number) =>
			n === 1
				? '1 product gekocht. Toon je kaart aan de kassa.'
				: `${n} producten gekocht. Toon je kaart aan de kassa.`,
		empty:
			'Nog geen kaarten. Voeg je klantenkaart of een kortingsbon toe, dan staat hij hier klaar aan de kassa.',
		add: '+ Kaart toevoegen',
		edit: 'Bewerken',
		done: 'Klaar',
		name: 'Naam',
		namePlaceholder: 'bv. Colruyt Xtra',
		code: 'Code of nummer',
		format: 'Soort code',
		formats: { code128: 'Streepjescode', ean13: 'EAN-13 (13 cijfers)', qr: 'QR-code' },
		save: 'Bewaren',
		remove: (name: string) => `${name} verwijderen`,
		confirmRemove: (name: string) => `${name} verwijderen?`,
		invalid: 'Die code past niet bij deze soort. EAN-13 heeft 13 cijfers.',
		toList: 'Naar de lijst',
		open: 'Kaarten',
		shop: 'Winkel (optioneel)',
		noShop: 'Geen',
		show: (name: string) => `${name} tonen`,
		wasIn: (shop: string) => `Was je in ${shop}?`,
		wasInText: 'De volgorde waarin je afvinkte, past beter bij die winkel.',
		wasInYes: 'Ja',
		wasInNo: 'Nee',
		movedTo: (shop: string) => `Ronde verplaatst naar ${shop}`
	},

	check: {
		title: 'Ingrediënten nakijken',
		back: '‹ Terug',
		summary: (meals: number, products: number, onList: number) =>
			[
				meals === 1 ? '1 maaltijd' : `${meals} maaltijden`,
				`samengevoegd tot ${products} ${products === 1 ? 'product' : 'producten'}`,
				onList ? `${onList} al op de lijst` : ''
			]
				.filter(Boolean)
				.join(' · '),
		toBuy: 'Te kopen',
		toBuyHint: 'tik om uit te vinken',
		all: 'Alles',
		none: 'Geen',
		allLabel: (group: string) => `${group}: alles aanvinken`,
		noneLabel: (group: string) => `${group}: alles uitvinken`,
		maybeHome: 'Wellicht in huis',
		maybeHomeHint: 'Die sla je meestal over. Vink enkel aan wat op is.',
		reasonSkipped: (have: number, n: number) => `${have} van de laatste ${n} keer overgeslagen`,
		reasonStaple: 'Meestal in huis',
		reasonOptional: 'Optioneel in het recept',
		bought: (when: string) => `${when} gekocht`,
		markedOut: 'Op — net door jou aangevinkt',
		onList: 'Al op de lijst',
		onListHint: 'Vink uit om te delen met wat er al op staat.',
		onListAdd: (now: string, to: string) => `Op de lijst ${now} → wordt ${to}`,
		onListShared: (now: string) => `Gedeeld: ${now || 'wat op de lijst staat'} blijft`,
		submit: (n: number) =>
			n === 0
				? 'Niets op de lijst zetten'
				: n === 1
					? '1 product op de lijst zetten'
					: `${n} producten op de lijst zetten`,
		done: (n: number) =>
			n === 1 ? '1 product op de lijst gezet' : `${n} producten op de lijst gezet`,
		nothing: 'Er is niets na te kijken.',
		toList: 'Naar de lijst'
	},

	recipe: {
		back: '‹ Recepten',
		newTitle: 'Nieuw recept',
		forMeal: (title: string, day: string) =>
			`Voor ${title}${day ? ` op ${day}` : ''}: na het bewaren staat dit recept op het weekmenu.`,
		save: 'Bewaren',
		name: 'Naam',
		servings: 'Porties',
		fewer: 'Minder porties',
		more: 'Meer porties',
		ingredients: 'Ingrediënten',
		optionalHint: 'optioneel = standaard niet aangevinkt',
		optional: 'optioneel',
		optionalLabel: (name: string) => `${name} is optioneel`,
		amountLabel: (name: string) => `Hoeveelheid ${name}`,
		removeIngredient: (name: string) => `${name} weghalen`,
		addIngredient: '+ Ingrediënt toevoegen',
		addIngredientHint: 'typ “2 uien”',
		addIngredientLabel: 'Ingrediënt toevoegen',
		isNew: 'nieuw product',
		noIngredients: 'Nog geen ingrediënten.',
		instructions: 'Bereiding & originele tekst',
		instructionsLabel: 'Bereiding',
		originalText: 'Originele tekst',
		delete: 'Recept verwijderen',
		confirmDelete: 'Dit recept verwijderen? Eerdere maaltijden blijven bewaard.',
		addPhoto: 'Foto van het resultaat toevoegen',
		changePhoto: 'Andere foto',
		removePhoto: 'Foto verwijderen',
		confirmRemovePhoto: 'Deze foto verwijderen?',
		photoAlt: (name: string) => `${name}, zoals het gelukt is`,
		photoFailed: 'De foto toevoegen lukte niet',
		nameRequired: 'Geef het recept een naam.',
		saved: (name: string) => `${name} bewaard`,
		deleted: (name: string) => `${name} verwijderd`,
		addToList: 'Op de lijst zetten',
		minutes: 'Tijd',
		minutesLabel: 'Bereidingstijd in minuten (optioneel)',
		minutesUnit: 'min',
		isRecipe: 'recept',
		factorLabel: (name: string) => `Hoeveel keer ${name}`,
		factorHint: '×1 = het hele recept',
		loop: 'Een recept kan zichzelf niet bevatten.',
		usedIn: 'Gebruikt in',
		share: 'Delen met iedereen',
		shareHint:
			'Andere gezinnen op deze server kunnen het toevoegen, en het staat op de openbare receptenpagina (ook zonder aanmelden). Je gezinsnaam wordt niet getoond.',
		shareAuthor: 'Naam bij het recept (optioneel)',
		shareView: 'Bekijk op de receptenpagina ›',
		shareSubs: 'Deelrecepten worden mee gedeeld.',
		confirmShare: (hint: string) => `Dit recept met iedereen delen? ${hint}`,
		shareDone: 'Gedeeld met iedereen',
		stopSharing: 'Niet meer delen',
		confirmStopSharing:
			'Dit recept niet meer delen? Gezinnen die het toevoegden, houden hun eigen kopie.',
		stopSharingDone: 'Niet meer gedeeld',
		linkedBy: (author: string | null) =>
			author ? `Gedeeld door ${author}` : 'Gedeeld door een ander gezin',
		linkedHint: 'Volgt het origineel: wijzigingen van de auteur komen vanzelf mee.',
		iconPick: 'Icoon kiezen',
		iconAuto: 'Automatisch',
		iconAutoHint: 'Kiest er een bij de naam.',
		iconNames: {
			utensils: 'Bestek',
			soup: 'Soep of curry',
			salad: 'Salade',
			'cooking-pot': 'Stoofpot',
			pizza: 'Pizza',
			sandwich: 'Broodje, wrap of taco',
			hamburger: 'Burger',
			'bowl-chopsticks': 'Rijst, noedels of wok',
			flame: 'Barbecue',
			croissant: 'Ontbijt',
			pasta: 'Pasta',
			wheat: 'Granen of brood',
			potato: 'Aardappelen',
			fries: 'Frietjes',
			'leafy-green': 'Groenten',
			broccoli: 'Broccoli of bloemkool',
			carrot: 'Wortel of pompoen',
			tomato: 'Tomaat',
			pepper: 'Paprika of peper',
			mushroom: 'Champignons',
			onion: 'Ui',
			avocado: 'Avocado',
			bean: 'Bonen of linzen',
			sprout: 'Spruitjes of veggie',
			beef: 'Vlees',
			ham: 'Hesp of worst',
			bacon: 'Spek',
			drumstick: 'Kip',
			fish: 'Vis',
			shrimp: 'Scampi of mosselen',
			egg: 'Ei of pannenkoek',
			'egg-fried': 'Spiegelei',
			sauce: 'Saus',
			milk: 'Melk of pap',
			cheese: 'Kaas',
			apple: 'Appel',
			citrus: 'Citroen of sinaas',
			cherry: 'Kersen',
			'cake-slice': 'Taart',
			cake: 'Verjaardag',
			cupcake: 'Cupcake of muffin',
			cookie: 'Koekjes',
			donut: 'Donut of oliebol',
			dessert: 'Dessert of mousse',
			'ice-cream-bowl': 'IJs',
			'ice-cream-cone': 'IJshoorntje',
			nut: 'Noten'
		} satisfies Record<RecipeIcon, string>,
		iconGroups: {
			dishes: 'Gerechten',
			starch: 'Pasta, granen en aardappelen',
			vegetables: 'Groenten',
			protein: 'Vlees, vis en ei',
			sauces: 'Sauzen en zuivel',
			sweet: 'Fruit en zoet'
		} satisfies Record<IconGroup, string>,
		linkedGone: 'Dit recept wordt niet meer gedeeld.',
		copy: 'Eigen kopie maken',
		copyHint: 'Daarna kan je het aanpassen; het volgt het origineel niet meer.',
		copied: 'Nu je eigen recept',
		removeLinked: 'Uit mijn recepten halen',
		cancel: '‹ Terug'
	},

	cook: {
		back: '‹ Terug',
		edit: 'Bewerken',
		/** M14: the method as written or as structured by an assistant */
		variant: 'Bereiding tonen',
		written: 'Zoals geschreven',
		structured: 'Gestructureerd',
		structureStale: 'Deze structuur hoort bij een oudere versie van het recept.',
		handsOff: 'Wachten',
		otherIngredients: 'Overige',
		timeline: 'Tijdlijn',
		estimate: (time: string) => `± ${time}`,
		timelineLabel: (time: string) => `Tijdlijn voor één kok, ongeveer ${time}`,
		timelineWork: 'werk',
		timelineWait: 'wachten',
		meanwhile: 'Intussen',
		meanwhileGo: (section: string) => `Naar ${section}`,
		start: 'Koken',
		stop: 'Klaar met koken',
		awake: 'Scherm blijft aan',
		servings: 'Porties',
		amount: 'Hoeveelheid',
		fewer: 'Minder',
		more: 'Meer',
		servingsCount: (n: number) => (n === 1 ? '1 portie' : `${n} porties`),
		resetServings: (n: number) => `Terug naar ${n}`,
		resetFactor: 'Terug naar ×1',
		ingredients: 'Ingrediënten',
		gatherHint: 'Tik wat je klaarzet',
		gathered: (name: string) => `${name} klaargezet`,
		showSub: (name: string) => `Ingrediënten van ${name}`,
		openSub: (name: string) => `${name} openen`,
		steps: 'Bereiding',
		noSteps: 'Nog geen bereiding. Je kan ze toevoegen via Bewerken.',
		stepDone: (n: number) => `Stap ${n} klaar`,
		startTimer: (text: string) => `Timer van ${text} starten`,
		timerLabel: (name: string, step: number) => `${name} · stap ${step}`,
		timerDone: 'Klaar!',
		toMenu: 'Op het menu zetten',
		planTitle: 'Op het menu zetten',
		planHint: 'De ingrediënten kijk je daarna na, zoals bij elke maaltijd.',
		planSkip: 'Geen dag, enkel nakijken',
		planFree: 'Vrij',
		planTaken: 'Al een maaltijd gepland',
		timers: 'Timers',
		timerRang: (label: string) => `Timer klaar: ${label}`,
		stopTimer: (label: string) => `Timer ${label} stoppen`,
		restart: 'Opnieuw beginnen',
		shared: 'Gedeeld met iedereen',
		minutes: (n: number) =>
			n >= 60 ? `${Math.floor(n / 60)} u${n % 60 ? ` ${n % 60}` : ''}` : `${n} min`
	},

	shared: {
		title: 'Gedeelde recepten',
		intro: 'Recepten die gezinnen op deze server met iedereen delen.',
		back: '‹ Recepten',
		search: 'Zoek op naam',
		author: 'Door',
		anyAuthor: 'Iedereen',
		ingredient: 'Met ingrediënt',
		ingredientPlaceholder: 'bv. kip',
		time: 'Tijd',
		anyTime: 'Maakt niet uit',
		maxMinutes: (n: number) => `Hoogstens ${n} min`,
		filter: 'Filteren',
		clear: 'Wis filters',
		count: (n: number) => (n === 1 ? '1 recept' : `${n} recepten`),
		none: 'Geen gedeelde recepten gevonden.',
		empty: 'Nog niemand deelt een recept. Zet “Delen met iedereen” aan bij een van je recepten.',
		by: (author: string) => `door ${author}`,
		minutes: (n: number) =>
			n >= 60 ? `${Math.floor(n / 60)} u${n % 60 ? ` ${n % 60}` : ''}` : `${n} min`,
		servings: (n: number) => `${n} porties`,
		contains: 'Met',
		ingredients: 'Ingrediënten',
		instructions: 'Bereiding',
		optional: 'optioneel',
		add: 'Toevoegen aan mijn recepten',
		addAndList: 'Op de lijst zetten',
		added: (name: string) => `${name} staat bij je recepten`,
		open: 'Openen bij mijn recepten',
		login: 'Meld je aan om dit recept aan je lijst toe te voegen.',
		loginLink: 'Aanmelden',
		shareLink: 'Link delen',
		linkCopied: 'Link gekopieerd',
		browse: 'Gedeelde recepten ›',
		notFound: 'Recept niet gevonden'
	},

	welcome: {
		title: 'Boodschappen, samen geregeld.',
		intro: 'Eén gedeelde lijst, een weekmenu en al je recepten, live op elke gsm van het gezin.',
		createFamily: 'Maak je gezin aan',
		noAi: 'Zonder AI',
		planTitle: 'Plan je week, koop enkel wat ontbreekt.',
		steps: [
			[
				'Plan.',
				'Zet recepten op een dag; iedereen in het gezin kan. Ze stelt voor wat je al lang niet maakte.'
			],
			[
				'Nakijken.',
				'Alle ingrediënten samengevoegd. Wat je meestal nog in huis hebt, is al uitgevinkt, met de reden erbij.'
			],
			['Bijsturen.', 'Vervalt de kip binnenkort? Ze stelt voor om die maaltijd te verschuiven.']
		],
		weekAlt: 'Het weekmenu',
		checkAlt: 'Ingrediënten nakijken',
		learnTitle: 'Ze leert hoe jij winkelt.',
		learnIntro: 'Niets in te stellen: je typt gewoon namen.',
		staplesTitle: 'Vaste producten',
		staplesText: 'Wat je vaak koopt, staat klaar als knopje. Eén tik en het staat erop.',
		staplesAlt: 'Vaste producten als knopjes op de lijst',
		shopTitle: 'In de winkel',
		shopText:
			'In de volgorde van je ronde. Het scherm blijft aan, het werkt zonder bereik en toont je klantenkaart.',
		shopAlt: 'Winkelen: afvinken in de volgorde van je ronde',
		recipesTitle: 'Recepten in één tik',
		recipesText: 'Op de lijst, op het menu, of meteen koken met stappen en timers.',
		recipesAlt: 'Koken met stappen en een timer',
		aiBadge: 'Optioneel · met AI',
		aiTitle: 'Of vraag het gewoon.',
		aiIntro:
			'Een ingebouwde koppeling (MCP) laat Claude of een andere assistent meewerken, met veel meer dan „zet melk op de lijst”:',
		aiPoints: [
			'De week plannen rond wat bijna vervalt',
			'Maaltijden verschuiven',
			'Recepten uitschrijven, importeren en structureren',
			'Je stap voor stap door een recept loodsen'
		],
		aiTrust:
			'Jij beslist wat er in de kast staat: een assistent zet nooit zelf de ingrediënten van een maaltijd op de lijst.',
		chatLabel: 'Voorbeeldgesprek met een assistent',
		chat: [
			'Plan volgende week. Gebruik de kippendijen die vrijdag vervallen, en woensdag moet het snel gaan.',
			'Maandag kipcurry, dan zijn de kippendijen op. Woensdag pasta puttanesca. Donderdag lasagne: die maakten jullie al zes weken niet. Zo op het menu?',
			'Top. Wissel maandag en woensdag.',
			'Staat op het menu, iedereen ziet het meteen. De ingrediënten kijk je zelf na in de app.'
		],
		installTitle: 'Zet de app op je beginscherm',
		installIntro:
			'Dan opent ze als een gewone app, zonder adresbalk. Je hoeft niets te downloaden uit een winkel.',
		ios: 'iPhone en iPad (Safari)',
		iosSteps: [
			'Open deze pagina in Safari.',
			'Tik op de deelknop: het vierkantje met een pijl omhoog. Zie je die niet, tik dan eerst op ···.',
			'Kies „Zet op beginscherm”. Staat het er niet bij, scroll dan naar onder of tik op „Meer”.',
			'Tik op „Voeg toe”.'
		],
		android: 'Android (Chrome)',
		androidSteps: [
			'Open deze pagina in Chrome.',
			'Tik op ⋮ rechtsboven.',
			'Kies „Toevoegen aan startscherm” of „App installeren”.',
			'Tik op „Installeren”.'
		],
		inviteHint: 'Wil je meedoen? Vraag een uitnodiging aan wie je deze pagina stuurde.',
		haveFamily: 'Al een gezin? Aanmelden',
		whatIsThis: 'Wat is MiseEnCart?'
	},

	auth: {
		loginTitle: 'Welkom terug',
		loginIntro:
			'Vul de naam van je gezin en de gezinscode in. Dit toestel blijft daarna een jaar aangemeld.',
		familyLabel: 'Naam van je gezin',
		wrongFamilyOrPin: 'Gezinsnaam of code klopt niet.',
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
		newPinLabel: 'Gezinscode (minstens 8 tekens)',
		repeatPinLabel: 'Herhaal de gezinscode',
		pinTooShort: 'Kies minstens 8 tekens.',
		pinTooLong: 'Dat is te lang.',
		pinMismatch: 'De twee codes zijn niet gelijk.',
		yourName: 'Jouw naam',
		familyRequired: 'Geef je gezin een naam.',
		familyTaken: 'Die gezinsnaam is al in gebruik. Kies een andere, bv. met je familienaam erbij.',
		familyHint: 'Daarmee meld je je straks aan, samen met de code. Bv. “Familie Peeters”.',
		inviteTitle: 'Welkom!',
		inviteIntro:
			'Je bent uitgenodigd voor MiseEnCart. Kies een naam voor je gezin en een gezinscode; daarmee melden je huisgenoten zich aan.',
		inviteInvalid: 'Deze uitnodiging is verlopen of al gebruikt. Vraag een nieuwe link.',
		honestTitle: 'Eerlijk is eerlijk',
		openSource: 'De code is open: kijk gerust mee op GitHub',
		honestText:
			'Dit draait op de server van wie je uitnodigde. Die kan jullie lijst, recepten en klantenkaarten in principe inkijken. We gaan ervan uit dat die betere dingen te doen heeft dan bij te houden hoeveel choco jullie kopen. Andere gezinnen zien niets van jullie, behalve recepten die je zelf deelt.',
		family: (name: string) => `Gezin: ${name}`,
		nameRequired: 'Vul je naam in.',
		start: 'Starten',

		whoTitle: 'Wie ben je?',
		whoIntro: 'Zo zie je op de lijst wie iets toevoegde. Je kiest dit één keer per toestel.',
		someoneElse: 'Iemand anders',
		newName: 'Naam',
		addMe: 'Dat ben ik',
		logout: 'Afmelden op dit toestel'
	},

	week: {
		title: 'Deze week',
		heading: (week: number, range: string) => `Week ${week} · ${range}`,
		days: 'Dagen van de week',
		today: 'Vandaag',
		addMeal: '+ Maaltijd toevoegen',
		addMealTo: (day: string) => `Maaltijd toevoegen op ${day}`,
		nextWeek: 'Volgende week',
		/** a later week on the menu */
		laterWeek: (week: number) => `Week ${week}`,
		carryOver: 'Nog te maken',
		carryOverHint: 'Vorige week niet afgevinkt. Sleep naar een dag of vink af.',
		made: 'Gemaakt',
		skipped: 'Niet gemaakt',
		markMade: (title: string) => `${title}: gemaakt`,
		markSkipped: (title: string) => `${title}: niet gemaakt`,
		toCheck: 'nakijken',
		ingredients: (n: number) => `${n} ingr.`,
		drag: (title: string) => `${title} verslepen`,
		open: (title: string) => `${title}: details`,
		hint: 'Sleep om te herschikken. Vink een dag af als hij gemaakt is; niet afgevinkt schuift mee naar volgende week.',
		suggestions: 'Al even niet gemaakt',
		weeksAgo: (n: number) => `${n} wk`,
		suggestLabel: (name: string, why: string) => `${name}, ${why}: toevoegen`,
		/** the reason on a suggestion chip */
		suggestSeason: 'rond deze tijd',
		suggestRhythm: (weeks: string, every: number) =>
			`${weeks} · meestal ${every === 1 ? 'elke week' : `om de ${every} wk`}`,
		/** leftover hint: "Nog selder en prei over na Tomatensoep?" */
		leftoverTitle: (items: string[], meal: string) =>
			`Nog ${items.map((i) => i.toLowerCase()).join(' en ')} over na ${meal}?`,
		leftoverText: (recipe: string) => `${recipe} gebruikt dat ook.`,
		leftoverButton: 'Inplannen',
		leftoverDismiss: 'Niet nu',
		checkOne: (title: string, n: number) => `${title}: ${n} nakijken`,
		checkMany: (n: number) => `${n} ingrediënten nakijken`,
		planned: (title: string, day: string) => `${title} op ${day} gezet`,
		plannedFree: (title: string, day: string) => `${title} op ${day} gezet (zonder recept)`,
		checkNow: 'Nakijken',
		moved: (title: string, day: string) => `${title} naar ${day}`,
		expiryUseBy: (item: string, day: string) => `${item} tot ${day}`,
		expiryBestBefore: (item: string, day: string) => `${item} · ten minste tot ${day}`,
		expiryLate: (item: string, day: string, n: number) =>
			`${item} · te gebruiken tot ${day} — ${n === 1 ? '1 dag' : `${n} dagen`} te laat`,
		moveTitle: (title: string, day: string) => `${title} naar ${day}?`,
		moveText: (item: string, day: string) =>
			`Dan is ${item.toLowerCase()} nog goed. ${day} is vrij.`,
		moveButton: 'Verplaatsen',
		perishables: 'Houdbaar',
		perishablesHint: 'Wat binnenkort op moet, ook wat niet in een recept zit.',
		addPerishable: '+ Product met datum',
		/** the family's free note on the week menu, under "Use by" */
		familyNote: {
			title: 'Notities',
			hint: 'Voor iedereen: wat nog gepland moet worden, wie een maaltijd kiest.',
			label: 'Notitie voor het gezin',
			placeholder: 'Bv. Wie kiest de maaltijd voor vrijdag?\n- [ ] feest plannen',
			by: (name: string | null, when: string) => (name ? `${name}, ${when}` : when),
			toolbar: 'Opmaak',
			bold: 'Vet',
			italic: 'Schuin',
			list: 'Lijst',
			todo: 'Te doen',
			heading: 'Titel'
		},
		useByShort: (day: string) => `te gebruiken tot ${day}`,
		bestBeforeShort: (day: string) => `ten minste tot ${day}`,
		expired: 'over datum',
		editPerishable: (name: string) => `${name}: datum wijzigen`,
		perishableSheet: {
			title: 'Houdbaar tot',
			product: 'Product',
			search: 'Zoek of typ een product',
			date: (name: string) => `Datum voor ${name}`,
			save: 'Bewaren',
			usedUp: 'Opgebruikt · datum weg'
		},
		mealSheet: {
			ingredients: 'Ingrediënten',
			ingredientsHint: 'Iets vergeten bij het nakijken? Zet het hier nog op de lijst.',
			toList: '+ Lijst',
			onList: 'Op de lijst',
			addToList: (name: string) => `${name} op de lijst zetten`,
			dates: 'Houdbaarheid',
			datesHint: 'Optioneel. Zo zie je welke maaltijd eerst moet.',
			dateLabel: (name: string) => `Houdbaar tot, ${name}`,
			kindLabel: (name: string) => `Soort datum, ${name}`,
			noDate: 'Geen datum',
			setDate: 'Datum…',
			moveTo: 'Verplaatsen naar',
			status: 'Status',
			planned: 'Gepland',
			recipe: 'Recept openen',
			cook: 'Koken',
			noRecipe:
				'Nog zonder recept. Met een recept kijk je de ingrediënten na en komen ze op de lijst.',
			chooseRecipe: 'Recept kiezen',
			makeRecipe: 'Maak er een recept van',
			linked: (title: string) => `Recept ${title} gekoppeld`,
			addDate: '+ Product met datum',
			remove: 'Van het menu halen',
			removed: (title: string) => `${title} van het menu gehaald`,
			addedBy: (name: string) => `Toegevoegd door ${name}`
		},
		/** a note on a day, apart from its meals */
		dayNote: {
			title: 'Notitie',
			add: 'Notitie bij deze dag',
			placeholder: 'Bv. oma komt langs, kerstfeestje',
			save: 'Bewaren',
			clear: 'Notitie verwijderen',
			open: (day: string, note: string) => `Notitie op ${day}: ${note}`
		},
		addSheet: {
			title: 'Maaltijd toevoegen',
			search: 'Zoek een recept of typ een maaltijd',
			freeText: (title: string) => `+ “${title}” als maaltijd zonder recept`,
			linkTitle: 'Recept kiezen',
			linkSub: (title: string) => `voor ${title}`,
			recipes: 'Recepten'
		}
	},

	recipes: {
		title: 'Recepten',
		search: 'Zoek een recept',
		empty: 'Nog geen recepten. Maak er een met “Nieuw recept”.',
		noMatch: 'Geen recept gevonden.',
		new: 'Nieuw recept',
		count: (n: number) => (n === 1 ? '1 ingrediënt' : `${n} ingrediënten`),
		linked: 'gedeeld',
		filters: 'Filters',
		/** the filter button; with n filters on, "Filters · 2" */
		filtersOn: (n: number) => (n ? `Filters · ${n}` : 'Filters'),
		sort: 'Sorteren',
		sortBy: {
			usual: 'Vaak gekozen',
			name: 'Naam (A–Z)',
			time: 'Snelst klaar',
			lastMade: 'Laatst gemaakt',
			stars: 'Meeste sterren'
		},
		neverMade: 'nog niet gemaakt',
		stars: 'Sterren',
		anyStars: 'Maakt niet uit',
		minStars: (n: number) =>
			n === 5 ? '5 sterren' : `Minstens ${n} ${n === 1 ? 'ster' : 'sterren'}`,
		/** tiles and the recipe page, for screen readers */
		starsLabel: (n: number) => (n === 1 ? '1 ster' : `${n} sterren`),
		setStars: (n: number) => (n === 1 ? '1 ster geven' : `${n} sterren geven`),
		clearStars: 'Sterren wissen',
		/** the recipe page: what the week menu remembers */
		madeTimes: (n: number) => `${n}× gemaakt`,
		lastMade: (when: string) => `laatst ${when}`,
		usualDay: (day: string) => `meestal op ${day}`,
		planned: (day: string) => `op het menu: ${day}`,
		/** "Volgende keer": the family's own note on a recipe */
		note: 'Volgende keer',
		noteAdd: 'Notitie voor de volgende keer',
		notePlaceholder: 'Bv. minder zout, 10 min langer in de oven',
		noteBy: (name: string | null, when: string) => (name ? `${name}, ${when}` : when),
		noteEdit: 'Notitie aanpassen',
		noteSave: 'Bewaren',
		noteCancel: 'Annuleren',
		noteClear: 'Wissen',
		noteHint: 'Alleen voor jullie gezin, ook bij een gedeeld recept.',
		notePrompt: 'Klaar! Iets om te onthouden voor de volgende keer?'
	},

	/** large screen (M7) */
	desk: {
		library: 'Recepten & producten',
		searchLabel: 'Zoek in recepten en producten',
		searchPlaceholder: 'Zoek of typ “melk, brood, eieren”',
		dragHint:
			'Sleep naar een dag of naar de lijst · + plant een recept of zet een product op de lijst',
		enterHint: 'Enter zet het bovenste product op de lijst',
		addLines: (n: number) => `Enter zet deze ${n} producten op de lijst`,
		addNew: (name: string) => `Enter zet “${name}” als nieuw product op de lijst`,
		frequent: 'Vaak gekocht',
		products: 'Producten',
		tagRecipe: (n: number) => `Recept · ${n}`,
		tagProduct: 'Product',
		planRecipe: (name: string) => `${name} op de eerste vrije dag zetten`,
		addItem: (name: string) => `${name} op de lijst zetten`,
		dropHere: (name: string) => `Laat ${name} hier los`,
		liveShared: (n: number) => `live gedeeld · ${n}`,
		listEmpty: 'De lijst is leeg. Sleep een product hierheen of typ links.',
		tidy: 'Producten opruimen',
		close: 'Sluiten',
		keySearch: 'zoeken',
		keysTitle: 'Sneltoetsen',
		keys: [
			['/', 'Zoeken (op Week: recepten & producten)'],
			['t', 'Toevoegen'],
			['w', 'Week'],
			['l', 'Lijst'],
			['r', 'Recepten'],
			['k', 'Ingrediënten nakijken'],
			['Esc', 'Sluiten'],
			['?', 'Deze sneltoetsen']
		]
	}
};
