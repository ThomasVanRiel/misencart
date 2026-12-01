import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
	testDir: 'e2e',
	globalSetup: './e2e/global-setup.ts',
	testMatch: '**/*.e2e.ts',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? 'github' : 'list',
	use: {
		baseURL: `http://localhost:${PORT}`,
		trace: 'retain-on-failure',
		// the tests read the Dutch UI; without this the browser would ask for English
		locale: 'nl-BE',
		storageState: 'test-results/.auth/state.json'
	},
	projects: [
		{
			// Mobile first: 390×844 phone viewport with touch.
			name: 'phone',
			use: {
				...devices['Desktop Chrome'],
				viewport: { width: 390, height: 844 },
				deviceScaleFactor: 3,
				isMobile: true,
				hasTouch: true
			}
		}
	],
	webServer: {
		command: 'rm -rf test-results/e2e-data && npm run build && node build',
		port: PORT,
		reuseExistingServer: !process.env.CI,
		env: {
			SETUP_CODE: 'E2ETEST1',
			PORT: String(PORT),
			DATA_DIR: 'test-results/e2e-data',
			ORIGIN: `http://localhost:${PORT}`
		}
	}
});
