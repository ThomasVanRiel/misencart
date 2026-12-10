// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {
		interface Locals {
			/** the device's UI language (hooks.server.ts) */
			locale: import('#lib/i18n/index.ts').Locale;
			session: import('#lib/server/auth/sessions.ts').SessionInfo | null;
			/** the signed-in device's family, and its database */
			household: import('#lib/server/system/schema.ts').Household | null;
			db: import('#lib/server/db/client.ts').Db | null;
			/** on the token endpoints only (/mcp, /api/add, /api/summary, /api/watch/*): the API token */
			apiToken: import('#lib/server/auth/tokens.ts').TokenInfo | null;
		}
		interface PageState {
			/** Open bottom sheet; set via shallow routing so the back gesture closes it. */
			sheet?:
				| 'add'
				| 'entry'
				| 'meal'
				| 'addMeal'
				| 'perishable'
				| 'product'
				| 'check'
				| 'keys'
				/** shop mode: which shop */
				| 'shop'
				/** recipe viewer: pick a day to put it on the menu */
				| 'planDay';
			/** for sheet = 'perishable': the product being edited (absent = adding) */
			itemId?: number;
			/** for sheet = 'perishable': dating a product for this meal */
			forMeal?: number;
			/** for sheet = 'addMeal': choosing the recipe for this free-text meal */
			linkMeal?: number;
			/** for sheet = 'entry' */
			entryId?: number;
			/** for sheet = 'meal' */
			mealId?: number;
			/** for sheet = 'addMeal': the day ("YYYY-MM-DD") */
			date?: string;
			/** recipe page: the editor is open over the viewer (back closes it) */
			editing?: boolean;
			/** for sheet = 'check' (large screen side panel): the /check page's data */
			check?: {
				listId: number;
				check: import('#lib/server/recipes/check.ts').CheckView;
			};
		}
	}
}

export {};
