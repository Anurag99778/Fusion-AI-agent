import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
    testDir: './', // Look for tests everywhere in this folder and subfolders
    testMatch: '**/*.spec.js', // Match any file ending in .spec.js
    timeout: 180000,
    expect: {
        timeout: 30000
    },
    fullyParallel: false,
    retries: 0,
    reporter: 'html',
    use: {
        actionTimeout: 30000,
        trace: 'on-first-retry',
        screenshot: 'on', // Helpful for our POC to see what happened
    },
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'] },
        },
    ],
});
