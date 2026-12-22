/**
 * UI strings in French (Belgian usage). Same shape as en.ts (the reference); see there for what
 * each one is.
 */
import type { Messages } from './index.ts';

const hours = (n: number) =>
	n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60}` : ''}` : `${n} min`;

export const fr: Messages = {
	appName: 'MiseEnCart',

	nav: {
		label: 'Menu principal',
		week: 'Semaine',
		list: 'Liste',
		listWithCount: (n: number) => `Liste · ${n}`,
		recipes: 'Recettes',
		add: 'Ajouter',
		mealsToCheck: 'Repas à vérifier'
	},

	common: {
		undo: 'Annuler',
		offline: 'Pas de connexion · vos modifications sont conservées',
		failed: 'Cela n’a pas fonctionné. Réessayez.'
	},

	/** number formatting (Intl) */
	intl: 'fr-BE',

	/** how a unit looks on screen: [one, more]. Must be among its words in words/fr.ts. */
	units: {
		g: ['g', 'g'],
		kg: ['kg', 'kg'],
		ml: ['ml', 'ml'],
		l: ['l', 'l'],
		el: ['c. à s.', 'c. à s.'],
		tl: ['c. à c.', 'c. à c.'],
		bosje: ['botte', 'bottes'],
		handvol: ['poignée', 'poignées'],
		blik: ['boîte', 'boîtes'],
		pot: ['pot', 'pots'],
		pak: ['paquet', 'paquets'],
		zak: ['sachet', 'sachets'],
		bakje: ['barquette', 'barquettes']
	},

	dates: {
		dayShort: ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'],
		dayLong: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
		months: [
			'janv',
			'févr',
			'mars',
			'avr',
			'mai',
			'juin',
			'juil',
			'août',
			'sept',
			'oct',
			'nov',
			'déc'
		]
	},

	time: {
		today: 'aujourd’hui',
		yesterday: 'hier',
		daysAgo: (n: number) => `il y a ${n} jours`,
		weeksAgo: (n: number) => (n === 1 ? 'il y a 1 semaine' : `il y a ${n} semaines`),
		monthsAgo: (n: number) => `il y a ${n} mois`
	},

	sheet: {
		close: 'Fermer'
	},

	wheel: {
		today: 'aujourd’hui',
		hint: 'Faites défiler pour choisir un jour, touchez pour le calendrier.',
		placeholder: 'Faites défiler ou touchez pour choisir'
	},

	list: {
		title: 'Liste de courses',
		listsLabel: 'Listes',
		kind: {
			weekly: 'Hebdomadaire',
			bulk: 'Grosses courses'
		},
		tabWithCount: (name: string, n: number) => (n > 0 ? `${name} · ${n}` : name),
		addPlaceholder: 'Ajouter un produit ou une recette…',
		empty: 'Votre liste est vide. Ajoutez quelque chose avec le +.',
		startShopping: 'Commencer les courses',
		tick: (name: string) => `Cocher ${name}`,
		ticked: (name: string) => `${name} coché`,
		edit: (name: string) => `Modifier ${name}`,
		remove: (name: string) => `Retirer ${name} de la liste`,
		swipeRemove: 'Retirer',
		addedBy: (names: string[]) => `Par ${names.join(', ')}`,
		regulars: 'Produits habituels pas encore sur la liste',
		addRegular: (name: string) => `+ ${name}`,
		addRegularLabel: (name: string) => `Ajouter ${name}`,
		pendingOne: (who: string | null, title: string) =>
			who ? `${who} a ajouté ${title}` : `${title} attend d’être vérifié`,
		pendingMany: (n: number) => `${n} repas attendent d’être vérifiés`,
		pendingItems: (n: number) =>
			n === 1 ? 'encore 1 ingrédient à vérifier' : `encore ${n} ingrédients à vérifier`,
		checkLink: 'Vérifier ›',
		groupOther: 'Autres',
		order: 'Ordre',
		orderBy: {
			category: 'Par catégorie',
			added: 'Derniers ajouts'
		},
		recentlyRemoved: (n: number) => `Retirés récemment (${n})`,
		restore: 'Remettre',
		restoreLabel: (name: string) => `Remettre ${name} sur la liste`,
		notBoughtOn: (day: string, reason: string | null) =>
			reason ? `Pas acheté ${day} : ${reason}` : `Pas acheté ${day}`,
		continueShopping: 'Continuer les courses',
		reminderTitle: (n: number) =>
			n === 1 ? 'Encore 1 ingrédient à vérifier' : `Encore ${n} ingrédients à vérifier`,
		reminderText: 'Vérifiez-les d’abord, ainsi tout sera sur la liste.',
		reminderCheck: 'Vérifier',
		reminderSkip: 'Faire les courses quand même',
		saving: 'Enregistrement…'
	},

	entry: {
		qtyLabel: 'Quantité',
		qtyHint: 'P. ex. 2, 600 g ou 1 paquet + 200 g. Vide = pas de quantité.',
		qtyInvalid: 'Je ne comprends pas. Essayez p. ex. « 2 » ou « 600 g ».',
		save: 'Enregistrer',
		tick: 'Cocher',
		remove: 'Retirer de la liste',
		removed: (name: string) => `${name} retiré de la liste`
	},

	add: {
		title: 'Ajouter',
		done: 'Terminé',
		searchLabel: 'Chercher un produit ou une recette',
		hint: 'Les fautes de frappe passent · « lait, pain, œufs » en ajoute trois · collez une liste entière',
		newRecipe: 'Nouvelle recette',
		pasteRecipe: 'Coller une recette',
		results: 'Résultats',
		tagProduct: 'Produit',
		tagProductEnter: 'Produit · Entrée l’ajoute',
		addButton: '+ Ajouter',
		addLabel: (name: string) => `Ajouter ${name}`,
		onListWillBe: (from: string, to: string) => `Déjà sur la liste ${from} → devient ${to}`,
		onList: 'Déjà sur la liste',
		lastAdded: (when: string) => `ajouté ${when}`,
		usual: (qty: string) => `D’habitude ${qty}`,
		createNew: (query: string) => `+ Créer « ${query} » comme nouveau produit`,
		didYouMean: (name: string) => `Vouliez-vous dire ${name} ?`,
		alreadyExists: 'Ce produit existe déjà.',
		added: (name: string) => `${name} ajouté`,
		addedTo: (name: string, list: string) => `${name} ajouté à ${list}`,
		addedMany: (n: number) => `${n} produits ajoutés`,
		addMany: (n: number) => `Ajouter ${n} produits`,
		isNew: 'nouveau produit',
		library: 'Vos recettes et produits',
		tagRecipe: 'Recette',
		tagRecipeCount: (n: number) => `Recette · ${n}`,
		recipeSub: (n: number) => `${n} ingrédients · à vérifier ensuite`,
		filterAll: 'Tout',
		filterRecipes: 'Recettes',
		filterProducts: 'Produits'
	},

	shop: {
		title: 'Au magasin',
		back: '‹ Liste',
		awake: 'L’écran reste allumé',
		remaining: (left: number, total: number) => `encore ${left} sur ${total}`,
		progress: 'Progression',
		inCart: (n: number) => `${n} dans le caddie`,
		notBought: (n: number) => `${n} pas acheté${n === 1 ? '' : 's'}`,
		groupNew: 'Pas encore de place · cochez-les là où vous les trouvez',
		groupAll: 'Toute la liste · dans l’ordre de votre parcours',
		new: 'Nouveau',
		hint: 'Touchez pour cocher · glissez vers la gauche pour « Pas acheté »',
		notBoughtRow: 'Pas acheté · reste sur la liste',
		why: 'Pourquoi ? Facultatif',
		reasons: { sold_out: 'Épuisé', too_pricey: 'Trop cher', not_needed: 'Pas nécessaire' },
		reasonsLower: { sold_out: 'épuisé', too_pricey: 'trop cher', not_needed: 'pas nécessaire' },
		undo: 'Annuler',
		expiryAsk: 'Se conserve jusqu’au ? Facultatif',
		expiryAskWhy:
			'Se conserve jusqu’au ? Facultatif · demandé parce que vous l’avez rempli la dernière fois',
		expiryDateLabel: (name: string) => `Date pour ${name}`,
		useBy: 'À consommer jusqu’au',
		bestBefore: 'À consommer de préférence avant',
		expiryClose: 'Terminé',
		expiryClear: 'Pas de date',
		longPressHint: 'Appui long pour une date de péremption',
		add: 'Ajouter quelque chose',
		newOnList: 'nouveau',
		addedWhileShopping: (who: string, name: string) => `${who} a mis ${name} sur la liste`,
		markNotBought: (name: string) => `${name} : pas acheté`,
		tickLabel: (name: string) => `Cocher ${name}`,
		untickLabel: (name: string) => `Remettre ${name}`,
		done: 'Courses terminées',
		doneHint: 'Ce qui n’est pas coché ou pas acheté reste sur la liste',
		finished: (n: number) =>
			n === 1 ? 'Terminé ! 1 produit acheté' : `Terminé ! ${n} produits achetés`,
		noTrip: 'Vous n’êtes pas en train de faire les courses.',
		start: 'Commencer les courses',
		empty: 'La liste est vide.',
		usualShop: 'Magasin habituel',
		otherShop: 'Autre magasin ?',
		shopLabel: (name: string) => `Magasin : ${name}. Changer`,
		shopsTitle: 'Dans quel magasin ?',
		shopsHint:
			'Chaque magasin apprend son propre ordre. Ce qu’un magasin ne connaît pas encore reçoit une place venant de votre autre magasin.',
		addShop: '+ Autre magasin',
		newShopTitle: 'Autre magasin',
		newShopName: 'Où êtes-vous ?',
		newShopPlaceholder: 'p. ex. Delhaize',
		currentShopName: 'Et comment s’appelle votre magasin habituel ? Facultatif',
		currentShopPlaceholder: 'p. ex. Colruyt',
		renameShop: (name: string) => `Renommer ${name}`,
		renameShopTitle: 'Renommer le magasin',
		shopName: 'Nom',
		shopSave: 'Enregistrer',
		shopNameTaken: 'Ce nom est déjà utilisé.'
	},

	settings: {
		title: 'Réglages',
		back: '‹ Retour',
		open: (name: string) => `Réglages · ${name}`,
		device: 'Cet appareil',
		youAre: (name: string) => `Vous êtes ${name}`,
		change: 'Changer',
		language: 'Langue',
		theme: 'Affichage',
		themeAuto: 'Automatique',
		themeLight: 'Clair',
		themeDark: 'Sombre',
		accent: 'Couleur',
		accents: {
			green: 'Vert',
			teal: 'Bleu canard',
			blue: 'Bleu',
			plum: 'Prune',
			berry: 'Framboise'
		},
		structuredDefault: 'Afficher la préparation structurée',
		structuredDefaultHint: 'Pour les recettes structurées par ton assistant',
		family: 'Famille',
		familyLanguage: 'Noms en',
		familyLanguageHint: 'Pour les nouveaux produits et les recettes collées',
		cards: 'Cartes de fidélité',
		cardsHint: 'Votre carte pour la caisse',
		products: 'Ranger les produits',
		productsHint: 'Fusionner les doublons, renommer',
		families: 'Gérer les familles',
		familiesHint: 'Inviter des amis, renommer des familles',
		connections: 'Connexions',
		connectionsHint: 'Assistants IA, Home Assistant, tableaux de bord',
		categories: 'Catégories',
		categoriesHint: 'Étiquettes sur la liste : produits laitiers, surgelés…',
		logout: 'Se déconnecter sur cet appareil'
	},

	connections: {
		title: 'Connexions',
		back: '‹ Réglages',
		intro:
			'Une connexion permet à un assistant (une app de chat IA, un assistant vocal, Home Assistant, un tableau de bord) de lire votre liste, votre menu de la semaine et vos recettes et, si vous l’autorisez, de les modifier. Créez-en une par assistant.',
		honestTitle: 'En toute honnêteté',
		honestText:
			'Ce qu’un assistant lit part vers le service derrière cet assistant : votre liste quitte alors ce serveur. Ne connectez donc qu’un assistant en qui vous avez confiance. Un assistant ne met jamais lui-même les ingrédients d’un repas sur la liste ; quelqu’un de la famille les vérifie dans l’app. Vous pouvez révoquer une connexion ici à tout moment, avec effet immédiat.',
		signIn: 'Se connecter depuis l’assistant',
		signInText:
			'Votre assistant gère MCP avec connexion par le navigateur ? Donnez-lui seulement cette adresse. Il ouvre une page de cette app où vous choisissez qui il est et ce qu’il peut faire ; ensuite, il apparaît ci-dessous parmi les connexions actives.',
		mcpUrl: 'Adresse du serveur MCP',
		active: 'Connexions actives',
		empty: 'Pas encore de connexions.',
		lastUsed: (when: string) => `utilisée ${when}`,
		neverUsed: 'pas encore utilisée',
		revoke: 'Révoquer',
		revokeLabel: (label: string) => `Révoquer ${label}`,
		confirmRevoke: (label: string) =>
			`Révoquer ${label} ? L’assistant ne pourra plus rien lire ni modifier.`,
		revoked: (label: string) => `${label} révoquée`,
		new: 'Connexion avec une clé',
		newHint:
			'Pour tout ce qui demande une clé : un client MCP sans connexion, Home Assistant, un tableau de bord ou un script.',
		label: 'Nom',
		labelPlaceholder: 'p. ex. Home Assistant',
		labelRequired: 'Donnez un nom à la connexion.',
		member: 'Agit en tant que',
		memberHint: 'Sur la liste, ce nom apparaît à côté de ce que l’assistant ajoute.',
		scope: 'Peut',
		scopes: {
			read: 'Lire seulement',
			add: 'Lire et ajouter',
			full: 'Tout'
		},
		scopeHints: {
			read: 'Consulter la liste, le menu de la semaine et les recettes',
			add: 'Consulter la liste, ajouter des produits et des repas. Pour les assistants vocaux et une tablette de cuisine.',
			full: 'Aussi cocher, retirer, déplacer des repas et enregistrer des recettes'
		},
		create: 'Créer la connexion',
		created: (label: string) => `Connexion ${label} créée`,
		tokenOnce: 'Copiez cette clé maintenant : elle n’est affichée qu’une seule fois.',
		tokenLabel: 'Clé',
		copy: 'Copier',
		copied: 'Copié',
		useKey: 'Mettez la clé dans un en-tête, jamais dans l’adresse :',
		header: 'En-tête',
		bearer: 'Ou : « Authorization: Bearer … ».',
		endpoints: 'Adresses',
		endpointMcp: 'Serveur MCP, pour les assistants',
		endpointAdd: 'Ajouter sans MCP, pour la voix et les raccourcis',
		endpointSummary: 'Chiffres pour un tableau de bord',
		done: 'Terminé'
	},

	voice: {
		added: (names: string, list: string) => `${names} mis sur ${list}.`,
		nothing: 'Rien n’a été mis sur la liste.',
		failed: (names: string) => `Échec : ${names}.`,
		and: 'et',
		lists: { weekly: 'la liste', bulk: 'les grosses courses' }
	},

	mcpResources: {
		weekly: 'Liste de courses (hebdomadaire)',
		bulk: 'Liste de courses (grosses courses)',
		week: 'Menu de la semaine',
		recipes: 'Recettes',
		recipe: 'Recette'
	},

	mcpPrompts: {
		whatToBuy: {
			title: 'Que dois-je encore acheter ?',
			description:
				'Ce qui est sur la liste, et ce que nous achetons d’habitude mais qui n’y est pas.',
			text: 'Que dois-je encore acheter ? Donne ce qui reste sur la liste hebdomadaire (get_list), en bref et groupé. Mentionne ensuite ce que nous achetons d’habitude mais qui n’y est pas (get_regulars), sous forme de question. Ne mets rien sur la liste sans que je le dise.'
		},
		addToList: {
			title: 'Mettre sur la liste',
			description: 'Mettre des produits sur la liste de courses.',
			itemsArg: 'Quoi ajouter, p. ex. "lait, 2 oignons, café"',
			text: (items: string) =>
				`Mets ceci sur la liste de courses : ${items}. Utilise add_items avec les noms tels que je les dis. Si un nom ressemble à plusieurs produits, demande lequel je veux dire au lieu de choisir toi-même. Dis brièvement ce qui est sur la liste.`
		},
		planWeek: {
			title: 'Planifie ma semaine',
			description: 'Propose des repas pour cette semaine et planifie-les après accord.',
			mealsArg: 'Combien de repas (par défaut : les jours encore vides)',
			notesArg: 'Souhaits, p. ex. "végétarien lundi, rapide mercredi"',
			text: (meals: string | undefined, notes: string | undefined) =>
				[
					`Aide-moi à planifier la semaine${meals ? ` : ${meals} repas` : ''}.`,
					'Regarde d’abord le menu de la semaine (get_week) et ce que nous n’avons plus mangé depuis un moment (suggest_meals), et vérifie si quelque chose périme bientôt (get_expiring).',
					notes ? `Souhaits : ${notes}.` : '',
					'Propose un plan par jour avec nos propres recettes si possible, et ne planifie (add_meal) qu’après mon accord.',
					'Ne mets pas d’ingrédients sur la liste : nous les vérifions nous-mêmes dans l’app (Vérifier).'
				]
					.filter(Boolean)
					.join(' ')
		},
		categorize: {
			title: 'Classer les produits',
			description: 'Classe les produits de la liste (ou tous les produits) par catégorie.',
			scopeArg: '"liste" (ce qui y est maintenant, par défaut) ou "tout"',
			text: (all: boolean) =>
				[
					`Classe ${all ? 'tous nos produits' : 'les produits de notre liste de courses'} par catégorie pour l'app. Regarde-les avec get_categories (scope "${all ? 'all' : 'list'}").`,
					'Donne à chaque produit sans catégorie, ou avec une catégorie devinée d\'après son nom (set_by "name") qui ne convient pas, une catégorie de notre liste. Ne crée une nouvelle catégorie (new_categories) que si aucune ne convient.',
					'Laisse ce que nous avons choisi nous-mêmes (set_by "family"). Si l\'un de ces choix te semble faux, dis-le et demande si tu peux le changer ; n\'utilise override_family que pour ce que je confirme.',
					'Enregistre avec set_categories et dis brièvement ce que tu as fait.'
				].join(' ')
		},
		expiring: {
			title: 'Quelque chose périme ?',
			description: 'Ce qui périme cette semaine et s’il vaut mieux déplacer un repas.',
			text: 'Quelque chose périme cette semaine ? Utilise get_expiring et get_week. Si un repas devrait venir plus tôt pour que rien ne soit jeté, propose-le ; ne le déplace qu’après mon accord.'
		},
		structure: {
			title: 'Structurer une recette',
			description:
				'Transforme la préparation d’une recette (ou de toutes) en parties et étapes pour l’app.',
			recipeArg: 'Quelle recette, ou « toutes »',
			redoArg: '« oui » pour refaire aussi les recettes déjà structurées',
			text: (recipe: string, redo: boolean) =>
				[
					/^(alle|all|toutes)$/i.test(recipe.trim())
						? `Structure nos recettes pour l’app (Préparation → Structurée). Prends dans list_recipes les recettes avec structure « none » ou « stale »${redo ? ', et aussi « current »' : ''}, une par une.`
						: `Structure la recette « ${recipe} » pour l’app (Préparation → Structurée). Trouve-la avec list_recipes.`,
					'Lis chaque recette avec get_recipe. Divise la préparation en quelques parties (p. ex. « Sauce », « Pâte », « Finition »). Une sous-recette devient une partie avec recipe = sa ref et sans étapes ; structure cette sous-recette à part si elle n’a pas de structure à jour.',
					'Pour chaque étape, donne les refs de ce qu’elle utilise, avec une courte préparation (« finement haché ») si le texte le dit. Donne des minutes à chaque étape : celles du texte, ou ta propre estimation s’il n’en donne pas (la chronologie n’apparaît que si la plupart des étapes ont une durée) ; hands_off pour l’attente (mijoter, four, repos, marinade), et after quand une étape attend autre chose que l’étape précédente, pour que des parties avancent en parallèle (préchauffer le four : after = []).',
					'Garde la langue et les mots de la recette ; découpe les longues étapes, mais n’invente ni ingrédients ni étapes. Enregistre avec set_recipe_structure et dis brièvement ce que tu as fait.'
				].join(' ')
		},
		cook: {
			title: 'Cuisine avec moi',
			description: 'Guide-moi pas à pas pendant que je cuisine une recette, adapté à la voix.',
			recipeArg: 'Quelle recette, p. ex. « puttanesca »',
			servingsArg: 'Pour combien de personnes (par défaut : comme dans la recette)',
			text: (recipe: string, servings: string | undefined) =>
				[
					`Cuisine avec moi : ${recipe}${servings ? `, pour ${servings} personnes` : ''}. J'ai les mains prises et je te parle, alors garde chaque réponse courte et orale : pas de listes, de mise en forme ni d'emoji, les nombres comme on les dit.`,
					"Trouve la recette avec list_recipes et lis-la avec get_recipe (include_structure, et servings si je donne un nombre de personnes). Si elle a une note_next_time, dis-la d'abord.",
					"Dis brièvement ce que je dois préparer et demande si je suis prêt. Donne ensuite une étape à la fois, avec les quantités de ce qu'elle utilise, et attends que je dise « suivant », « fini » ou « ok ». « Répète » redit l'étape, « retour » revient d'une étape.",
					"Si la recette a une structure, suis-la : commence par ce qui attend longtemps (mettre l'eau à chauffer, préchauffer le four), et pendant une étape d'attente (handsOff) donne les étapes à faire en attendant. À une étape d'attente, dis combien de temps elle dure et lance un minuteur si tu peux, sinon demande-moi d'en lancer un ; dis quand revenir. Les minutes d'une étape de travail sont une estimation, pas un minuteur. Sans structure, suis les étapes de steps.",
					'Réponds brièvement aux questions en cours de route (remplacer, combien de sel, est-ce cuit) puis reprends où on en était. Ne change rien à la recette, à la liste ni au menu de la semaine.'
				].join(' ')
		}
	},

	oauth: {
		title: 'Autoriser la connexion',
		intro: (client: string, family: string) =>
			`${client} demande l’accès à la liste, au menu de la semaine et aux recettes de ${family}.`,
		defaultClient: 'Un assistant',
		defaultLabel: 'Assistant',
		label: 'Nom de la connexion',
		labelHint:
			'C’est ainsi qu’elle apparaît sous Réglages → Connexions. Vous pouvez toujours la révoquer là.',
		returnTo: (host: string) => `Ensuite vous revenez à ${host}.`,
		allow: 'Autoriser',
		deny: 'Refuser',
		invalidTitle: 'Cette connexion ne fonctionne pas',
		invalid:
			'La demande de l’assistant est incorrecte ou a expiré. Recommencez la connexion dans l’assistant.'
	},

	products: {
		title: 'Ranger les produits',
		back: '‹ Réglages',
		intro: 'Fusionnez les produits en double, renommez-les ou donnez-leur d’autres noms.',
		search: 'Chercher un produit',
		duplicates: 'Doublons possibles',
		duplicatesHint: 'La fusion garde le nom le plus utilisé ; l’autre reste trouvable.',
		merge: 'Fusionner',
		notDuplicate: 'Pas un doublon',
		mergeLabel: (a: string, b: string) => `Fusionner ${a} et ${b}`,
		meta: {
			uses: (n: number) => `ajouté ${n}×`,
			aliases: (n: number) => (n === 1 ? '1 autre nom' : `${n} autres noms`),
			onList: 'sur la liste',
			recipes: (n: number) => (n === 1 ? 'dans 1 recette' : `dans ${n} recettes`)
		},
		open: (name: string) => `${name} : modifier`,
		name: 'Nom',
		save: 'Enregistrer',
		aliases: 'Autres noms',
		aliasesHint: 'Vous trouvez aussi ce produit ainsi, p. ex. « onions » ou une faute de frappe.',
		addAlias: 'Ajouter un autre nom',
		add: 'Ajouter',
		removeAlias: (alias: string) => `Retirer ${alias}`,
		sameAs: 'Est le même que…',
		sameAsHint: 'Tout ce produit (liste, recettes, historique) passe à l’autre.',
		confirmMerge: (from: string, into: string) =>
			`Fusionner ${from} avec ${into} ? ${from} disparaît, mais reste trouvable comme autre nom de ${into}.`,
		merged: (from: string, into: string) => `${from} fusionné avec ${into}`,
		order: 'Place dans le magasin',
		place: (list: string, n: number, total: number) => `${list} : place ${n} sur ${total}`,
		noPlace: (list: string) => `${list} : pas encore de place`,
		earlier: 'Plus tôt dans le magasin',
		later: 'Plus tard dans le magasin',
		remove: 'Supprimer le produit',
		removeBlocked: 'Impossible tant qu’il est sur la liste ou dans une recette.',
		confirmRemove: (name: string) =>
			`Supprimer ${name} ? Vous pourrez simplement l’ajouter à nouveau plus tard.`,
		removed: (name: string) => `${name} supprimé`,
		taken: 'Un autre produit porte déjà ce nom.',
		renamed: 'Nom modifié'
	},

	categories: {
		title: 'Catégories',
		back: '‹ Réglages',
		intro:
			"Une petite étiquette sur la liste, pour voir d'un coup d'œil s'il manque quelque chose. Un nouveau produit en reçoit une d'après son nom ; si elle ne vous convient pas, choisissez-en une autre.",
		assistant:
			"Un assistant connecté peut classer tous les produits d'un coup. Ce que votre famille a choisi elle-même, il ne le change qu'avec votre accord.",
		label: 'Catégorie',
		none: 'Aucune',
		new: '+ Nouvelle',
		newName: 'Nom de la catégorie',
		add: 'Ajouter',
		create: 'Nouvelle catégorie',
		name: 'Nom',
		color: 'Couleur',
		colorLabel: (n: number) => `Couleur ${n}`,
		save: 'Enregistrer',
		edit: (name: string) => `Modifier ${name}`,
		products: (n: number) => (n === 1 ? '1 produit' : `${n} produits`),
		remove: 'Supprimer la catégorie',
		confirmRemove: (name: string) =>
			`Supprimer ${name} ? Ses produits reçoivent à nouveau une catégorie d'après leur nom, ou aucune.`,
		removed: (name: string) => `${name} supprimée`,
		created: (name: string) => `${name} ajoutée`,
		taken: 'Cette catégorie existe déjà.',
		missing: (names: string[]) =>
			`Encore rien en ${names.length > 1 ? `${names.slice(0, -1).join(', ')} ou ${names.at(-1)}` : names[0]}`
	},

	admin: {
		title: 'Familles',
		loginTitle: 'Administration',
		loginIntro: 'Seulement pour qui gère le serveur.',
		password: 'Mot de passe administrateur',
		newPassword: 'Mot de passe administrateur (au moins 12 caractères)',
		repeatPassword: 'Répétez le mot de passe',
		passwordTooShort: 'Choisissez au moins 12 caractères.',
		passwordMismatch: 'Les deux mots de passe ne sont pas identiques.',
		wrongPassword: 'Ce mot de passe est incorrect.',
		login: 'Se connecter',
		setupTitle: 'Configurer l’administration',
		setupIntro:
			'Choisissez un mot de passe administrateur. Il sert à inviter et gérer des familles ; il est distinct de tout code familial.',
		logout: 'Se déconnecter',
		intro: 'Familles sur ce serveur. Chaque famille a sa propre liste, ses recettes et son code.',
		members: (n: number) => (n === 1 ? '1 personne' : `${n} personnes`),
		since: (date: string) => `depuis le ${date}`,
		disabled: 'désactivée',
		disable: 'Désactiver',
		enable: 'Réactiver',
		confirmDisable: (name: string) =>
			`Désactiver ${name} ? Ils ne pourront plus se connecter. Leurs données sont conservées.`,
		invite: 'Créer une invitation',
		inviteHint: 'Envoyez ce lien à un ami. Il fonctionne une fois, pendant 14 jours.',
		copy: 'Copier',
		copied: 'Lien copié',
		openInvites: 'Invitations en attente',
		expires: (date: string) => `valable jusqu’au ${date}`,
		revoke: 'Révoquer',
		link: 'Gérer les familles',
		resetCode: 'Nouveau code familial',
		confirmResetCode: (name: string) =>
			`Nouveau code familial pour ${name} ? Leurs appareils sont déconnectés et ont besoin du nouveau code.`,
		newCode: (name: string) => `Nouveau code familial pour ${name}`,
		newCodeHint: 'Transmettez ce code ; il n’est affiché qu’une seule fois.',
		rename: 'Renommer',
		renameLabel: (name: string) => `Nouveau nom pour ${name}`,
		save: 'Enregistrer',
		renameHint: 'La famille se connecte avec ce nom sur de nouveaux appareils.',
		sharedTitle: 'Recettes partagées',
		sharedBy: (family: string, author: string | null) =>
			author ? `${family} · par ${author}` : family,
		removeShared: 'Supprimer',
		removeSharedLabel: (name: string) => `Supprimer ${name}`,
		confirmRemoveShared: (name: string) =>
			`Retirer ${name} du serveur ? Les familles qui l’ont ajoutée gardent leur propre copie. La famille pourra la partager à nouveau plus tard.`
	},

	import: {
		back: '‹ Recettes',
		title: 'Coller une recette',
		intro:
			'Collez une recette d’un site web ou d’un message, dans n’importe quelle langue. Vous vérifiez tout avant l’enregistrement.',
		textLabel: 'Texte de la recette',
		convert: 'Convertir',
		converting: 'En cours…',
		nothing: 'Aucun ingrédient trouvé. Le texte contient-il une liste avec des quantités ?',
		reviewTitle: 'Nouvelle recette',
		reviewSub: 'Recette collée · associée à vos produits',
		reviewSubLlm: 'Recette collée · associée à vos produits (en partie traduite par IA)',
		name: 'Nom',
		ingredients: 'Ingrédients',
		tapToChange: 'touchez pour modifier',
		status: { known: 'Connu', new: 'Nouveau', choose: 'Choisir' },
		whichOne: 'Lequel voulez-vous dire ?',
		newSuffix: (name: string) => `${name} (nouveau)`,
		approx: (qty: string) => `± ${qty}`,
		product: 'Produit',
		amount: 'Quantité',
		remove: 'Omettre',
		edit: (source: string) => `${source} : modifier`,
		remembered: (names: string) =>
			`${names} … sont retenus. La prochaine fois, ça se fera tout seul.`,
		save: (n: number) => `Enregistrer la recette · ${n} ${n === 1 ? 'ingrédient' : 'ingrédients'}`,
		saveHint: 'Le texte original est conservé pour cuisiner',
		chooseFirst: 'Choisissez d’abord, sur les lignes orange, quel produit vous voulez dire.',
		saved: (name: string) => `${name} enregistrée`
	},

	cards: {
		title: 'Cartes de fidélité',
		back: '‹ Liste',
		finished: 'Courses terminées',
		finishedText: (n: number) =>
			n === 1
				? '1 produit acheté. Montrez votre carte à la caisse.'
				: `${n} produits achetés. Montrez votre carte à la caisse.`,
		empty:
			'Pas encore de cartes. Ajoutez votre carte de fidélité ou un bon de réduction, et elle sera prête ici à la caisse.',
		add: '+ Ajouter une carte',
		edit: 'Modifier',
		done: 'Terminé',
		name: 'Nom',
		namePlaceholder: 'p. ex. Colruyt Xtra',
		code: 'Code ou numéro',
		format: 'Type de code',
		formats: { code128: 'Code-barres', ean13: 'EAN-13 (13 chiffres)', qr: 'Code QR' },
		save: 'Enregistrer',
		remove: (name: string) => `Supprimer ${name}`,
		confirmRemove: (name: string) => `Supprimer ${name} ?`,
		invalid: 'Ce code ne correspond pas à ce type. Un EAN-13 a 13 chiffres.',
		toList: 'Vers la liste',
		open: 'Cartes',
		shop: 'Magasin (facultatif)',
		noShop: 'Aucun',
		show: (name: string) => `Afficher ${name}`,
		wasIn: (shop: string) => `Étiez-vous chez ${shop} ?`,
		wasInText: 'L’ordre dans lequel vous avez coché correspond mieux à ce magasin.',
		wasInYes: 'Oui',
		wasInNo: 'Non',
		movedTo: (shop: string) => `Courses déplacées vers ${shop}`
	},

	check: {
		title: 'Vérifier les ingrédients',
		back: '‹ Retour',
		summary: (meals: number, products: number, onList: number) =>
			[
				meals === 1 ? '1 repas' : `${meals} repas`,
				`regroupés en ${products} ${products === 1 ? 'produit' : 'produits'}`,
				onList ? `${onList} déjà sur la liste` : ''
			]
				.filter(Boolean)
				.join(' · '),
		toBuy: 'À acheter',
		toBuyHint: 'touchez pour décocher',
		all: 'Tout',
		none: 'Rien',
		allLabel: (group: string) => `${group} : tout cocher`,
		noneLabel: (group: string) => `${group} : tout décocher`,
		maybeHome: 'Sans doute à la maison',
		maybeHomeHint: 'Vous les sautez d’habitude. Cochez seulement ce qui est épuisé.',
		reasonSkipped: (have: number, n: number) => `Sauté ${have} des ${n} dernières fois`,
		reasonStaple: 'D’habitude à la maison',
		reasonOptional: 'Facultatif dans la recette',
		bought: (when: string) => `acheté ${when}`,
		markedOut: 'Épuisé — vous venez de le cocher',
		onList: 'Déjà sur la liste',
		onListHint: 'Décochez pour partager avec ce qui y est déjà.',
		onListAdd: (now: string, to: string) => `Sur la liste ${now} → devient ${to}`,
		onListShared: (now: string) => `Partagé : ${now || 'ce qui est sur la liste'} reste`,
		submit: (n: number) =>
			n === 0
				? 'Ne rien mettre sur la liste'
				: n === 1
					? 'Mettre 1 produit sur la liste'
					: `Mettre ${n} produits sur la liste`,
		done: (n: number) =>
			n === 1 ? '1 produit mis sur la liste' : `${n} produits mis sur la liste`,
		nothing: 'Il n’y a rien à vérifier.',
		toList: 'Vers la liste'
	},

	recipe: {
		back: '‹ Recettes',
		newTitle: 'Nouvelle recette',
		forMeal: (title: string, day: string) =>
			`Pour ${title}${day ? ` ${day}` : ''} : une fois enregistrée, cette recette est au menu de la semaine.`,
		save: 'Enregistrer',
		name: 'Nom',
		servings: 'Portions',
		fewer: 'Moins de portions',
		more: 'Plus de portions',
		ingredients: 'Ingrédients',
		optionalHint: 'facultatif = non coché par défaut',
		optional: 'facultatif',
		optionalLabel: (name: string) => `${name} est facultatif`,
		amountLabel: (name: string) => `Quantité de ${name}`,
		removeIngredient: (name: string) => `Retirer ${name}`,
		addIngredient: '+ Ajouter un ingrédient',
		addIngredientHint: 'tapez « 2 oignons »',
		addIngredientLabel: 'Ajouter un ingrédient',
		isNew: 'nouveau produit',
		noIngredients: 'Pas encore d’ingrédients.',
		instructions: 'Préparation et texte original',
		instructionsLabel: 'Préparation',
		originalText: 'Texte original',
		delete: 'Supprimer la recette',
		confirmDelete: 'Supprimer cette recette ? Les repas passés sont conservés.',
		addPhoto: 'Ajouter une photo du résultat',
		changePhoto: 'Changer la photo',
		removePhoto: 'Supprimer la photo',
		confirmRemovePhoto: 'Supprimer cette photo ?',
		photoAlt: (name: string) => `${name}, le résultat`,
		photoFailed: 'Impossible d’ajouter la photo',
		nameRequired: 'Donnez un nom à la recette.',
		saved: (name: string) => `${name} enregistrée`,
		deleted: (name: string) => `${name} supprimée`,
		addToList: 'Mettre sur la liste',
		minutes: 'Temps',
		minutesLabel: 'Temps de préparation en minutes (facultatif)',
		minutesUnit: 'min',
		isRecipe: 'recette',
		factorLabel: (name: string) => `Combien de fois ${name}`,
		factorHint: '×1 = la recette entière',
		loop: 'Une recette ne peut pas se contenir elle-même.',
		usedIn: 'Utilisée dans',
		share: 'Partager avec tout le monde',
		shareHint:
			'D’autres familles sur ce serveur peuvent l’ajouter, et elle figure sur la page publique des recettes (même sans connexion). Le nom de votre famille n’est pas affiché.',
		shareAuthor: 'Nom sur la recette (facultatif)',
		shareView: 'Voir sur la page des recettes ›',
		shareSubs: 'Les sous-recettes sont partagées aussi.',
		confirmShare: (hint: string) => `Partager cette recette avec tout le monde ? ${hint}`,
		shareDone: 'Partagée avec tout le monde',
		stopSharing: 'Ne plus partager',
		confirmStopSharing:
			'Ne plus partager cette recette ? Les familles qui l’ont ajoutée gardent leur propre copie.',
		stopSharingDone: 'Plus partagée',
		linkedBy: (author: string | null) =>
			author ? `Partagée par ${author}` : 'Partagée par une autre famille',
		linkedHint: 'Suit l’original : les modifications de l’auteur suivent automatiquement.',
		iconPick: 'Choisir une icône',
		iconAuto: 'Automatique',
		iconAutoHint: 'En choisit une selon le nom.',
		iconNames: {
			utensils: 'Couverts',
			soup: 'Soupe ou curry',
			salad: 'Salade',
			'cooking-pot': 'Ragoût',
			pizza: 'Pizza',
			sandwich: 'Sandwich, wrap ou taco',
			hamburger: 'Burger',
			'bowl-chopsticks': 'Riz, nouilles ou wok',
			flame: 'Barbecue',
			croissant: 'Petit-déjeuner',
			pasta: 'Pâtes',
			wheat: 'Céréales ou pain',
			potato: 'Pommes de terre',
			fries: 'Frites',
			'leafy-green': 'Légumes',
			broccoli: 'Brocoli ou chou-fleur',
			carrot: 'Carotte ou potiron',
			tomato: 'Tomate',
			pepper: 'Poivron ou piment',
			mushroom: 'Champignons',
			onion: 'Oignon',
			avocado: 'Avocat',
			bean: 'Haricots ou lentilles',
			sprout: 'Choux de Bruxelles ou veggie',
			beef: 'Viande',
			ham: 'Jambon ou saucisse',
			bacon: 'Lard',
			drumstick: 'Poulet',
			fish: 'Poisson',
			shrimp: 'Scampis ou moules',
			egg: 'Œuf ou crêpe',
			'egg-fried': 'Œuf au plat',
			sauce: 'Sauce',
			milk: 'Lait ou bouillie',
			cheese: 'Fromage',
			apple: 'Pomme',
			citrus: 'Citron ou orange',
			cherry: 'Cerises',
			'cake-slice': 'Tarte',
			cake: 'Anniversaire',
			cupcake: 'Cupcake ou muffin',
			cookie: 'Biscuits',
			donut: 'Beignet',
			dessert: 'Dessert ou mousse',
			'ice-cream-bowl': 'Glace',
			'ice-cream-cone': 'Cornet de glace',
			nut: 'Noix'
		},
		iconGroups: {
			dishes: 'Plats',
			starch: 'Pâtes, céréales et pommes de terre',
			vegetables: 'Légumes',
			protein: 'Viande, poisson et œuf',
			sauces: 'Sauces et produits laitiers',
			sweet: 'Fruits et sucré'
		},
		linkedGone: 'Cette recette n’est plus partagée.',
		copy: 'Faire ma propre copie',
		copyHint: 'Ensuite vous pouvez la modifier ; elle ne suit plus l’original.',
		copied: 'C’est maintenant votre recette',
		removeLinked: 'Retirer de mes recettes',
		cancel: '‹ Retour'
	},

	cook: {
		back: '‹ Retour',
		edit: 'Modifier',
		/** M14: the method as written or as structured by an assistant */
		variant: 'Afficher la préparation',
		written: 'Telle qu’écrite',
		structured: 'Structurée',
		structureStale: 'Cette structure correspond à une ancienne version de la recette.',
		handsOff: 'Attente',
		otherIngredients: 'Autres',
		timeline: 'Chronologie',
		estimate: (time: string) => `± ${time}`,
		timelineLabel: (time: string) => `Chronologie pour une personne, environ ${time}`,
		timelineWork: 'travail',
		timelineWait: 'attente',
		meanwhile: 'Pendant ce temps',
		meanwhileGo: (section: string) => `Aller à ${section}`,
		start: 'Cuisiner',
		stop: 'Fini de cuisiner',
		awake: 'L’écran reste allumé',
		servings: 'Portions',
		amount: 'Quantité',
		fewer: 'Moins',
		more: 'Plus',
		servingsCount: (n: number) => (n === 1 ? '1 portion' : `${n} portions`),
		resetServings: (n: number) => `Revenir à ${n}`,
		resetFactor: 'Revenir à ×1',
		ingredients: 'Ingrédients',
		gatherHint: 'Touchez ce que vous avez préparé',
		gathered: (name: string) => `${name} préparé`,
		showSub: (name: string) => `Ingrédients de ${name}`,
		openSub: (name: string) => `Ouvrir ${name}`,
		steps: 'Préparation',
		noSteps: 'Pas encore de préparation. Vous pouvez l’ajouter via Modifier.',
		stepDone: (n: number) => `Étape ${n} terminée`,
		startTimer: (text: string) => `Lancer un minuteur de ${text}`,
		timerLabel: (name: string, step: number) => `${name} · étape ${step}`,
		timerDone: 'Terminé !',
		toMenu: 'Mettre au menu',
		planTitle: 'Mettre au menu',
		planHint: 'Vous vérifiez ensuite les ingrédients, comme pour chaque repas.',
		planSkip: 'Pas de jour, juste vérifier les ingrédients',
		planFree: 'Libre',
		planTaken: 'Repas déjà prévu',
		timers: 'Minuteurs',
		timerRang: (label: string) => `Minuteur terminé : ${label}`,
		stopTimer: (label: string) => `Arrêter le minuteur ${label}`,
		restart: 'Recommencer',
		shared: 'Partagée avec tout le monde',
		minutes: hours
	},

	shared: {
		title: 'Recettes partagées',
		intro: 'Des recettes que des familles sur ce serveur partagent avec tout le monde.',
		back: '‹ Recettes',
		search: 'Chercher par nom',
		author: 'Par',
		anyAuthor: 'Tout le monde',
		ingredient: 'Avec l’ingrédient',
		ingredientPlaceholder: 'p. ex. poulet',
		time: 'Temps',
		anyTime: 'Peu importe',
		maxMinutes: (n: number) => `${n} min au plus`,
		filter: 'Filtrer',
		clear: 'Effacer les filtres',
		count: (n: number) => (n === 1 ? '1 recette' : `${n} recettes`),
		none: 'Aucune recette partagée trouvée.',
		empty:
			'Personne ne partage encore de recette. Activez « Partager avec tout le monde » sur une de vos recettes.',
		by: (author: string) => `par ${author}`,
		minutes: hours,
		servings: (n: number) => `${n} portions`,
		contains: 'Avec',
		ingredients: 'Ingrédients',
		instructions: 'Préparation',
		optional: 'facultatif',
		add: 'Ajouter à mes recettes',
		addAndList: 'Mettre sur la liste',
		added: (name: string) => `${name} est dans vos recettes`,
		open: 'Ouvrir dans mes recettes',
		login: 'Connectez-vous pour ajouter cette recette à votre liste.',
		loginLink: 'Se connecter',
		shareLink: 'Partager le lien',
		linkCopied: 'Lien copié',
		browse: 'Recettes partagées ›',
		notFound: 'Recette introuvable'
	},

	welcome: {
		title: 'Les courses, organisées ensemble.',
		intro:
			'Une liste partagée, un menu de la semaine et toutes vos recettes, en direct sur chaque téléphone de la famille.',
		createFamily: 'Créer votre famille',
		noAi: 'Sans IA',
		planTitle: 'Planifiez la semaine, n’achetez que ce qui manque.',
		steps: [
			[
				'Planifier.',
				'Placez des recettes sur un jour ; toute la famille peut le faire. L’app propose ce que vous n’avez plus fait depuis longtemps.'
			],
			[
				'Vérifier.',
				'Tous les ingrédients regroupés. Ce que vous avez d’habitude encore à la maison est déjà décoché, avec la raison.'
			],
			['Ajuster.', 'Le poulet arrive à expiration ? L’app propose de déplacer ce repas.']
		],
		weekAlt: 'Le menu de la semaine',
		checkAlt: 'Vérifier les ingrédients',
		learnTitle: 'Elle apprend comment vous faites vos courses.',
		learnIntro: 'Rien à configurer : vous tapez simplement des noms.',
		staplesTitle: 'Produits habituels',
		staplesText:
			'Ce que vous achetez souvent est prêt sous forme de bouton. Un tap et c’est sur la liste.',
		staplesAlt: 'Produits habituels en boutons sur la liste',
		shopTitle: 'Au magasin',
		shopText:
			'Dans l’ordre de votre parcours. L’écran reste allumé, ça marche sans réseau et ça affiche votre carte de fidélité.',
		shopAlt: 'Faire les courses : cocher dans l’ordre de votre parcours',
		recipesTitle: 'Des recettes en un tap',
		recipesText: 'Sur la liste, au menu, ou directement en cuisine avec étapes et minuteurs.',
		recipesAlt: 'Cuisiner avec étapes et minuteur',
		aiBadge: 'En option · avec l’IA',
		aiTitle: 'Ou demandez, tout simplement.',
		aiIntro:
			'Une connexion intégrée (MCP) permet à Claude ou à un autre assistant de vous aider, bien au-delà de « mets du lait sur la liste » :',
		aiPoints: [
			'Planifier la semaine selon ce qui va expirer',
			'Déplacer des repas',
			'Rédiger, importer et structurer des recettes',
			'Vous guider pas à pas dans une recette'
		],
		aiTrust:
			'C’est vous qui savez ce qu’il y a dans l’armoire : un assistant ne met jamais lui-même les ingrédients d’un repas sur la liste.',
		chatLabel: 'Exemple de conversation avec un assistant',
		chat: [
			'Planifie la semaine prochaine. Utilise les hauts de cuisse qui expirent vendredi, et mercredi il faut faire vite.',
			'Lundi curry de poulet, comme ça les hauts de cuisse sont utilisés. Mercredi pâtes puttanesca. Jeudi lasagnes : vous n’en avez plus fait depuis six semaines. Je mets ça au menu ?',
			'Parfait. Inverse lundi et mercredi.',
			'C’est au menu et tout le monde le voit tout de suite. Les ingrédients, vous les vérifiez vous-même dans l’app.'
		],
		installTitle: 'Mettez l’app sur votre écran d’accueil',
		installIntro:
			'Elle s’ouvre alors comme une vraie app, sans barre d’adresse. Rien à télécharger dans un store.',
		ios: 'iPhone et iPad (Safari)',
		iosSteps: [
			'Ouvrez cette page dans Safari.',
			'Touchez le bouton de partage : le carré avec une flèche vers le haut. Vous ne le voyez pas ? Touchez d’abord ···.',
			'Choisissez « Sur l’écran d’accueil ». Pas dans la liste ? Faites défiler ou touchez « Plus ».',
			'Touchez « Ajouter ».'
		],
		android: 'Android (Chrome)',
		androidSteps: [
			'Ouvrez cette page dans Chrome.',
			'Touchez ⋮ en haut à droite.',
			'Choisissez « Ajouter à l’écran d’accueil » ou « Installer l’application ».',
			'Touchez « Installer ».'
		],
		inviteHint:
			'Envie de participer ? Demandez une invitation à la personne qui vous a envoyé cette page.',
		haveFamily: 'Déjà une famille ? Se connecter',
		whatIsThis: 'C’est quoi, MiseEnCart ?'
	},

	auth: {
		loginTitle: 'Bon retour',
		loginIntro:
			'Entrez le nom de votre famille et le code familial. Cet appareil reste ensuite connecté pendant un an.',
		familyLabel: 'Nom de votre famille',
		wrongFamilyOrPin: 'Nom de famille ou code incorrect.',
		pinLabel: 'Code familial',
		login: 'Se connecter',
		wrongPin: 'Ce code est incorrect.',
		locked: (minutes: number) =>
			`Trop de tentatives erronées. Réessayez dans ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`,

		setupTitle: 'Bienvenue sur MiseEnCart',
		setupIntro:
			'Choisissez un code familial. Chaque membre de la famille l’utilise une fois par appareil pour se connecter.',
		setupCodeLabel: 'Code d’installation',
		setupCodeHint: 'Il se trouve dans le journal du serveur (docker compose logs).',
		wrongSetupCode: 'Ce code d’installation est incorrect.',
		newPinLabel: 'Code familial (au moins 8 caractères)',
		repeatPinLabel: 'Répétez le code familial',
		pinTooShort: 'Choisissez au moins 8 caractères.',
		pinTooLong: 'C’est trop long.',
		pinMismatch: 'Les deux codes ne sont pas identiques.',
		yourName: 'Votre nom',
		familyRequired: 'Donnez un nom à votre famille.',
		familyTaken:
			'Ce nom de famille est déjà utilisé. Choisissez-en un autre, p. ex. avec votre nom de famille.',
		familyHint: 'Vous vous connecterez avec, en plus du code. P. ex. « Famille Peeters ».',
		inviteTitle: 'Bienvenue !',
		inviteIntro:
			'Vous êtes invité sur MiseEnCart. Choisissez un nom pour votre famille et un code familial ; vos colocataires s’en serviront pour se connecter.',
		inviteInvalid: 'Cette invitation a expiré ou a déjà été utilisée. Demandez un nouveau lien.',
		honestTitle: 'En toute honnêteté',
		openSource: 'Le code est ouvert : jetez un œil sur GitHub',
		honestText:
			'Ceci tourne sur le serveur de la personne qui vous a invité. Elle pourrait en principe consulter votre liste, vos recettes et vos cartes de fidélité. Nous supposons qu’elle a mieux à faire que de compter combien de pâte à tartiner vous achetez. Les autres familles ne voient rien de chez vous, sauf les recettes que vous partagez vous-même.',
		family: (name: string) => `Famille : ${name}`,
		nameRequired: 'Entrez votre nom.',
		start: 'Commencer',

		whoTitle: 'Qui êtes-vous ?',
		whoIntro: 'Ainsi la liste montre qui a ajouté quoi. Vous choisissez une fois par appareil.',
		someoneElse: 'Quelqu’un d’autre',
		newName: 'Nom',
		addMe: 'C’est moi',
		logout: 'Se déconnecter sur cet appareil'
	},

	week: {
		title: 'Cette semaine',
		heading: (week: number, range: string) => `Semaine ${week} · ${range}`,
		days: 'Jours de la semaine',
		today: 'Aujourd’hui',
		addMeal: '+ Ajouter un repas',
		addMealTo: (day: string) => `Ajouter un repas ${day}`,
		nextWeek: 'Semaine prochaine',
		/** a later week on the menu */
		laterWeek: (week: number) => `Semaine ${week}`,
		carryOver: 'Encore à faire',
		carryOverHint: 'Pas coché la semaine passée. Glissez vers un jour ou cochez.',
		made: 'Fait',
		skipped: 'Pas fait',
		markMade: (title: string) => `${title} : fait`,
		markSkipped: (title: string) => `${title} : pas fait`,
		toCheck: 'à vérifier',
		ingredients: (n: number) => `${n} ingr.`,
		drag: (title: string) => `Déplacer ${title}`,
		open: (title: string) => `${title} : détails`,
		hint: 'Glissez pour réorganiser. Cochez un jour quand le repas est fait ; ce qui n’est pas coché passe à la semaine suivante.',
		suggestions: 'Pas fait depuis un moment',
		weeksAgo: (n: number) => `${n} sem`,
		suggestLabel: (name: string, why: string) => `${name}, ${why} : ajouter`,
		/** the reason on a suggestion chip */
		suggestSeason: 'à cette période',
		suggestRhythm: (weeks: string, every: number) =>
			`${weeks} · d’habitude ${every === 1 ? 'chaque semaine' : `toutes les ${every} sem`}`,
		/** leftover hint: "Celery and leek left over after Tomato soup?" */
		leftoverTitle: (items: string[], meal: string) =>
			`Reste de ${items.map((i) => i.toLowerCase()).join(' et ')} après ${meal} ?`,
		leftoverText: (recipe: string) => `${recipe} en utilise aussi.`,
		leftoverButton: 'Planifier',
		leftoverDismiss: 'Pas maintenant',
		checkOne: (title: string, n: number) => `${title} : ${n} à vérifier`,
		checkMany: (n: number) => `Vérifier ${n} ingrédients`,
		planned: (title: string, day: string) => `${title} prévu ${day}`,
		plannedFree: (title: string, day: string) => `${title} prévu ${day} (sans recette)`,
		checkNow: 'Vérifier',
		moved: (title: string, day: string) => `${title} déplacé à ${day}`,
		expiryUseBy: (item: string, day: string) => `${item} jusqu’à ${day}`,
		expiryBestBefore: (item: string, day: string) => `${item} · de préférence avant ${day}`,
		expiryLate: (item: string, day: string, n: number) =>
			`${item} · à consommer jusqu’à ${day} — ${n === 1 ? '1 jour' : `${n} jours`} trop tard`,
		moveTitle: (title: string, day: string) => `${title} à ${day} ?`,
		moveText: (item: string, day: string) =>
			`Alors ${item.toLowerCase()} est encore bon. ${day} est libre.`,
		moveButton: 'Déplacer',
		perishables: 'Péremption',
		perishablesHint: 'Ce qui doit être consommé bientôt, même hors recette.',
		addPerishable: '+ Produit avec une date',
		/** the family's free note on the week menu, under "Use by" */
		familyNote: {
			title: 'Notes',
			hint: 'Pour tout le monde : ce qui reste à prévoir, qui choisit un repas.',
			label: 'Note pour la famille',
			placeholder: 'P. ex. Qui choisit le repas de vendredi ?\n- [ ] organiser la fête',
			by: (name: string | null, when: string) => (name ? `${name}, ${when}` : when),
			toolbar: 'Mise en forme',
			bold: 'Gras',
			italic: 'Italique',
			list: 'Liste',
			todo: 'À faire',
			heading: 'Titre'
		},
		useByShort: (day: string) => `à consommer jusqu’à ${day}`,
		bestBeforeShort: (day: string) => `de préférence avant ${day}`,
		expired: 'date dépassée',
		editPerishable: (name: string) => `${name} : modifier la date`,
		perishableSheet: {
			title: 'Se conserve jusqu’au',
			product: 'Produit',
			search: 'Cherchez ou tapez un produit',
			date: (name: string) => `Date pour ${name}`,
			save: 'Enregistrer',
			usedUp: 'Épuisé · retirer la date'
		},
		mealSheet: {
			ingredients: 'Ingrédients',
			ingredientsHint: 'Oublié quelque chose à la vérification ? Ajoutez-le ici à la liste.',
			toList: '+ Liste',
			onList: 'Sur la liste',
			addToList: (name: string) => `Mettre ${name} sur la liste`,
			dates: 'Dates de péremption',
			datesHint: 'Facultatif. Montre quel repas doit passer en premier.',
			dateLabel: (name: string) => `Se conserve jusqu’au, ${name}`,
			kindLabel: (name: string) => `Type de date, ${name}`,
			noDate: 'Pas de date',
			setDate: 'Date…',
			moveTo: 'Déplacer vers',
			status: 'Statut',
			planned: 'Prévu',
			recipe: 'Ouvrir la recette',
			cook: 'Cuisiner',
			noRecipe:
				'Pas encore de recette. Avec une recette, vous vérifiez les ingrédients et ils vont sur la liste.',
			chooseRecipe: 'Choisir une recette',
			makeRecipe: 'En faire une recette',
			linked: (title: string) => `Recette ${title} liée`,
			addDate: '+ Produit avec une date',
			remove: 'Retirer du menu',
			removed: (title: string) => `${title} retiré du menu`,
			addedBy: (name: string) => `Ajouté par ${name}`
		},
		/** a note on a day, apart from its meals */
		dayNote: {
			title: 'Note',
			add: 'Note pour ce jour',
			placeholder: 'P. ex. visite de mamie, fête de Noël',
			save: 'Enregistrer',
			clear: 'Supprimer la note',
			open: (day: string, note: string) => `Note ${day} : ${note}`
		},
		addSheet: {
			title: 'Ajouter un repas',
			search: 'Cherchez une recette ou tapez un repas',
			freeText: (title: string) => `+ « ${title} » comme repas sans recette`,
			linkTitle: 'Choisir une recette',
			linkSub: (title: string) => `pour ${title}`,
			recipes: 'Recettes'
		}
	},

	recipes: {
		title: 'Recettes',
		search: 'Chercher une recette',
		empty: 'Pas encore de recettes. Créez-en une avec « Nouvelle recette ».',
		noMatch: 'Aucune recette trouvée.',
		new: 'Nouvelle recette',
		count: (n: number) => (n === 1 ? '1 ingrédient' : `${n} ingrédients`),
		linked: 'partagée',
		filters: 'Filtres',
		filtersOn: (n: number) => (n ? `Filtres · ${n}` : 'Filtres'),
		sort: 'Trier',
		sortBy: {
			usual: 'Souvent choisies',
			name: 'Nom (A–Z)',
			time: 'Les plus rapides',
			lastMade: 'Faites récemment',
			stars: 'Les mieux notées'
		},
		neverMade: 'pas encore faite',
		stars: 'Étoiles',
		anyStars: 'Peu importe',
		minStars: (n: number) =>
			n === 5 ? '5 étoiles' : `Au moins ${n} ${n === 1 ? 'étoile' : 'étoiles'}`,
		/** tiles and the recipe page, for screen readers */
		starsLabel: (n: number) => (n === 1 ? '1 étoile' : `${n} étoiles`),
		setStars: (n: number) => (n === 1 ? 'Donner 1 étoile' : `Donner ${n} étoiles`),
		clearStars: 'Effacer les étoiles',
		/** the recipe page: what the week menu remembers */
		madeTimes: (n: number) => `faite ${n}×`,
		lastMade: (when: string) => `dernière fois ${when}`,
		usualDay: (day: string) => `souvent le ${day}`,
		planned: (day: string) => `au menu : ${day}`,
		/** "Next time": the family's own note on a recipe */
		note: 'La prochaine fois',
		noteAdd: 'Note pour la prochaine fois',
		notePlaceholder: 'P. ex. moins de sel, 10 min de plus au four',
		noteBy: (name: string | null, when: string) => (name ? `${name}, ${when}` : when),
		noteEdit: 'Modifier la note',
		noteSave: 'Enregistrer',
		noteCancel: 'Annuler',
		noteClear: 'Effacer',
		noteHint: 'Seulement pour votre famille, même pour une recette partagée.',
		notePrompt: 'Terminé ! Quelque chose à retenir pour la prochaine fois ?'
	},

	desk: {
		library: 'Recettes et produits',
		searchLabel: 'Chercher dans les recettes et produits',
		searchPlaceholder: 'Cherchez ou tapez « lait, pain, œufs »',
		dragHint:
			'Glissez vers un jour ou vers la liste · + planifie une recette ou met un produit sur la liste',
		enterHint: 'Entrée met le premier produit sur la liste',
		addLines: (n: number) => `Entrée met ces ${n} produits sur la liste`,
		addNew: (name: string) => `Entrée met « ${name} » sur la liste comme nouveau produit`,
		frequent: 'Souvent achetés',
		products: 'Produits',
		tagRecipe: (n: number) => `Recette · ${n}`,
		tagProduct: 'Produit',
		planRecipe: (name: string) => `Mettre ${name} au premier jour libre`,
		addItem: (name: string) => `Mettre ${name} sur la liste`,
		dropHere: (name: string) => `Déposez ${name} ici`,
		liveShared: (n: number) => `partagé en direct · ${n}`,
		listEmpty: 'La liste est vide. Glissez un produit ici ou tapez à gauche.',
		tidy: 'Ranger les produits',
		close: 'Fermer',
		keySearch: 'chercher',
		keysTitle: 'Raccourcis clavier',
		keys: [
			['/', 'Chercher (sur Semaine : recettes et produits)'],
			['t', 'Ajouter'],
			['w', 'Semaine'],
			['l', 'Liste'],
			['r', 'Recettes'],
			['k', 'Vérifier les ingrédients'],
			['Esc', 'Fermer'],
			['?', 'Ces raccourcis']
		]
	}
};
