/** A text field from form data; files and missing fields become ''. */
export function formString(form: FormData, key: string): string {
	const value = form.get(key);
	return typeof value === 'string' ? value : '';
}
