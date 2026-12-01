/**
 * Planning a recipe from its page (the family's or a shared one): the same two ways, so both
 * pages behave alike.
 */
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { sync } from '#lib/client/sync.svelte.ts';
import { toasts } from '#lib/client/toast.svelte.ts';
import { nl } from '#lib/i18n/nl.ts';
import { newMutationId } from '#lib/mutations.ts';
import { dayLong, type IsoDate } from '#lib/week.ts';

/**
 * "Op de lijst zetten": a one-off meal, checked right away. Nakijken gets ?undo=<meal>, so
 * going back from there takes the meal off again.
 */
export async function planAndCheck(recipeId: number): Promise<void> {
	const [result] = await sync.send({ id: newMutationId(), type: 'plan_meal', recipeId });
	if (result?.ok && 'mealId' in result.result) {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved route + query string
		await goto(`${resolve('/check')}?undo=${result.result.mealId}`);
	} else toasts.show(nl.common.failed);
}

/** "Op het menu zetten": on the week for a day; its ingredients wait on Nakijken. */
export async function planOnDay(
	recipe: { id: number; name: string; hasIngredients: boolean },
	date: IsoDate
): Promise<void> {
	const [result] = await sync.send({
		id: newMutationId(),
		type: 'plan_meal',
		recipeId: recipe.id,
		date
	});
	if (!result?.ok) {
		toasts.show(nl.common.failed);
		return;
	}
	const message = nl.week.planned(recipe.name, dayLong(date));
	if (recipe.hasIngredients)
		toasts.show(message, { label: nl.week.checkNow, run: () => void goto(resolve('/check')) });
	else toasts.show(message);
}
