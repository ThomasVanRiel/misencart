<!--
	What MiseEnCart is, for people who don't have a family yet: on /welcome and above the form of
	an invitation link. Screenshots live in static/welcome/ (written by `npm run screenshots`).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { t } from '#lib/i18n/index.ts';
	import InstallGuide from './InstallGuide.svelte';

	let { cta }: { cta?: Snippet } = $props();

	const cards = $derived([
		{
			src: '/welcome/list.jpg',
			pos: '0 40%',
			alt: t.welcome.staplesAlt,
			title: t.welcome.staplesTitle,
			text: t.welcome.staplesText
		},
		{
			src: '/welcome/shop.jpg',
			pos: '0 56%',
			alt: t.welcome.shopAlt,
			title: t.welcome.shopTitle,
			text: t.welcome.shopText
		},
		{
			src: '/welcome/recipe-cook.jpg',
			pos: '0 34%',
			alt: t.welcome.recipesAlt,
			title: t.welcome.recipesTitle,
			text: t.welcome.recipesText
		}
	]);
</script>

<div class="welcome">
	<header class="hero">
		<div class="brand">
			<img src="/icons/icon-192.png" alt="" width="40" height="40" />
			<span>{t.appName}</span>
		</div>
		<h1>{t.welcome.title}</h1>
		<p class="lead">{t.welcome.intro}</p>
		{#if cta}{@render cta()}{/if}
	</header>

	<section class="plan" aria-labelledby="welcome-plan">
		<div class="text">
			<span class="badge">{t.welcome.noAi}</span>
			<h2 id="welcome-plan">{t.welcome.planTitle}</h2>
			<ol class="steps">
				{#each t.welcome.steps as [title, text], i (title)}
					<li>
						<span class="n" aria-hidden="true">{i + 1}</span>
						<p><b>{title}</b> {text}</p>
					</li>
				{/each}
			</ol>
		</div>
		<div class="shots">
			<img src="/welcome/week.jpg" alt={t.welcome.weekAlt} loading="lazy" />
			<img src="/welcome/check.jpg" alt={t.welcome.checkAlt} loading="lazy" />
		</div>
	</section>

	<section aria-labelledby="welcome-learn">
		<h2 id="welcome-learn">{t.welcome.learnTitle}</h2>
		<p class="sub">{t.welcome.learnIntro}</p>
		<div class="cards">
			{#each cards as card (card.src)}
				<article class="card">
					<img src={card.src} alt={card.alt} style:object-position={card.pos} loading="lazy" />
					<div>
						<h3>{card.title}</h3>
						<p>{card.text}</p>
					</div>
				</article>
			{/each}
		</div>
	</section>

	<section class="ai" aria-labelledby="welcome-ai">
		<div class="text">
			<span class="badge soft">{t.welcome.aiBadge}</span>
			<h2 id="welcome-ai">{t.welcome.aiTitle}</h2>
			<p>{t.welcome.aiIntro}</p>
			<ul>
				{#each t.welcome.aiPoints as point (point)}<li>{point}</li>{/each}
			</ul>
			<p class="trust">{t.welcome.aiTrust}</p>
		</div>
		<div class="chat" role="group" aria-label={t.welcome.chatLabel}>
			{#each t.welcome.chat as line, i (i)}
				<p class={i % 2 ? 'them' : 'me'}>{line}</p>
			{/each}
		</div>
	</section>

	<InstallGuide />
</div>

<style>
	.welcome {
		max-width: 960px;
		margin: 0 auto;
		padding: 32px var(--gutter) 8px;
		display: flex;
		flex-direction: column;
		gap: 40px;
	}

	.hero {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		font-family: var(--font-heading);
		font-size: 22px;
	}

	.brand img {
		border-radius: 10px;
	}

	h1 {
		font-size: clamp(38px, 9vw, 60px);
		line-height: 1.04;
	}

	h2 {
		font-family: var(--font-heading);
		font-weight: 400;
		font-size: clamp(28px, 6vw, 38px);
		line-height: 1.1;
	}

	h3 {
		margin: 0;
		font-family: var(--font-heading);
		font-weight: 400;
		font-size: 22px;
		line-height: 1.15;
	}

	p {
		margin: 0;
	}

	.lead {
		font-size: 18px;
		line-height: 1.45;
		color: var(--c-muted);
	}

	.sub {
		margin-top: 6px;
		color: var(--c-muted);
	}

	section {
		display: flex;
		flex-direction: column;
	}

	.text {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.badge {
		align-self: flex-start;
		padding: 5px 11px;
		border-radius: 999px;
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.badge.soft {
		background: var(--c-surface);
		color: var(--c-primary-dark);
		border: 1px solid var(--c-primary-border);
	}

	.plan {
		gap: 20px;
	}

	.steps {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.steps li {
		display: flex;
		gap: 14px;
		align-items: baseline;
	}

	.n {
		flex: 0 0 20px;
		font-family: var(--font-heading);
		font-size: 30px;
		color: var(--c-primary);
	}

	.steps p {
		line-height: 1.45;
		color: var(--c-muted);
	}

	.steps b {
		color: var(--c-ink);
		font-weight: 600;
	}

	.shots {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 14px;
	}

	.shots img,
	.card img {
		display: block;
		width: 100%;
		object-fit: cover;
		object-position: top;
		background: var(--c-surface);
		border: 1px solid var(--c-border-strong);
	}

	.shots img {
		aspect-ratio: 3 / 4.4;
		border-radius: 16px;
	}

	.cards {
		margin-top: 16px;
		display: grid;
		gap: 14px;
	}

	.card {
		overflow: hidden;
		border-radius: var(--radius-lg);
		background: var(--c-surface);
		border: 1px solid var(--c-border);
	}

	.card img {
		height: 120px;
		border: 0;
		border-bottom: 1px solid var(--c-border);
	}

	.card div {
		padding: 14px 16px 16px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.card p {
		font-size: 15px;
		line-height: 1.45;
		color: var(--c-muted);
	}

	.ai {
		gap: 20px;
		padding: 22px;
		border-radius: 20px;
		background: var(--c-primary-tint);
		border: 1px solid var(--c-primary-border);
	}

	.ai ul {
		margin: 0;
		padding-left: 20px;
		line-height: 1.6;
	}

	.ai p {
		line-height: 1.45;
		color: var(--c-muted);
	}

	.ai .trust {
		font-size: 14px;
	}

	.chat {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 16px;
		border-radius: 16px;
		background: var(--c-surface);
		border: 1px solid var(--c-border);
	}

	.chat p {
		max-width: 85%;
		padding: 10px 14px;
		font-size: 15px;
		line-height: 1.4;
		color: var(--c-ink);
	}

	.chat .me {
		align-self: flex-end;
		border-radius: 16px 16px 4px 16px;
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
	}

	.chat .them {
		align-self: flex-start;
		border-radius: 16px 16px 16px 4px;
		background: var(--c-primary-tint);
	}

	@media (min-width: 760px) {
		.welcome {
			padding-top: 48px;
			gap: 56px;
		}

		.plan,
		.ai {
			flex-direction: row;
			align-items: center;
			gap: 36px;
		}

		.plan .text,
		.ai .text {
			flex: 1 1 0;
			min-width: 0;
		}

		.shots {
			flex: 0 0 440px;
		}

		.chat {
			flex: 0 0 400px;
		}

		.cards {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
</style>
