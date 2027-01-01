import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vitest/config'

// Unit tests live beside what they test, and the guard tests, which read the whole project, in tests/guards/. Each
// pattern names its folder, so the runner never walks the whole project: reference/ holds 7.6 GB of screenshots. The
// rest of tests/ belongs to Playwright.
export default defineConfig({
  test: {
    include: [
      'tests/guards/**/*.test.ts',
      'content/**/*.test.ts',
      'lib/**/*.test.ts',
      'components/**/*.test.ts',
      'features/**/*.test.{ts,tsx}',
      'specimens/**/*.test.{ts,tsx}',
      'scripts/**/*.test.ts',
    ],
    // Each test process parses a document with js-yaml before V8's coverage starts, so that the parse of every page's
    // frontmatter in a read of the catalog runs without block counts that no report reads (frontmatter-parser-warm-up.ts)
    execArgv: [
      '--import',
      fileURLToPath(
        new URL(
          './tests/guards/build-and-ci/frontmatter-parser-warm-up.ts',
          import.meta.url,
        ),
      ),
    ],
    coverage: {
      provider: 'v8',
      // coverage/coverage-final.json is the file `pnpm health` scores CRAP from.
      reporter: ['json', 'text-summary'],
      reportsDirectory: 'coverage',
      include: [
        'lib/**/*.ts',
        'components/**/*.ts',
        'features/**/*.{ts,tsx}',
        'specimens/**/*.{ts,tsx}',
        'scripts/**/*.ts',
      ],
      exclude: ['**/*.test.{ts,tsx}'],
    },
  },
  // Watch mode only (`vitest run` starts no watcher): keep it out of the private and generated folders.
  server: {
    watch: {
      ignored: [
        '**/reference/**',
        '**/.gstack/**',
        '**/.claude/**',
        '**/dist/**',
        '**/.blume/**',
        '**/.blume-review/**',
      ],
    },
  },
})
