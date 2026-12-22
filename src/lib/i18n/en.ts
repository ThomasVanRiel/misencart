/**
 * All UI strings in English, the reference language: nl.ts and fr.ts follow its shape
 * (`Messages`). Components import `t` from ./index.ts, which picks the device's language;
 * no inline copy. Functions are used where a string depends on a value.
 */
import type { Unit } from '../quantity';
import type { IconGroup, RecipeIcon } from '../recipe-icons';

const hours = (n: number) =>
	n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60}` : ''}` : `${n} min`;

export const en = {
	appName: 'MiseEnCart',

	nav: {
		label: 'Main menu',
		week: 'Week',
		list: 'List',
		listWithCount: (n: number) => `List · ${n}`,
		recipes: 'Recipes',
		add: 'Add',
		mealsToCheck: 'Meals to check'
	},

	common: {
		undo: 'Undo',
		offline: 'No connection · your changes are kept',
		failed: "That didn't work. Please try again."
	},

	/** number formatting (Intl) */
	intl: 'en-GB',

	/** how a unit looks on screen: [one, more]. Must be among its words in words/en.ts. */
	units: {
		g: ['g', 'g'],
		kg: ['kg', 'kg'],
		ml: ['ml', 'ml'],
		l: ['l', 'l'],
		el: ['tbsp', 'tbsp'],
		tl: ['tsp', 'tsp'],
		bosje: ['bunch', 'bunches'],
		handvol: ['handful', 'handfuls'],
		blik: ['can', 'cans'],
		pot: ['jar', 'jars'],
		pak: ['pack', 'packs'],
		zak: ['bag', 'bags'],
		bakje: ['tub', 'tubs']
	} satisfies Record<Unit, readonly [string, string]>,

	dates: {
		/** Sunday first, like Date.getDay() */
		dayShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
		dayLong: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
		months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
	},

	time: {
		today: 'today',
		yesterday: 'yesterday',
		daysAgo: (n: number) => `${n} days ago`,
		weeksAgo: (n: number) => (n === 1 ? '1 week ago' : `${n} weeks ago`),
		monthsAgo: (n: number) => (n === 1 ? '1 month ago' : `${n} months ago`)
	},

	sheet: {
		close: 'Close'
	},

	wheel: {
		today: 'today',
		hint: 'Scroll to pick a day, tap for the calendar.',
		placeholder: 'Scroll or tap to pick'
	},

	list: {
		title: 'Shopping list',
		listsLabel: 'Lists',
		kind: {
			weekly: 'Weekly',
			bulk: 'Big shop'
		},
		tabWithCount: (name: string, n: number) => (n > 0 ? `${name} · ${n}` : name),
		addPlaceholder: 'Add a product or recipe…',
		empty: 'Your list is empty. Add something with the +.',
		startShopping: 'Start shopping',
		tick: (name: string) => `Tick off ${name}`,
		ticked: (name: string) => `${name} ticked off`,
		edit: (name: string) => `Edit ${name}`,
		remove: (name: string) => `Remove ${name} from the list`,
		swipeRemove: 'Remove',
		addedBy: (names: string[]) => `By ${names.join(', ')}`,
		regulars: 'Regulars not on the list yet',
		addRegular: (name: string) => `+ ${name}`,
		addRegularLabel: (name: string) => `Add ${name}`,
		pendingOne: (who: string | null, title: string) =>
			who ? `${who} added ${title}` : `${title} is waiting to be checked`,
		pendingMany: (n: number) => `${n} meals are waiting to be checked`,
		pendingItems: (n: number) =>
			n === 1 ? '1 ingredient left to check' : `${n} ingredients left to check`,
		checkLink: 'Check ›',
		groupOther: 'Other',
		order: 'Order',
		orderBy: {
			category: 'By category',
			added: 'Last added'
		},
		recentlyRemoved: (n: number) => `Recently removed (${n})`,
		restore: 'Put back',
		restoreLabel: (name: string) => `Put ${name} back on the list`,
		notBoughtOn: (day: string, reason: string | null) =>
			reason ? `Not bought ${day}: ${reason}` : `Not bought ${day}`,
		continueShopping: 'Continue shopping',
		reminderTitle: (n: number) =>
			n === 1 ? '1 ingredient left to check' : `${n} ingredients left to check`,
		reminderText: 'Check them first, then everything is on the list.',
		reminderCheck: 'Check',
		reminderSkip: 'Shop anyway',
		saving: 'Saving…'
	},

	entry: {
		qtyLabel: 'Amount',
		qtyHint: 'E.g. 2, 600 g or 1 pack + 200 g. Empty = no amount.',
		qtyInvalid: "I don't understand that. Try e.g. “2” or “600 g”.",
		save: 'Save',
		tick: 'Tick off',
		remove: 'Remove from the list',
		removed: (name: string) => `${name} removed from the list`
	},

	add: {
		title: 'Add',
		done: 'Done',
		searchLabel: 'Search for a product or recipe',
		hint: 'Typos are fine · “milk, bread, eggs” adds three · paste a whole list',
		newRecipe: 'New recipe',
		pasteRecipe: 'Paste a recipe',
		results: 'Results',
		tagProduct: 'Product',
		tagProductEnter: 'Product · Enter adds it',
		addButton: '+ Add',
		addLabel: (name: string) => `Add ${name}`,
		onListWillBe: (from: string, to: string) => `Already on the list ${from} → becomes ${to}`,
		onList: 'Already on the list',
		lastAdded: (when: string) => `added ${when}`,
		usual: (qty: string) => `Usually ${qty}`,
		createNew: (query: string) => `+ Create “${query}” as a new product`,
		didYouMean: (name: string) => `Did you mean ${name}?`,
		alreadyExists: 'That product already exists.',
		added: (name: string) => `${name} added`,
		addedTo: (name: string, list: string) => `${name} added to ${list}`,
		addedMany: (n: number) => `${n} products added`,
		addMany: (n: number) => `Add ${n} products`,
		isNew: 'new product',
		library: 'Your recipes & products',
		tagRecipe: 'Recipe',
		tagRecipeCount: (n: number) => `Recipe · ${n}`,
		recipeSub: (n: number) => `${n} ingredients · check them next`,
		filterAll: 'All',
		filterRecipes: 'Recipes',
		filterProducts: 'Products'
	},

	shop: {
		title: 'In the shop',
		back: '‹ List',
		awake: 'Screen stays on',
		remaining: (left: number, total: number) => `${left} of ${total} left`,
		progress: 'Progress',
		inCart: (n: number) => `${n} in the cart`,
		notBought: (n: number) => `${n} not bought`,
		groupNew: 'No place yet · tick them where you find them',
		groupAll: 'Whole list · in the order of your trip',
		new: 'New',
		hint: 'Tap to tick off · swipe left for “Not bought”',
		notBoughtRow: 'Not bought · stays on the list',
		why: 'Why? Optional',
		reasons: { sold_out: 'Sold out', too_pricey: 'Too expensive', not_needed: 'Not needed' },
		reasonsLower: { sold_out: 'sold out', too_pricey: 'too expensive', not_needed: 'not needed' },
		undo: 'Undo',
		expiryAsk: 'Good until? Optional',
		expiryAskWhy: 'Good until? Optional · asked because you filled it in last time',
		expiryDateLabel: (name: string) => `Date for ${name}`,
		useBy: 'Use by',
		bestBefore: 'Best before',
		expiryClose: 'Done',
		expiryClear: 'No date',
		longPressHint: 'Long press for a use-by date',
		add: 'Add something',
		newOnList: 'new',
		addedWhileShopping: (who: string, name: string) => `${who} put ${name} on the list`,
		markNotBought: (name: string) => `${name}: not bought`,
		tickLabel: (name: string) => `Tick off ${name}`,
		untickLabel: (name: string) => `Put ${name} back`,
		done: 'Done shopping',
		doneHint: 'Anything not ticked off or not bought stays on the list',
		finished: (n: number) => (n === 1 ? 'Done! 1 product bought' : `Done! ${n} products bought`),
		noTrip: "You're not shopping.",
		start: 'Start shopping',
		empty: 'The list is empty.',
		usualShop: 'Usual shop',
		otherShop: 'Different shop?',
		shopLabel: (name: string) => `Shop: ${name}. Change`,
		shopsTitle: 'Which shop?',
		shopsHint:
			'Each shop learns its own order. What a shop doesn’t know yet gets a place from your other shop.',
		addShop: '+ Different shop',
		newShopTitle: 'Different shop',
		newShopName: 'Where are you?',
		newShopPlaceholder: 'e.g. Delhaize',
		currentShopName: 'And what’s your usual shop called? Optional',
		currentShopPlaceholder: 'e.g. Colruyt',
		renameShop: (name: string) => `Rename ${name}`,
		renameShopTitle: 'Rename shop',
		shopName: 'Name',
		shopSave: 'Save',
		shopNameTaken: 'That name is already in use.'
	},

	settings: {
		title: 'Settings',
		back: '‹ Back',
		open: (name: string) => `Settings · ${name}`,
		device: 'This device',
		youAre: (name: string) => `You are ${name}`,
		change: 'Change',
		language: 'Language',
		theme: 'Appearance',
		themeAuto: 'Automatic',
		themeLight: 'Light',
		themeDark: 'Dark',
		accent: 'Colour',
		accents: {
			green: 'Green',
			teal: 'Teal',
			blue: 'Blue',
			plum: 'Plum',
			berry: 'Berry'
		},
		structuredDefault: 'Show the method structured',
		structuredDefaultHint: 'For recipes your assistant structured',
		family: 'Family',
		familyLanguage: 'Names in',
		familyLanguageHint: 'For new products and pasted recipes',
		cards: 'Loyalty cards',
		cardsHint: 'Your card for the checkout',
		products: 'Tidy up products',
		productsHint: 'Merge duplicates, rename',
		families: 'Manage families',
		familiesHint: 'Invite friends, rename families',
		connections: 'Connections',
		connectionsHint: 'AI assistants, Home Assistant, dashboards',
		categories: 'Categories',
		categoriesHint: 'Labels on the list: dairy, frozen…',
		logout: 'Sign out on this device'
	},

	connections: {
		title: 'Connections',
		back: '‹ Settings',
		intro:
			'A connection lets an assistant (an AI chat app, a voice assistant, Home Assistant, a dashboard) read your list, week menu and recipes and, if you allow it, change them. Make one per assistant.',
		honestTitle: 'To be honest',
		honestText:
			"What an assistant reads goes to the service behind that assistant: your list then leaves this server. So only connect an assistant you trust. An assistant never puts a meal's ingredients on the list by itself; someone in your family checks those in the app. You can revoke a connection here at any time, and it takes effect immediately.",
		signIn: 'Sign in from the assistant',
		signInText:
			'Does your assistant support MCP with sign-in through the browser? Then give it just this address. It opens a page of this app where you choose who it is and what it may do; after that it shows up below under active connections.',
		mcpUrl: 'MCP server address',
		active: 'Active connections',
		empty: 'No connections yet.',
		lastUsed: (when: string) => `last used ${when}`,
		neverUsed: 'not used yet',
		revoke: 'Revoke',
		revokeLabel: (label: string) => `Revoke ${label}`,
		confirmRevoke: (label: string) =>
			`Revoke ${label}? The assistant can no longer read or change anything.`,
		revoked: (label: string) => `${label} revoked`,
		new: 'Connection with a key',
		newHint:
			'For anything that asks for a key: an MCP client without sign-in, Home Assistant, a dashboard or a script.',
		label: 'Name',
		labelPlaceholder: 'e.g. Home Assistant',
		labelRequired: 'Give the connection a name.',
		member: 'Acts as',
		memberHint: 'On the list, this name shows next to what the assistant adds.',
		scope: 'May',
		scopes: {
			read: 'Read only',
			add: 'Read and add',
			full: 'Everything'
		},
		scopeHints: {
			read: 'View the list, week menu and recipes',
			add: 'View the list, add products and meals. For voice assistants and a kitchen tablet.',
			full: 'Also tick off, remove, move meals and save recipes'
		},
		create: 'Create connection',
		created: (label: string) => `Connection ${label} created`,
		tokenOnce: "Copy this key now: it's only shown once.",
		tokenLabel: 'Key',
		copy: 'Copy',
		copied: 'Copied',
		useKey: 'Put the key in a header, never in the address:',
		header: 'Header',
		bearer: 'Or: “Authorization: Bearer …”.',
		endpoints: 'Addresses',
		endpointMcp: 'MCP server, for assistants',
		endpointAdd: 'Add without MCP, for voice and shortcuts',
		endpointSummary: 'Numbers for a dashboard',
		done: 'Done'
	},

	/** Spoken answers of POST /api/add (voice assistants read them out). */
	voice: {
		added: (names: string, list: string) => `Put ${names} on ${list}.`,
		nothing: 'Nothing was put on the list.',
		failed: (names: string) => `Didn't work: ${names}.`,
		and: 'and',
		lists: { weekly: 'the list', bulk: 'the big shop' }
	},

	/** MCP resource titles, as an assistant lists them to attach */
	mcpResources: {
		weekly: 'Shopping list (weekly)',
		bulk: 'Shopping list (big shop)',
		week: 'Week menu',
		recipes: 'Recipes',
		recipe: 'Recipe'
	},

	/** MCP prompts: people pick these in their assistant, in the connection's language. */
	mcpPrompts: {
		whatToBuy: {
			title: 'What do I still need to buy?',
			description: "What's on the list, and what we usually buy that isn't on it.",
			text: "What do I still need to buy? Give what's open on the weekly list (get_list), short and grouped. Then mention what we usually buy that isn't on it now (get_regulars), as a question. Don't put anything on the list unless I say so."
		},
		addToList: {
			title: 'Put on the list',
			description: 'Put products on the shopping list.',
			itemsArg: 'What to add, e.g. "milk, 2 onions, coffee"',
			text: (items: string) =>
				`Put this on the shopping list: ${items}. Use add_items with the names as I say them. If a name looks like several products, ask which one I mean instead of choosing yourself. Briefly say what is on the list.`
		},
		planWeek: {
			title: 'Plan my week',
			description: 'Suggest meals for this week and plan them once approved.',
			mealsArg: 'How many meals (default: the days that are still empty)',
			notesArg: 'Wishes, e.g. "vegetarian on Monday, quick on Wednesday"',
			text: (meals: string | undefined, notes: string | undefined) =>
				[
					`Help me plan the week${meals ? `: ${meals} meals` : ''}.`,
					"First look at the week menu (get_week) and what we haven't eaten in a while (suggest_meals), and check whether anything expires soon (get_expiring).",
					notes ? `Wishes: ${notes}.` : '',
					'Suggest a plan per day using our own recipes where possible, and only plan (add_meal) once I agree.',
					"Don't put ingredients on the list: we check those ourselves in the app (Check)."
				]
					.filter(Boolean)
					.join(' ')
		},
		categorize: {
			title: 'Sort products into categories',
			description: 'Put the products on the list (or all products) in categories.',
			scopeArg: '"list" (what is on it now, the default) or "all"',
			text: (all: boolean) =>
				[
					`Sort ${all ? 'all our products' : 'the products on our shopping list'} into categories for the app. Look at them with get_categories (scope "${all ? 'all' : 'list'}").`,
					'Give each product without a category, or with a category guessed from its name (set_by "name") that doesn\'t fit, a category from our list. Only create a new category (new_categories) when none fits.',
					'Leave what we picked ourselves (set_by "family"). If you think one of those is wrong, say so and ask whether you may change it; only use override_family for what I confirm.',
					'Save with set_categories and say briefly what you did.'
				].join(' ')
		},
		expiring: {
			title: 'Is anything expiring?',
			description: 'What expires this week and whether a meal should move.',
			text: 'Is anything expiring this week? Use get_expiring and get_week. If a meal should come earlier so nothing is thrown away, suggest it; only move it after I agree.'
		},
		structure: {
			title: 'Structure a recipe',
			description:
				'Turn the method of a recipe (or of all recipes) into parts and steps for the app.',
			recipeArg: 'Which recipe, or "all"',
			redoArg: '"yes" to redo recipes with a current structure too',
			text: (recipe: string, redo: boolean) =>
				[
					/^(alle|all|toutes)$/i.test(recipe.trim())
						? `Structure our recipes for the app (Method → Structured). Take the recipes with structure "none" or "stale" from list_recipes${redo ? ', and the "current" ones too' : ''}, one by one.`
						: `Structure the recipe "${recipe}" for the app (Method → Structured). Find it with list_recipes.`,
					'Read each recipe with get_recipe. Split the method into a few parts (e.g. "Sauce", "Dough", "Finish"). A sub-recipe becomes a part of its own with recipe = its ref and no steps; structure that sub-recipe separately if it has no current structure.',
					'For each step give the refs of what it uses, with a short prep ("finely chopped") when the text says so. Give every step minutes: from the text, or your own estimate when it gives none (the timeline only shows when most steps have a duration); hands_off for waiting (simmering, oven, resting, marinating), and after when a step waits on something other than the previous step, so parts can run side by side (preheating the oven: after = []).',
					"Keep the recipe's language and wording; split long steps, but don't invent ingredients or steps. Save with set_recipe_structure and say briefly what you did."
				].join(' ')
		},
		cook: {
			title: 'Cook along',
			description: 'Guide me step by step through cooking a recipe, suited to voice.',
			recipeArg: 'Which recipe, e.g. "puttanesca"',
			servingsArg: 'For how many people (default: as in the recipe)',
			text: (recipe: string, servings: string | undefined) =>
				[
					`Cook along with me: ${recipe}${servings ? `, for ${servings} people` : ''}. My hands are full and I'm talking to you, so keep every answer short and spoken: no lists, formatting or emoji, numbers as you would say them.`,
					'Find the recipe with list_recipes and read it with get_recipe (include_structure, and servings if I name a number of people). If it has a note_next_time, say that first.',
					'Say briefly what I should get ready and ask whether I\'m ready. Then give one step at a time, with the amounts of what that step uses, and wait until I say "next", "done" or "ok". "Repeat" says the step again, "back" goes back a step.',
					"If the recipe has a structure, follow it: start with what waits long (putting water on, preheating the oven), and during a waiting step (handsOff) give the steps that can happen meanwhile. At a waiting step say how long it takes and set a timer if you can, otherwise ask me to set one; say when to come back. A work step's minutes are an estimate, not a timer. Without a structure, follow the steps from steps.",
					"Answer questions along the way (substitutes, how much salt, is it done) briefly, then carry on where we were. Don't change the recipe, the list or the week menu."
				].join(' ')
		}
	},

	oauth: {
		title: 'Allow connection',
		intro: (client: string, family: string) =>
			`${client} asks for access to the list, week menu and recipes of ${family}.`,
		defaultClient: 'An assistant',
		defaultLabel: 'Assistant',
		label: 'Name of the connection',
		labelHint:
			"That's how it appears under Settings → Connections. You can always revoke it there.",
		returnTo: (host: string) => `Afterwards you go back to ${host}.`,
		allow: 'Allow',
		deny: 'Deny',
		invalidTitle: "This connection doesn't work",
		invalid:
			"The assistant's request is invalid or has expired. Start connecting again in the assistant."
	},

	products: {
		title: 'Tidy up products',
		back: '‹ Settings',
		intro: 'Merge duplicate products, rename them or give them other names.',
		search: 'Search for a product',
		duplicates: 'Possible duplicates',
		duplicatesHint: 'Merging keeps the most used name; the other stays searchable.',
		merge: 'Merge',
		notDuplicate: 'Not a duplicate',
		mergeLabel: (a: string, b: string) => `Merge ${a} and ${b}`,
		meta: {
			uses: (n: number) => `added ${n}×`,
			aliases: (n: number) => (n === 1 ? '1 other name' : `${n} other names`),
			onList: 'on the list',
			recipes: (n: number) => (n === 1 ? 'in 1 recipe' : `in ${n} recipes`)
		},
		open: (name: string) => `${name}: edit`,
		name: 'Name',
		save: 'Save',
		aliases: 'Other names',
		aliasesHint: 'You also find this product by these, e.g. “uien” or a typo.',
		addAlias: 'Add another name',
		add: 'Add',
		removeAlias: (alias: string) => `Remove ${alias}`,
		sameAs: 'Is the same as…',
		sameAsHint: 'Everything of this product (list, recipes, history) goes to the other one.',
		confirmMerge: (from: string, into: string) =>
			`Merge ${from} into ${into}? ${from} disappears, but stays searchable as another name for ${into}.`,
		merged: (from: string, into: string) => `${from} merged into ${into}`,
		order: 'Place in the shop',
		place: (list: string, n: number, total: number) => `${list}: place ${n} of ${total}`,
		noPlace: (list: string) => `${list}: no place yet`,
		earlier: 'Earlier in the shop',
		later: 'Later in the shop',
		remove: 'Delete product',
		removeBlocked: "Can't be deleted while it's on the list or in a recipe.",
		confirmRemove: (name: string) => `Delete ${name}? You can simply add it again later.`,
		removed: (name: string) => `${name} deleted`,
		taken: 'Another product already has that name.',
		renamed: 'Name changed'
	},

	categories: {
		title: 'Categories',
		back: '‹ Settings',
		intro:
			"A small label on the list, so you see at a glance whether something is missing. A new product gets one from its name; if that doesn't fit your family, pick another.",
		assistant:
			'A connected assistant can sort all products in one go. It only changes what your family picked itself after you agree.',
		label: 'Category',
		none: 'None',
		new: '+ New',
		newName: 'Name of the category',
		add: 'Add',
		create: 'New category',
		name: 'Name',
		color: 'Colour',
		colorLabel: (n: number) => `Colour ${n}`,
		save: 'Save',
		edit: (name: string) => `Edit ${name}`,
		products: (n: number) => (n === 1 ? '1 product' : `${n} products`),
		remove: 'Remove category',
		confirmRemove: (name: string) =>
			`Remove ${name}? Its products get a category from their name again, or none.`,
		removed: (name: string) => `${name} removed`,
		created: (name: string) => `${name} added`,
		taken: 'That category already exists.',
		missing: (names: string[]) =>
			`Nothing yet from ${names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}` : names[0]}`
	},

	admin: {
		title: 'Families',
		loginTitle: 'Administration',
		loginIntro: 'Only for whoever runs the server.',
		password: 'Admin password',
		newPassword: 'Admin password (at least 12 characters)',
		repeatPassword: 'Repeat the password',
		passwordTooShort: 'Choose at least 12 characters.',
		passwordMismatch: "The two passwords don't match.",
		wrongPassword: "That password isn't right.",
		login: 'Sign in',
		setupTitle: 'Set up administration',
		setupIntro:
			"Choose an admin password. With it you invite and manage families; it's separate from any family code.",
		logout: 'Sign out',
		intro: 'Families on this server. Each family has its own list, recipes and code.',
		members: (n: number) => (n === 1 ? '1 person' : `${n} people`),
		since: (date: string) => `since ${date}`,
		disabled: 'disabled',
		disable: 'Disable',
		enable: 'Enable again',
		confirmDisable: (name: string) =>
			`Disable ${name}? They can no longer sign in. Their data is kept.`,
		invite: 'Create invitation',
		inviteHint: 'Send this link to a friend. It works once, for 14 days.',
		copy: 'Copy',
		copied: 'Link copied',
		openInvites: 'Open invitations',
		expires: (date: string) => `valid until ${date}`,
		revoke: 'Revoke',
		link: 'Manage families',
		resetCode: 'New family code',
		confirmResetCode: (name: string) =>
			`New family code for ${name}? Their devices are signed out and need the new code.`,
		newCode: (name: string) => `New family code for ${name}`,
		newCodeHint: "Pass this code on; it's only shown once.",
		rename: 'Rename',
		renameLabel: (name: string) => `New name for ${name}`,
		save: 'Save',
		renameHint: 'The family signs in on new devices with this name.',
		sharedTitle: 'Shared recipes',
		sharedBy: (family: string, author: string | null) =>
			author ? `${family} · by ${author}` : family,
		removeShared: 'Remove',
		removeSharedLabel: (name: string) => `Remove ${name}`,
		confirmRemoveShared: (name: string) =>
			`Take ${name} off the server? Families who added it keep their own copy. The family can share it again later.`
	},

	import: {
		back: '‹ Recipes',
		title: 'Paste a recipe',
		intro:
			'Paste a recipe from a website or message, in any language. You check everything before it is saved.',
		textLabel: 'Recipe text',
		convert: 'Convert',
		converting: 'Working…',
		nothing: 'No ingredients found. Is there a list with amounts in the text?',
		reviewTitle: 'New recipe',
		reviewSub: 'Pasted recipe · matched to your products',
		reviewSubLlm: 'Pasted recipe · matched to your products (partly translated by AI)',
		name: 'Name',
		ingredients: 'Ingredients',
		tapToChange: 'tap to change',
		status: { known: 'Known', new: 'New', choose: 'Choose' },
		whichOne: 'Which one do you mean?',
		newSuffix: (name: string) => `${name} (new)`,
		approx: (qty: string) => `± ${qty}`,
		product: 'Product',
		amount: 'Amount',
		remove: 'Leave out',
		edit: (source: string) => `${source}: change`,
		remembered: (names: string) => `${names} … are remembered. Next time it happens by itself.`,
		save: (n: number) => `Save recipe · ${n} ${n === 1 ? 'ingredient' : 'ingredients'}`,
		saveHint: 'The original text is kept to cook from',
		chooseFirst: 'First choose which product you mean on the orange lines.',
		saved: (name: string) => `${name} saved`
	},

	cards: {
		title: 'Loyalty cards',
		back: '‹ List',
		finished: 'Done shopping',
		finishedText: (n: number) =>
			n === 1
				? '1 product bought. Show your card at the checkout.'
				: `${n} products bought. Show your card at the checkout.`,
		empty:
			"No cards yet. Add your loyalty card or a voucher, and it'll be ready here at the checkout.",
		add: '+ Add card',
		edit: 'Edit',
		done: 'Done',
		name: 'Name',
		namePlaceholder: 'e.g. Colruyt Xtra',
		code: 'Code or number',
		format: 'Code type',
		formats: { code128: 'Barcode', ean13: 'EAN-13 (13 digits)', qr: 'QR code' },
		save: 'Save',
		remove: (name: string) => `Delete ${name}`,
		confirmRemove: (name: string) => `Delete ${name}?`,
		invalid: "That code doesn't fit this type. EAN-13 has 13 digits.",
		toList: 'To the list',
		open: 'Cards',
		shop: 'Shop (optional)',
		noShop: 'None',
		show: (name: string) => `Show ${name}`,
		wasIn: (shop: string) => `Were you in ${shop}?`,
		wasInText: 'The order you ticked things off fits that shop better.',
		wasInYes: 'Yes',
		wasInNo: 'No',
		movedTo: (shop: string) => `Trip moved to ${shop}`
	},

	check: {
		title: 'Check ingredients',
		back: '‹ Back',
		summary: (meals: number, products: number, onList: number) =>
			[
				meals === 1 ? '1 meal' : `${meals} meals`,
				`combined into ${products} ${products === 1 ? 'product' : 'products'}`,
				onList ? `${onList} already on the list` : ''
			]
				.filter(Boolean)
				.join(' · '),
		toBuy: 'To buy',
		toBuyHint: 'tap to untick',
		all: 'All',
		none: 'None',
		allLabel: (group: string) => `${group}: tick all`,
		noneLabel: (group: string) => `${group}: untick all`,
		maybeHome: 'Probably at home',
		maybeHomeHint: 'You usually skip these. Only tick what has run out.',
		reasonSkipped: (have: number, n: number) => `Skipped ${have} of the last ${n} times`,
		reasonStaple: 'Usually at home',
		reasonOptional: 'Optional in the recipe',
		bought: (when: string) => `bought ${when}`,
		markedOut: 'Out — you just ticked it',
		onList: 'Already on the list',
		onListHint: "Untick to share with what's already on it.",
		onListAdd: (now: string, to: string) => `On the list ${now} → becomes ${to}`,
		onListShared: (now: string) => `Shared: ${now || "what's on the list"} stays`,
		submit: (n: number) =>
			n === 0
				? 'Put nothing on the list'
				: n === 1
					? 'Put 1 product on the list'
					: `Put ${n} products on the list`,
		done: (n: number) => (n === 1 ? '1 product put on the list' : `${n} products put on the list`),
		nothing: 'There is nothing to check.',
		toList: 'To the list'
	},

	recipe: {
		back: '‹ Recipes',
		newTitle: 'New recipe',
		forMeal: (title: string, day: string) =>
			`For ${title}${day ? ` on ${day}` : ''}: once saved, this recipe is on the week menu.`,
		save: 'Save',
		name: 'Name',
		servings: 'Servings',
		fewer: 'Fewer servings',
		more: 'More servings',
		ingredients: 'Ingredients',
		optionalHint: 'optional = unticked by default',
		optional: 'optional',
		optionalLabel: (name: string) => `${name} is optional`,
		amountLabel: (name: string) => `Amount of ${name}`,
		removeIngredient: (name: string) => `Remove ${name}`,
		addIngredient: '+ Add ingredient',
		addIngredientHint: 'type “2 onions”',
		addIngredientLabel: 'Add ingredient',
		isNew: 'new product',
		noIngredients: 'No ingredients yet.',
		instructions: 'Method & original text',
		instructionsLabel: 'Method',
		originalText: 'Original text',
		delete: 'Delete recipe',
		confirmDelete: 'Delete this recipe? Past meals are kept.',
		addPhoto: 'Add a photo of the result',
		changePhoto: 'Change photo',
		removePhoto: 'Remove photo',
		confirmRemovePhoto: 'Remove this photo?',
		photoAlt: (name: string) => `${name}, as it turned out`,
		photoFailed: 'Couldn’t add the photo',
		nameRequired: 'Give the recipe a name.',
		saved: (name: string) => `${name} saved`,
		deleted: (name: string) => `${name} deleted`,
		addToList: 'Put on the list',
		minutes: 'Time',
		minutesLabel: 'Cooking time in minutes (optional)',
		minutesUnit: 'min',
		isRecipe: 'recipe',
		factorLabel: (name: string) => `How many times ${name}`,
		factorHint: '×1 = the whole recipe',
		loop: "A recipe can't contain itself.",
		usedIn: 'Used in',
		share: 'Share with everyone',
		shareHint:
			"Other families on this server can add it, and it's on the public recipes page (even without signing in). Your family name isn't shown.",
		shareAuthor: 'Name on the recipe (optional)',
		shareView: 'View on the recipes page ›',
		shareSubs: 'Sub-recipes are shared too.',
		confirmShare: (hint: string) => `Share this recipe with everyone? ${hint}`,
		shareDone: 'Shared with everyone',
		stopSharing: 'Stop sharing',
		confirmStopSharing: 'Stop sharing this recipe? Families who added it keep their own copy.',
		stopSharingDone: 'No longer shared',
		linkedBy: (author: string | null) =>
			author ? `Shared by ${author}` : 'Shared by another family',
		linkedHint: "Follows the original: the author's changes come along by themselves.",
		iconPick: 'Choose icon',
		iconAuto: 'Automatic',
		iconAutoHint: 'Picks one that fits the name.',
		iconNames: {
			utensils: 'Cutlery',
			soup: 'Soup or curry',
			salad: 'Salad',
			'cooking-pot': 'Stew',
			pizza: 'Pizza',
			sandwich: 'Sandwich, wrap or taco',
			hamburger: 'Burger',
			'bowl-chopsticks': 'Rice, noodles or stir-fry',
			flame: 'Barbecue',
			croissant: 'Breakfast',
			pasta: 'Pasta',
			wheat: 'Grains or bread',
			potato: 'Potatoes',
			fries: 'Fries',
			'leafy-green': 'Vegetables',
			broccoli: 'Broccoli or cauliflower',
			carrot: 'Carrot or pumpkin',
			tomato: 'Tomato',
			pepper: 'Bell pepper or chilli',
			mushroom: 'Mushrooms',
			onion: 'Onion',
			avocado: 'Avocado',
			bean: 'Beans or lentils',
			sprout: 'Sprouts or veggie',
			beef: 'Meat',
			ham: 'Ham or sausage',
			bacon: 'Bacon',
			drumstick: 'Chicken',
			fish: 'Fish',
			shrimp: 'Prawns or mussels',
			egg: 'Egg or pancake',
			'egg-fried': 'Fried egg',
			sauce: 'Sauce',
			milk: 'Milk or porridge',
			cheese: 'Cheese',
			apple: 'Apple',
			citrus: 'Lemon or orange',
			cherry: 'Cherries',
			'cake-slice': 'Cake',
			cake: 'Birthday',
			cupcake: 'Cupcake or muffin',
			cookie: 'Biscuits',
			donut: 'Doughnut',
			dessert: 'Dessert or mousse',
			'ice-cream-bowl': 'Ice cream',
			'ice-cream-cone': 'Ice cream cone',
			nut: 'Nuts'
		} satisfies Record<RecipeIcon, string>,
		iconGroups: {
			dishes: 'Dishes',
			starch: 'Pasta, grains and potatoes',
			vegetables: 'Vegetables',
			protein: 'Meat, fish and egg',
			sauces: 'Sauces and dairy',
			sweet: 'Fruit and sweet'
		} satisfies Record<IconGroup, string>,
		linkedGone: 'This recipe is no longer shared.',
		copy: 'Make my own copy',
		copyHint: 'Then you can change it; it no longer follows the original.',
		copied: 'Now your own recipe',
		removeLinked: 'Remove from my recipes',
		cancel: '‹ Back'
	},

	cook: {
		back: '‹ Back',
		edit: 'Edit',
		/** M14: the method as written or as structured by an assistant */
		variant: 'Show method',
		written: 'As written',
		structured: 'Structured',
		structureStale: 'This structure belongs to an older version of the recipe.',
		handsOff: 'Waiting',
		otherIngredients: 'Other',
		timeline: 'Timeline',
		estimate: (time: string) => `± ${time}`,
		timelineLabel: (time: string) => `Timeline for one cook, about ${time}`,
		timelineWork: 'work',
		timelineWait: 'waiting',
		meanwhile: 'Meanwhile',
		meanwhileGo: (section: string) => `Go to ${section}`,
		start: 'Cook',
		stop: 'Done cooking',
		awake: 'Screen stays on',
		servings: 'Servings',
		amount: 'Amount',
		fewer: 'Fewer',
		more: 'More',
		servingsCount: (n: number) => (n === 1 ? '1 serving' : `${n} servings`),
		resetServings: (n: number) => `Back to ${n}`,
		resetFactor: 'Back to ×1',
		ingredients: 'Ingredients',
		gatherHint: 'Tap what you set out',
		gathered: (name: string) => `${name} set out`,
		showSub: (name: string) => `Ingredients of ${name}`,
		openSub: (name: string) => `Open ${name}`,
		steps: 'Method',
		noSteps: 'No method yet. You can add it via Edit.',
		stepDone: (n: number) => `Step ${n} done`,
		startTimer: (text: string) => `Start a ${text} timer`,
		timerLabel: (name: string, step: number) => `${name} · step ${step}`,
		timerDone: 'Done!',
		toMenu: 'Put on the menu',
		planTitle: 'Put on the menu',
		planHint: 'You check the ingredients afterwards, as with every meal.',
		planSkip: 'No day, just check the ingredients',
		planFree: 'Free',
		planTaken: 'Already has a meal',
		timers: 'Timers',
		timerRang: (label: string) => `Timer done: ${label}`,
		stopTimer: (label: string) => `Stop timer ${label}`,
		restart: 'Start over',
		shared: 'Shared with everyone',
		minutes: hours
	},

	shared: {
		title: 'Shared recipes',
		intro: 'Recipes that families on this server share with everyone.',
		back: '‹ Recipes',
		search: 'Search by name',
		author: 'By',
		anyAuthor: 'Anyone',
		ingredient: 'With ingredient',
		ingredientPlaceholder: 'e.g. chicken',
		time: 'Time',
		anyTime: "Doesn't matter",
		maxMinutes: (n: number) => `At most ${n} min`,
		filter: 'Filter',
		clear: 'Clear filters',
		count: (n: number) => (n === 1 ? '1 recipe' : `${n} recipes`),
		none: 'No shared recipes found.',
		empty: 'Nobody shares a recipe yet. Turn on “Share with everyone” on one of your recipes.',
		by: (author: string) => `by ${author}`,
		minutes: hours,
		servings: (n: number) => `${n} servings`,
		contains: 'With',
		ingredients: 'Ingredients',
		instructions: 'Method',
		optional: 'optional',
		add: 'Add to my recipes',
		addAndList: 'Put on the list',
		added: (name: string) => `${name} is in your recipes`,
		open: 'Open in my recipes',
		login: 'Sign in to add this recipe to your list.',
		loginLink: 'Sign in',
		shareLink: 'Share link',
		linkCopied: 'Link copied',
		browse: 'Shared recipes ›',
		notFound: 'Recipe not found'
	},

	welcome: {
		title: 'Groceries, sorted together.',
		intro: 'One shared list, a week menu and all your recipes, live on every phone in the family.',
		createFamily: 'Create your family',
		noAi: 'No AI',
		planTitle: 'Plan your week, buy only what’s missing.',
		steps: [
			[
				'Plan.',
				'Put recipes on a day; anyone in the family can. It suggests what you haven’t made in a while.'
			],
			[
				'Check.',
				'All ingredients merged. What you usually still have at home is already unticked, with the reason.'
			],
			['Adjust.', 'Chicken about to expire? It suggests moving that meal.']
		],
		weekAlt: 'The week menu',
		checkAlt: 'Checking ingredients',
		learnTitle: 'It learns how you shop.',
		learnIntro: 'Nothing to set up: you just type names.',
		staplesTitle: 'Regulars',
		staplesText: 'What you buy often is ready as a button. One tap and it’s on the list.',
		staplesAlt: 'Regulars as buttons on the list',
		shopTitle: 'In the shop',
		shopText:
			'In the order you walk. The screen stays on, it works without signal and shows your loyalty card.',
		shopAlt: 'Shopping: ticking off in the order you walk',
		recipesTitle: 'Recipes in one tap',
		recipesText: 'On the list, on the menu, or straight to cooking with steps and timers.',
		recipesAlt: 'Cooking with steps and a timer',
		aiBadge: 'Optional · with AI',
		aiTitle: 'Or just ask.',
		aiIntro:
			'A built-in connection (MCP) lets Claude or another assistant help out, with much more than “put milk on the list”:',
		aiPoints: [
			'Planning the week around what’s about to expire',
			'Moving meals',
			'Writing out, importing and structuring recipes',
			'Walking you through a recipe step by step'
		],
		aiTrust:
			'You decide what’s in the cupboard: an assistant never puts a meal’s ingredients on the list by itself.',
		chatLabel: 'Example conversation with an assistant',
		chat: [
			'Plan next week. Use the chicken thighs that expire on Friday, and Wednesday has to be quick.',
			'Monday chicken curry, so the thighs are used up. Wednesday pasta puttanesca. Thursday lasagne: you haven’t made it in six weeks. Put it on the menu like this?',
			'Great. Swap Monday and Wednesday.',
			'It’s on the menu and everyone sees it right away. You check the ingredients yourself in the app.'
		],
		installTitle: 'Put the app on your home screen',
		installIntro:
			'Then it opens like a regular app, without an address bar. Nothing to download from an app store.',
		ios: 'iPhone and iPad (Safari)',
		iosSteps: [
			'Open this page in Safari.',
			'Tap the share button: the square with an arrow pointing up. Don’t see it? Tap ··· first.',
			'Choose “Add to Home Screen”. Not there? Scroll down or tap “More”.',
			'Tap “Add”.'
		],
		android: 'Android (Chrome)',
		androidSteps: [
			'Open this page in Chrome.',
			'Tap ⋮ in the top right.',
			'Choose “Add to Home screen” or “Install app”.',
			'Tap “Install”.'
		],
		inviteHint: 'Want to join? Ask whoever sent you this page for an invitation.',
		haveFamily: 'Already have a family? Sign in',
		whatIsThis: 'What is MiseEnCart?'
	},

	auth: {
		loginTitle: 'Welcome back',
		loginIntro:
			'Enter your family name and the family code. This device then stays signed in for a year.',
		familyLabel: 'Your family name',
		wrongFamilyOrPin: 'Family name or code is wrong.',
		pinLabel: 'Family code',
		login: 'Sign in',
		wrongPin: "That code isn't right.",
		locked: (minutes: number) =>
			`Too many wrong attempts. Try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`,

		setupTitle: 'Welcome to MiseEnCart',
		setupIntro: 'Choose a family code. Everyone in the family uses it once per device to sign in.',
		setupCodeLabel: 'Setup code',
		setupCodeHint: "It's in the server log (docker compose logs).",
		wrongSetupCode: "That setup code isn't right.",
		newPinLabel: 'Family code (at least 8 characters)',
		repeatPinLabel: 'Repeat the family code',
		pinTooShort: 'Choose at least 8 characters.',
		pinTooLong: "That's too long.",
		pinMismatch: "The two codes don't match.",
		yourName: 'Your name',
		familyRequired: 'Give your family a name.',
		familyTaken: 'That family name is already taken. Choose another, e.g. with your surname in it.',
		familyHint: 'You sign in with it later, together with the code. E.g. “The Peeters family”.',
		inviteTitle: 'Welcome!',
		inviteIntro:
			"You've been invited to MiseEnCart. Choose a name for your family and a family code; your housemates sign in with them.",
		inviteInvalid: 'This invitation has expired or was already used. Ask for a new link.',
		honestTitle: 'To be honest',
		openSource: 'The code is open: feel free to look on GitHub',
		honestText:
			'This runs on the server of whoever invited you. They could in principle look at your list, recipes and loyalty cards. We assume they have better things to do than keep track of how much chocolate spread you buy. Other families see nothing of yours, except recipes you share yourself.',
		family: (name: string) => `Family: ${name}`,
		nameRequired: 'Enter your name.',
		start: 'Start',

		whoTitle: 'Who are you?',
		whoIntro: 'That way the list shows who added what. You choose this once per device.',
		someoneElse: 'Someone else',
		newName: 'Name',
		addMe: "That's me",
		logout: 'Sign out on this device'
	},

	week: {
		title: 'This week',
		heading: (week: number, range: string) => `Week ${week} · ${range}`,
		days: 'Days of the week',
		today: 'Today',
		addMeal: '+ Add meal',
		addMealTo: (day: string) => `Add a meal on ${day}`,
		nextWeek: 'Next week',
		/** a later week on the menu */
		laterWeek: (week: number) => `Week ${week}`,
		carryOver: 'Still to make',
		carryOverHint: 'Not ticked off last week. Drag to a day or tick off.',
		made: 'Made',
		skipped: 'Not made',
		markMade: (title: string) => `${title}: made`,
		markSkipped: (title: string) => `${title}: not made`,
		toCheck: 'to check',
		ingredients: (n: number) => `${n} ingr.`,
		drag: (title: string) => `Drag ${title}`,
		open: (title: string) => `${title}: details`,
		hint: "Drag to rearrange. Tick off a day once it's made; anything not ticked off moves on to next week.",
		suggestions: 'Not made in a while',
		weeksAgo: (n: number) => `${n} wk`,
		suggestLabel: (name: string, why: string) => `${name}, ${why}: add`,
		/** the reason on a suggestion chip */
		suggestSeason: 'this time of year',
		suggestRhythm: (weeks: string, every: number) =>
			`${weeks} · usually ${every === 1 ? 'weekly' : `every ${every} wk`}`,
		/** leftover hint: "Celery and leek left over after Tomato soup?" */
		leftoverTitle: (items: string[], meal: string) =>
			`${items
				.map((i) => i.toLowerCase())
				.join(' and ')
				.replace(/^./, (c) => c.toUpperCase())} left over after ${meal}?`,
		leftoverText: (recipe: string) => `${recipe} uses that too.`,
		leftoverButton: 'Plan it',
		leftoverDismiss: 'Not now',
		checkOne: (title: string, n: number) => `${title}: check ${n}`,
		checkMany: (n: number) => `Check ${n} ingredients`,
		planned: (title: string, day: string) => `${title} planned on ${day}`,
		plannedFree: (title: string, day: string) => `${title} planned on ${day} (no recipe)`,
		checkNow: 'Check',
		moved: (title: string, day: string) => `${title} moved to ${day}`,
		expiryUseBy: (item: string, day: string) => `${item} until ${day}`,
		expiryBestBefore: (item: string, day: string) => `${item} · best before ${day}`,
		expiryLate: (item: string, day: string, n: number) =>
			`${item} · use by ${day} — ${n === 1 ? '1 day' : `${n} days`} too late`,
		moveTitle: (title: string, day: string) => `${title} to ${day}?`,
		moveText: (item: string, day: string) =>
			`Then the ${item.toLowerCase()} is still good. ${day} is free.`,
		moveButton: 'Move',
		perishables: 'Use by',
		perishablesHint: 'What needs using soon, including what isn’t in a recipe.',
		addPerishable: '+ Product with a date',
		/** the family's free note on the week menu, under "Use by" */
		familyNote: {
			title: 'Notes',
			hint: 'For everyone: what still needs planning, who picks a meal.',
			label: 'Note for the family',
			placeholder: 'E.g. Who picks Friday’s meal?\n- [ ] plan the party',
			by: (name: string | null, when: string) => (name ? `${name}, ${when}` : when),
			toolbar: 'Formatting',
			bold: 'Bold',
			italic: 'Italic',
			list: 'List',
			todo: 'To-do',
			heading: 'Heading'
		},
		useByShort: (day: string) => `use by ${day}`,
		bestBeforeShort: (day: string) => `best before ${day}`,
		expired: 'past its date',
		editPerishable: (name: string) => `${name}: change date`,
		perishableSheet: {
			title: 'Good until',
			product: 'Product',
			search: 'Search or type a product',
			date: (name: string) => `Date for ${name}`,
			save: 'Save',
			usedUp: 'Used up · remove date'
		},
		mealSheet: {
			ingredients: 'Ingredients',
			ingredientsHint: 'Forgot something at the check? Put it on the list here.',
			toList: '+ List',
			onList: 'On the list',
			addToList: (name: string) => `Put ${name} on the list`,
			dates: 'Use-by dates',
			datesHint: 'Optional. Shows which meal needs to come first.',
			dateLabel: (name: string) => `Good until, ${name}`,
			kindLabel: (name: string) => `Kind of date, ${name}`,
			noDate: 'No date',
			setDate: 'Date…',
			moveTo: 'Move to',
			status: 'Status',
			planned: 'Planned',
			recipe: 'Open recipe',
			cook: 'Cook',
			noRecipe: 'No recipe yet. With a recipe you check the ingredients and they go on the list.',
			chooseRecipe: 'Choose recipe',
			makeRecipe: 'Make it a recipe',
			linked: (title: string) => `Recipe ${title} linked`,
			addDate: '+ Product with a date',
			remove: 'Remove from the menu',
			removed: (title: string) => `${title} removed from the menu`,
			addedBy: (name: string) => `Added by ${name}`
		},
		/** a note on a day, apart from its meals */
		dayNote: {
			title: 'Note',
			add: 'Note for this day',
			placeholder: 'E.g. Grandma visits, Christmas party',
			save: 'Save',
			clear: 'Remove note',
			open: (day: string, note: string) => `Note on ${day}: ${note}`
		},
		addSheet: {
			title: 'Add meal',
			search: 'Search for a recipe or type a meal',
			freeText: (title: string) => `+ “${title}” as a meal without a recipe`,
			linkTitle: 'Choose recipe',
			linkSub: (title: string) => `for ${title}`,
			recipes: 'Recipes'
		}
	},

	recipes: {
		title: 'Recipes',
		search: 'Search for a recipe',
		empty: 'No recipes yet. Make one with “New recipe”.',
		noMatch: 'No recipe found.',
		new: 'New recipe',
		count: (n: number) => (n === 1 ? '1 ingredient' : `${n} ingredients`),
		linked: 'shared',
		filters: 'Filters',
		/** the filter button; with n filters on, "Filters · 2" */
		filtersOn: (n: number) => (n ? `Filters · ${n}` : 'Filters'),
		sort: 'Sort',
		sortBy: {
			usual: 'Often picked',
			name: 'Name (A–Z)',
			time: 'Quickest first',
			lastMade: 'Last made',
			stars: 'Most stars'
		},
		neverMade: 'not made yet',
		stars: 'Stars',
		anyStars: 'Any',
		minStars: (n: number) => (n === 5 ? '5 stars' : `At least ${n} ${n === 1 ? 'star' : 'stars'}`),
		/** tiles and the recipe page, for screen readers */
		starsLabel: (n: number) => (n === 1 ? '1 star' : `${n} stars`),
		setStars: (n: number) => (n === 1 ? 'Give 1 star' : `Give ${n} stars`),
		clearStars: 'Clear stars',
		/** the recipe page: what the week menu remembers */
		madeTimes: (n: number) => `made ${n}×`,
		lastMade: (when: string) => `last made ${when}`,
		usualDay: (day: string) => `usually on ${day}`,
		planned: (day: string) => `on the menu: ${day}`,
		/** "Next time": the family's own note on a recipe */
		note: 'Next time',
		noteAdd: 'Note for next time',
		notePlaceholder: 'E.g. less salt, 10 min longer in the oven',
		noteBy: (name: string | null, when: string) => (name ? `${name}, ${when}` : when),
		noteEdit: 'Edit note',
		noteSave: 'Save',
		noteCancel: 'Cancel',
		noteClear: 'Clear',
		noteHint: 'Only for your family, also on a shared recipe.',
		notePrompt: 'Done! Anything to remember for next time?'
	},

	/** large screen (M7) */
	desk: {
		library: 'Recipes & products',
		searchLabel: 'Search recipes and products',
		searchPlaceholder: 'Search or type “milk, bread, eggs”',
		dragHint: 'Drag to a day or to the list · + plans a recipe or puts a product on the list',
		enterHint: 'Enter puts the top product on the list',
		addLines: (n: number) => `Enter puts these ${n} products on the list`,
		addNew: (name: string) => `Enter puts “${name}” on the list as a new product`,
		frequent: 'Often bought',
		products: 'Products',
		tagRecipe: (n: number) => `Recipe · ${n}`,
		tagProduct: 'Product',
		planRecipe: (name: string) => `Put ${name} on the first free day`,
		addItem: (name: string) => `Put ${name} on the list`,
		dropHere: (name: string) => `Drop ${name} here`,
		liveShared: (n: number) => `shared live · ${n}`,
		listEmpty: 'The list is empty. Drag a product here or type on the left.',
		tidy: 'Tidy up products',
		close: 'Close',
		keySearch: 'search',
		keysTitle: 'Keyboard shortcuts',
		keys: [
			['/', 'Search (on Week: recipes & products)'],
			['t', 'Add'],
			['w', 'Week'],
			['l', 'List'],
			['r', 'Recipes'],
			['k', 'Check ingredients'],
			['Esc', 'Close'],
			['?', 'These shortcuts']
		]
	}
} as const;
