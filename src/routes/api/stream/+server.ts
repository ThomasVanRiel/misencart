import { forApi } from '#lib/server/auth/api.ts';
import { subscribe } from '#lib/server/bus.ts';
import type { RequestHandler } from './$types';

const PING_MS = 25_000;

/** Server-Sent Events: tells clients something changed so they refresh. */
export const GET: RequestHandler = ({ request, locals }) => {
	const { householdId } = forApi(locals);
	const encoder = new TextEncoder();
	let cleanup = () => {};

	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			const send = (chunk: string) => {
				try {
					controller.enqueue(encoder.encode(chunk));
				} catch {
					cleanup();
				}
			};
			const unsubscribe = subscribe(householdId, (message) => {
				send(`event: change\ndata: ${JSON.stringify(message)}\n\n`);
			});
			const ping = setInterval(() => send(': ping\n\n'), PING_MS);
			cleanup = () => {
				clearInterval(ping);
				unsubscribe();
			};
			request.signal.addEventListener('abort', () => {
				cleanup();
				try {
					controller.close();
				} catch {
					// already closed
				}
			});
			send('retry: 3000\n\n');
		},
		cancel() {
			cleanup();
		}
	});

	return new Response(stream, {
		headers: {
			'content-type': 'text/event-stream',
			'cache-control': 'no-cache, no-transform',
			'x-accel-buffering': 'no'
		}
	});
};
