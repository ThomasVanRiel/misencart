import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	DATA_DIR: {
		description: 'Directory holding the SQLite database (misencart.db) and backups.',
		schema: (value) => value || './data'
	},
	BACKUP_KEEP: {
		description: 'Daily backups to keep in $DATA_DIR/backups (default 14; 0 turns them off).',
		schema: (value) => {
			if (value === undefined || value === '') return 14;
			const n = Number(value);
			if (!Number.isInteger(n) || n < 0) throw new Error('BACKUP_KEEP must be a whole number ≥ 0');
			return n;
		}
	},
	TRANSLATE_API_URL: {
		description:
			'Optional OpenAI-compatible chat completions URL, used only to translate unknown ingredient names in pasted recipes.',
		schema: (value) => value || undefined
	},
	TRANSLATE_API_KEY: {
		description: 'API key for TRANSLATE_API_URL.',
		schema: (value) => value || undefined
	},
	TRANSLATE_MODEL: {
		description: 'Model name sent to TRANSLATE_API_URL.',
		schema: (value) => value || undefined
	},
	DEFAULT_LANGUAGE: {
		description:
			'UI language for devices that have not picked one in Settings: "auto" (default) follows the browser\'s language, English when it is none of these; or en, nl, fr for everyone.',
		schema: (value) => {
			const v = (value || 'auto').toLowerCase();
			if (!['nl', 'en', 'fr', 'auto'].includes(v))
				throw new Error('DEFAULT_LANGUAGE must be en, nl, fr or auto');
			return v as 'nl' | 'en' | 'fr' | 'auto';
		}
	},
	DEFAULT_ACCENT: {
		description:
			'Accent colour for devices that have not picked one in Settings: green (default), teal, blue, plum or berry.',
		schema: (value) => {
			const v = (value || 'green').toLowerCase();
			if (!['green', 'teal', 'blue', 'plum', 'berry'].includes(v))
				throw new Error('DEFAULT_ACCENT must be green, teal, blue, plum or berry');
			return v as 'green' | 'teal' | 'blue' | 'plum' | 'berry';
		}
	},
	SETUP_CODE: {
		description:
			'Optional fixed setup code for choosing the household PIN on first run. If unset, a random code is printed to the server log.',
		schema: (value) => value || undefined
	}
});
