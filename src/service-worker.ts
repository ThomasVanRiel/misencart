/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
/**
 * App shell caching so the app opens with bad signal (shop mode especially):
 * - build files and static assets: cache first (they're versioned);
 * - pages and their data: network first, falling back to the last good copy.
 * Changes made offline are queued by the page itself (IndexedDB outbox), not here.
 */
import { assets, immutable } from '$app/manifest';
import { version } from '$app/env';
import { self } from '$app/service-worker';
import { canonicalPath } from '#lib/paths.ts';

const SHELL = `shell-${version}`;
const PAGES = 'pages-v1';
const PRECACHE = [...immutable, ...assets].map((f) => f.path);

/** Never cached: live data, writes, and the sign-in flow. */
const NETWORK_ONLY = /^\/(api|login|setup|who|health)(\/|$)/;

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(SHELL)
			.then((cache) => cache.addAll(PRECACHE))
			.then(() => self.skipWaiting())
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(keys.filter((k) => k !== SHELL && k !== PAGES).map((k) => caches.delete(k)))
			)
			.then(() => self.clients.claim())
	);
});

async function networkFirst(request: Request): Promise<Response> {
	const cache = await caches.open(PAGES);
	try {
		const response = await fetch(request);
		// Only keep real pages: not errors, not redirects to /login.
		if (response.ok && !response.redirected && response.type === 'basic') {
			void cache.put(request, response.clone());
		}
		return response;
	} catch (err) {
		const cached =
			(await cache.match(request)) ??
			// any page shell will do for a navigation: the app takes over from there
			(request.mode === 'navigate' ? await cache.match('/') : undefined);
		if (cached) return cached;
		throw err;
	}
}

self.addEventListener('fetch', (event) => {
	const { request } = event;
	if (request.method !== 'GET') return;
	const url = new URL(request.url);
	if (url.origin !== self.location.origin || NETWORK_ONLY.test(canonicalPath(url.pathname))) return;

	if (PRECACHE.includes(url.pathname)) {
		event.respondWith(
			caches.open(SHELL).then(async (cache) => (await cache.match(url.pathname)) ?? fetch(request))
		);
		return;
	}

	if (request.mode === 'navigate' || url.pathname.endsWith('/__data.json')) {
		event.respondWith(networkFirst(request));
	}
});

/** Signing out clears cached pages (they contain the household's list). */
self.addEventListener('message', (event) => {
	if ((event.data as { type?: string } | null)?.type === 'clear-pages') {
		event.waitUntil(caches.delete(PAGES));
	}
});
