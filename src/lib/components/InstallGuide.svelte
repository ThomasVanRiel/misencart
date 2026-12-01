<!-- How to put the app on the home screen (it is a PWA), for iOS and Android. -->
<script lang="ts">
	import { t } from '#lib/i18n/index.ts';

	const guides = $derived([
		{ title: t.welcome.ios, steps: t.welcome.iosSteps },
		{ title: t.welcome.android, steps: t.welcome.androidSteps }
	]);
</script>

<section class="install" aria-labelledby="install-title">
	<h2 id="install-title">{t.welcome.installTitle}</h2>
	<p class="sub">{t.welcome.installIntro}</p>
	<div class="guides">
		{#each guides as guide (guide.title)}
			<div class="guide">
				<h3>{guide.title}</h3>
				<ol>
					{#each guide.steps as step (step)}<li>{step}</li>{/each}
				</ol>
			</div>
		{/each}
	</div>
</section>

<style>
	.install {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	h2 {
		font-family: var(--font-heading);
		font-weight: 400;
		font-size: clamp(26px, 5.5vw, 34px);
		line-height: 1.1;
	}

	.sub {
		margin: 0;
		line-height: 1.45;
		color: var(--c-muted);
	}

	.guides {
		margin-top: 12px;
		display: grid;
		gap: 14px;
	}

	.guide {
		padding: 16px 18px;
		border-radius: var(--radius-lg);
		background: var(--c-surface);
		border: 1px solid var(--c-border);
	}

	h3 {
		margin: 0 0 8px;
		font-size: 16px;
		font-weight: 600;
	}

	ol {
		margin: 0;
		padding-left: 22px;
		display: flex;
		flex-direction: column;
		gap: 6px;
		line-height: 1.45;
	}

	@media (min-width: 760px) {
		.guides {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
