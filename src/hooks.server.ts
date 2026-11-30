import type { ServerInit } from '@sveltejs/kit/hooks';
import { prepareDb } from '#lib/server/db/index.ts';

export const init: ServerInit = () => {
	prepareDb();
};
