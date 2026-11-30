import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	DATA_DIR: {
		description: 'Directory holding the SQLite database (misencart.db) and backups.',
		schema: (value) => value || './data'
	},
	SETUP_CODE: {
		description:
			'Optional fixed setup code for choosing the household PIN on first run. If unset, a random code is printed to the server log.',
		schema: (value) => value || undefined
	}
});
