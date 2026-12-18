import { self } from '$app/service-worker';
import { version } from '$app/env';
import { immutable, assets, prerendered } from '$app/manifest';

const CACHE = `cache-${version}`;

// The whole app is prerendered, so this list is everything it ever loads from its own origin.
// Paths are relative to the base path, which is the worker's scope.
const PRECACHE = [...immutable, ...assets, ...prerendered].map(
	(file) => new URL(file.path, self.registration.scope).pathname
);

self.addEventListener('install', (event) => {
	event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
});

// No skipWaiting/clients.claim: deleting the old cache under a running tab would strand its lazy chunks,
// so a new deploy takes over once every tab of the old one is closed.
self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
	);
});

self.addEventListener('fetch', (event) => {
	const url = new URL(event.request.url);
	if (event.request.method !== 'GET' || url.origin !== self.location.origin || !PRECACHE.includes(url.pathname)) return;

	event.respondWith(
		caches.open(CACHE).then(async (cache) => (await cache.match(url.pathname)) ?? fetch(event.request))
	);
});
