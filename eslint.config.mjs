import { fileURLToPath } from 'node:url'

import { includeIgnoreFile } from '@eslint/compat'
import { defineConfig } from 'eslint/config'
import tsPrefixer from 'eslint-config-ts-prefixer'

export default defineConfig([
  // Everything git ignores, ESLint skips without entering it: reference/ (7.6 GB), .gstack/, .claude/, the builds.
  includeIgnoreFile(
    fileURLToPath(new URL('.gitignore', import.meta.url)),
    'Files git ignores',
  ),
  ...tsPrefixer,
  {
    languageOptions: {
      parserOptions: {
        // tsconfig.json covers the TypeScript sources; this file is the only one outside it.
        projectService: { allowDefaultProject: ['eslint.config.mjs'] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    settings: {
      // A module without a file: the integration in blume.config.ts serves the specimen host's registry to Vite for
      // each build, and specimens/specimen-registry.d.ts declares its type.
      'import-x/core-modules': ['virtual:design-world/specimen-registry'],
    },
  },
])
