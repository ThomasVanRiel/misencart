// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {
		interface Locals {
			session: import('#lib/server/auth/sessions.ts').SessionInfo | null;
			/** the signed-in device's family, and its database */
			household: import('#lib/server/system/schema.ts').Household | null;
			db: import('#lib/server/db/client.ts').Db | null;
		}
		interface PageState {
			/** Open bottom sheet; set via shallow routing so the back gesture closes it. */
			sheet?: 'add' | 'entry' | 'meal' | 'addMeal' | 'perishable' | 'product';
			/** for sheet = 'perishable': the product being edited (absent = adding) */
			itemId?: number;
			/** for sheet = 'entry' */
			entryId?: number;
			/** for sheet = 'meal' */
			mealId?: number;
			/** for sheet = 'addMeal': the day ("YYYY-MM-DD") */
			date?: string;
		}
	}
}

export {};
