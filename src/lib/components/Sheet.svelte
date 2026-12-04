<!--
	Bottom sheet on top of a native modal <dialog> (focus trap, Escape, inert background).
	The caller owns `open`; Escape, a tap on the scrim, dragging the sheet down, and the parent's
	close buttons call `onclose`.
	Pair with shallow routing (pushState) so the back gesture closes the top sheet first.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { keyboardOpen } from '#lib/client/keyboard.ts';

	interface Props {
		open: boolean;
		onclose: () => void;
		/** id of the element that names the sheet (usually its h1) */
		labelledby: string;
		/** full: nearly full height (add sheet); compact: fits its content */
		size?: 'full' | 'compact';
		children: Snippet;
	}

	let { open, onclose, labelledby, size = 'full', children }: Props = $props();
	let dialog: HTMLDialogElement | undefined = $state();

	$effect(() => {
		if (!dialog) return;
		if (open && !dialog.open) dialog.showModal();
		if (!open && dialog.open) dialog.close();
	});

	function oncancel(event: Event) {
		// Escape: let the owner close (keeps history in sync) instead of the browser.
		event.preventDefault();
		onclose();
	}

	function onclick(event: MouseEvent) {
		// The sheet body covers the dialog box, so a click on the dialog itself is the scrim.
		if (event.target === dialog) onclose();
	}

	// Drag down to close. A drag starts anywhere on the sheet while nothing under the finger is
	// scrolled and the on-screen keyboard is closed (then only the handle drags); once it pulls down we own the gesture, which also stops the browser's
	// pull-to-refresh (Firefox) and the scroll chaining to the page behind the dialog.
	const CLOSE_DISTANCE = 120; // px pulled down
	const CLOSE_VELOCITY = 0.6; // px/ms flick
	let body: HTMLDivElement | undefined = $state();
	let offset = $state(0);
	let settling = $state(false);
	let gesture: {
		id: number;
		y0: number;
		x0: number;
		y: number;
		t: number;
		v: number;
		active: boolean;
	} | null = null;

	/** Whether anything between the target and the sheet body is scrolled away from its top. */
	function scrolled(target: EventTarget | null): boolean {
		for (let el = target as Element | null; el && el !== dialog; el = el.parentElement) {
			if (el.scrollTop > 0) return true;
		}
		return false;
	}

	function draggable(target: EventTarget | null): boolean {
		const el = target as Element | null;
		// Leave text fields (caret, selection) and range inputs alone; the handle always drags.
		if (el?.closest('.handle')) return true;
		if (el?.closest('input, textarea, select, [contenteditable]')) return false;
		// With the keyboard up, a pull down means "show me what's above" (iOS scrolls the page
		// to the field), not "close": only the handle closes then.
		if (keyboardOpen()) return false;
		return !scrolled(target);
	}

	function ontouchstart(event: TouchEvent) {
		if (gesture || event.touches.length !== 1 || !draggable(event.target)) return;
		const t = event.touches[0];
		gesture = {
			id: t.identifier,
			y0: t.clientY,
			x0: t.clientX,
			y: t.clientY,
			t: event.timeStamp,
			v: 0,
			active: false
		};
	}

	function ontouchmove(event: TouchEvent) {
		if (!gesture) return;
		const t = [...event.changedTouches].find((c) => c.identifier === gesture!.id);
		if (!t) return;
		const dy = t.clientY - gesture.y0;
		if (!gesture.active) {
			// Decide once: a downward, mostly vertical pull becomes a drag; anything else scrolls.
			if (Math.abs(dy) < 6 && Math.abs(t.clientX - gesture.x0) < 6) return;
			if (dy <= 0 || Math.abs(t.clientX - gesture.x0) > dy) {
				gesture = null;
				return;
			}
			gesture.active = true;
		}
		event.preventDefault();
		const dt = Math.max(1, event.timeStamp - gesture.t);
		gesture.v = (t.clientY - gesture.y) / dt;
		gesture.y = t.clientY;
		gesture.t = event.timeStamp;
		offset = Math.max(0, dy);
	}

	function ontouchend() {
		if (!gesture) return;
		const { active, v } = gesture;
		gesture = null;
		if (active) release(v);
	}

	// Mouse: drag by the handle only (a desk browser has no pull-to-refresh to fight).
	function onhandlepointerdown(event: PointerEvent) {
		if (event.pointerType !== 'mouse' || event.button !== 0) return;
		(event.currentTarget as Element).setPointerCapture(event.pointerId);
		gesture = {
			id: event.pointerId,
			y0: event.clientY,
			x0: event.clientX,
			y: event.clientY,
			t: event.timeStamp,
			v: 0,
			active: true
		};
	}

	function onhandlepointermove(event: PointerEvent) {
		if (!gesture || gesture.id !== event.pointerId || event.pointerType !== 'mouse') return;
		const dt = Math.max(1, event.timeStamp - gesture.t);
		gesture.v = (event.clientY - gesture.y) / dt;
		gesture.y = event.clientY;
		gesture.t = event.timeStamp;
		offset = Math.max(0, event.clientY - gesture.y0);
	}

	function onhandlepointerup(event: PointerEvent) {
		if (event.pointerType !== 'mouse') return;
		ontouchend();
	}

	function release(velocity: number) {
		settling = true;
		if (offset > CLOSE_DISTANCE || velocity > CLOSE_VELOCITY) {
			offset = dialog?.offsetHeight ?? window.innerHeight;
			setTimeout(onclose, 180);
		} else {
			offset = 0;
		}
	}

	// Every open starts from rest, however the last one ended.
	$effect(() => {
		if (!open) {
			offset = 0;
			settling = false;
			gesture = null;
		}
	});

	// Touch listeners must be non-passive to cancel the browser's own gesture.
	$effect(() => {
		const el = body;
		if (!el) return;
		el.addEventListener('touchstart', ontouchstart, { passive: true });
		el.addEventListener('touchmove', ontouchmove, { passive: false });
		el.addEventListener('touchend', ontouchend);
		el.addEventListener('touchcancel', ontouchend);
		return () => {
			el.removeEventListener('touchstart', ontouchstart);
			el.removeEventListener('touchmove', ontouchmove);
			el.removeEventListener('touchend', ontouchend);
			el.removeEventListener('touchcancel', ontouchend);
		};
	});
