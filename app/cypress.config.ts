import { defineConfig } from 'cypress';

export default defineConfig({
  e2e: {
    supportFile: 'tests/E2E/support/e2e.{js,jsx,ts,tsx}',
    specPattern: 'tests/E2E/specs/**/*.cy.{js,jsx,ts,tsx}',
    videosFolder: 'tests/E2E/videos',
    screenshotsFolder: 'tests/E2E/screenshots',
    baseUrl: 'http://localhost:8000/app/',
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    setupNodeEvents(on, config) {
      // implement node event listeners here
    },
  },
});
