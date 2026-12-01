/**
 * "Bereiding gestructureerd tonen" (M14), per device like the theme: whether a recipe with a
 * structure opens on "Gestructureerd" instead of "Zoals geschreven".
 */
const KEY = 'misencart:structured';

export function structuredDefault(): boolean {
	try {
		return localStorage.getItem(KEY) === '1';
	} catch {
		return false;
	}
}

export function setStructuredDefault(on: boolean): void {
	try {
		if (on) localStorage.setItem(KEY, '1');
		else localStorage.removeItem(KEY);
	} catch {
		// storage blocked: recipes open as written
	}
}