</script>

<dialog
	bind:this={dialog}
	class:compact={size === 'compact'}
	aria-labelledby={labelledby}
	{oncancel}
	{onclick}
	class:settling
	style:transform={offset ? `translateY(${offset}px)` : undefined}
	ontransitionend={() => (settling = false)}
>
	<div class="body" bind:this={body}>
		<div
			class="handle"
			aria-hidden="true"
			onpointerdown={onhandlepointerdown}
			onpointermove={onhandlepointermove}
			onpointerup={onhandlepointerup}
			onpointercancel={onhandlepointerup}
		></div>
		{@render children()}
	</div>
</dialog>

<style>
	/*
	 * Sized to what the on-screen keyboard leaves visible (--vv-*, client/keyboard.ts) and lifted
	 * above it; without a keyboard the variables are unset and the sheet fills the screen.
	 */
	dialog {
		position: fixed;
		inset: auto 0 var(--vv-bottom, 0px) 0;
		width: 100%;
		max-width: 560px;
		height: calc(var(--vv-height, 100dvh) - 40px);
		max-height: none;
		margin: 0 auto;
		padding: 0;
		border: 0;
		border-radius: var(--radius-sheet) var(--radius-sheet) 0 0;
		background: var(--c-ground);
		color: var(--c-ink);
	}

	dialog.compact {
		height: auto;
		max-height: calc(var(--vv-height, 100dvh) - 40px);
	}

	dialog[open] {
		animation: slide-up 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}

	dialog.settling {
		transition: transform 180ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}

	/* No pull-to-refresh or scroll chaining behind an open sheet. */
	:global(html:has(dialog[open])) {
		overscroll-behavior: none;
	}

	dialog::backdrop {
		background: var(--c-scrim);
	}

	.body {
		display: flex;
		flex-direction: column;
		height: 100%;
		max-height: calc(var(--vv-height, 100dvh) - 40px);
		overflow-y: auto;
		overscroll-behavior: contain;
		/* above the keyboard the home-indicator inset is already covered */
		padding-bottom: max(0px, calc(var(--safe-bottom) - var(--vv-bottom, 0px)));
	}

	/* The bar is 40×5; the grab area around it is wider and taller. */
	.handle {
		flex: none;
		align-self: center;
		position: relative;
		width: 40px;
		height: 5px;
		margin-top: 8px;
		border-radius: 3px;
		background: var(--c-handle);
		cursor: grab;
		touch-action: none;
	}

	.handle::after {
		content: '';
		position: absolute;
		inset: -10px -40px;
	}

	@keyframes slide-up {
		from {
			transform: translateY(100%);
		}
	}
</style>
