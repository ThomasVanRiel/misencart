import { defineConfig } from 'drizzle-kit';

/** The system database (families, invites). Family data uses drizzle.config.ts. */
export default defineConfig({
	schema: './src/lib/server/system/schema.ts',
	out: './drizzle-system',
	dialect: 'sqlite',
	dbCredentials: { url: `${process.env.DATA_DIR || './data'}/system.db` },
	strict: true
});
