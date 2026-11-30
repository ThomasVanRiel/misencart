// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {
		interface PageState {
			/** Open bottom sheet; set via shallow routing so the back gesture closes it. */
			sheet?: 'add' | 'entry';
			/** for sheet = 'entry' */
			entryId?: number;
		}
	}
}

export {};
