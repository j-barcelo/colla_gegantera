/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  packageManager: 'npm',
  testRunner: 'vitest',
  vitest: {
    configFile: 'app/vite.config.ts',
    dir: 'app',
    related: false,
  },
  mutate: [
    'shared/src/utils/**/*.ts',
    'shared/src/composables/**/*.ts',
    '!shared/src/**/__tests__/**',
    '!shared/src/**/*.spec.ts',
    '!shared/src/**/*.d.ts',
  ],
  ignorePatterns: [
    'backend/**',
    'public/**',
    'web/**',
    'app/android/**',
    'app/ios/**',
    'app/dist/**',
    'app/coverage/**',
    '.engram/**',
    '.codegraph/**',
    '.agents/**',
    'docs/**',
  ],
  coverageAnalysis: 'perTest',
  ignoreStatic: true,
  reporters: ['progress', 'clear-text', 'html'],
  htmlReporter: {
    fileName: 'reports/mutation/index.html',
  },
  tempDirName: '.stryker-tmp',
};
