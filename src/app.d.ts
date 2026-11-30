// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {
		interface Locals {
			session: import('#lib/server/auth/sessions.ts').SessionInfo | null;
		}
		interface PageState {
			/** Open bottom sheet; set via shallow routing so the back gesture closes it. */
			sheet?: 'add' | 'entry' | 'meal' | 'addMeal';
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
