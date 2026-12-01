<!--
	The gingham band at the top of the main screens: a checked strip with a scalloped edge,
	like the hem of a tablecloth. Pure decoration; colours follow the theme.
-->
<div class="gingham" aria-hidden="true"></div>

<style>
	.gingham {
		position: relative;
		z-index: 1;
		height: 12px;
		background-color: var(--c-gingham);
		background-image:
			linear-gradient(90deg, var(--c-gingham-check) 50%, transparent 50%),
			linear-gradient(var(--c-gingham-check) 50%, transparent 50%);
		background-size: 12px 12px;
	}

	/* the scalloped hem */
	.gingham::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 6px;
		background: radial-gradient(circle at 6px 0, var(--c-gingham) 6px, transparent 6.5px) 0 0 / 12px
			6px repeat-x;
	}
</style>
