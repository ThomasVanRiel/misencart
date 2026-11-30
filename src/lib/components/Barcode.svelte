<!-- A scannable code as SVG: Code 128, EAN-13 or QR. Black on white with a quiet zone. -->
<script lang="ts">
	import qrcode from 'qrcode-generator';
	import { code128, ean13 } from '#lib/barcode.ts';
	import type { CardFormat } from '#lib/cards.ts';

	interface Props {
		code: string;
		format: CardFormat;
		label: string;
	}

	let { code, format, label }: Props = $props();

	const QUIET = 10;
	const linear = $derived.by(() => {
		if (format === 'qr') return null;
		try {
			const runs = format === 'ean13' ? ean13(code) : code128(code);
			const bars: { x: number; w: number }[] = [];
			let x = QUIET;
			runs.forEach((w, i) => {
				if (i % 2 === 0) bars.push({ x, w });
				x += w;
			});
			return { bars, width: x + QUIET };
		} catch {
			return null;
		}
	});

	const qr = $derived.by(() => {
		if (format !== 'qr') return null;
		const q = qrcode(0, 'M');
		q.addData(code);
		q.make();
		const n = q.getModuleCount();
		let path = '';
		for (let r = 0; r < n; r++) {
			for (let c = 0; c < n; c++) if (q.isDark(r, c)) path += `M${c + 4} ${r + 4}h1v1h-1z`;
		}
		return { path, size: n + 8 };
	});
</script>

{#if linear}
	<svg
		class="linear"
		viewBox="0 0 {linear.width} 60"
		preserveAspectRatio="none"
		role="img"
		aria-label={label}
	>
		<rect width={linear.width} height="60" fill="#fff" />
		{#each linear.bars as bar, i (i)}
			<rect x={bar.x} y="0" width={bar.w} height="60" fill="#000" />
		{/each}
	</svg>
{:else if qr}
	<svg
		class="qr"
		viewBox="0 0 {qr.size} {qr.size}"
		role="img"
		aria-label={label}
		shape-rendering="crispEdges"
	>
		<rect width={qr.size} height={qr.size} fill="#fff" />
		<path d={qr.path} fill="#000" />
	</svg>
{/if}

<style>
	svg {
		display: block;
		width: 100%;
		background: #fff;
	}

	.linear {
		height: 110px;
	}

	.qr {
		max-width: 240px;
		margin: 0 auto;
		aspect-ratio: 1;
	}
</style>
