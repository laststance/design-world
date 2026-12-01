import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { expect, onTestFinished, test } from 'vitest'

import {
  sourcesLeftOutOfStyles,
  withSourcesLeftOut,
} from './specimen-styles.ts'

/**
 * Writes a project whose `specimens/` holds the specimen route's files, every registered specimen, the helpers only
 * some of them name (as Push and Inline name PanelParts), a test file and the registry, and removes it once the test
 * is done.
 *
 * @returns The project's folder.
 */
function writeSpecimensProject(): string {
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-styles-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true, force: true })
  })
  const files: Readonly<Record<string, string>> = {
    'SpecimenHost.tsx': "import { connect } from './frame-bridge.ts'\n",
    'frame-bridge.ts': 'export const connect = () => {}\n',
    'SpecimenDocument.astro': "---\nimport 'blume:examples-theme'\n---\n",
    'specimen-pages.ts': 'export const PAGES = []\n',
    'registry.ts': 'export const SPECIMEN_FILES = {}\n',
    'drawer/Overlay.tsx':
      "import { AppScreen } from '../shared/AppScreen.tsx'\nimport type { State } from '../../lib/states.ts'\n",
    'drawer/Push.tsx':
      "import {\n  PanelDetails,\n} from './PanelParts.tsx'\nimport { AppScreen } from '../shared/AppScreen.tsx'\n",
    'drawer/Inline.tsx': "import { PanelDetails } from './PanelParts.tsx'\n",
    'drawer/PanelParts.tsx':
      "export { FileDetails } from '../shared/FileDetails.tsx'\n",
    'drawer/Push.test.tsx': "import Push from './Push.tsx'\n",
    'modal/Confirmation.tsx':
      "import { AppScreen } from '../shared/AppScreen.tsx'\n",
    'shared/AppScreen.tsx': 'export const AppScreen = () => null\n',
    'shared/FileDetails.tsx': 'export const FileDetails = () => null\n',
  }
  // Each file in its folder under specimens/
  for (const [path, text] of Object.entries(files)) {
    const file = join(projectRoot, 'specimens', path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, text)
  }
  return projectRoot
}

test('a build that shows no variant with a specimen leaves every file of specimens/ out of its styles, beside the tests, the scripts and the test files', () => {
  // Arrange
  const projectRoot = writeSpecimensProject()
  const specimens = join(projectRoot, 'specimens')

  // Act
  const leftOut = [[], ['card--unknown']].map((shownVariantIds) =>
    sourcesLeftOutOfStyles(projectRoot, shownVariantIds),
  )

  // Assert
  const expected = [
    join(projectRoot, 'tests'),
    join(projectRoot, 'scripts'),
    join(projectRoot, '**/*.test.{ts,tsx}'),
    join(specimens, 'SpecimenDocument.astro'),
    join(specimens, 'SpecimenHost.tsx'),
    join(specimens, 'drawer/Inline.tsx'),
    join(specimens, 'drawer/Overlay.tsx'),
    join(specimens, 'drawer/PanelParts.tsx'),
    join(specimens, 'drawer/Push.test.tsx'),
    join(specimens, 'drawer/Push.tsx'),
    join(specimens, 'frame-bridge.ts'),
    join(specimens, 'modal/Confirmation.tsx'),
    join(specimens, 'registry.ts'),
    join(specimens, 'shared/AppScreen.tsx'),
    join(specimens, 'shared/FileDetails.tsx'),
    join(specimens, 'specimen-pages.ts'),
  ]
  expect(leftOut).toEqual([expected, expected])
})

test('a build that shows Overlay alone keeps its specimen, the route and what they name in its styles, and leaves out the helpers only Push and Inline name', () => {
  // Arrange
  const projectRoot = writeSpecimensProject()
  const specimens = join(projectRoot, 'specimens')

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, ['drawer--overlay'])

  // Assert
  expect(leftOut).toEqual([
    join(projectRoot, 'tests'),
    join(projectRoot, 'scripts'),
    join(projectRoot, '**/*.test.{ts,tsx}'),
    join(specimens, 'drawer/Inline.tsx'),
    join(specimens, 'drawer/PanelParts.tsx'),
    join(specimens, 'drawer/Push.test.tsx'),
    join(specimens, 'drawer/Push.tsx'),
    join(specimens, 'modal/Confirmation.tsx'),
    join(specimens, 'registry.ts'),
    join(specimens, 'shared/FileDetails.tsx'),
  ])
})

test('a build that shows Push keeps the helpers it names, and the ones they name, in its styles', () => {
  // Arrange
  const projectRoot = writeSpecimensProject()
  const specimens = join(projectRoot, 'specimens')

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, ['drawer--push'])

  // Assert
  expect(leftOut).toEqual([
    join(projectRoot, 'tests'),
    join(projectRoot, 'scripts'),
    join(projectRoot, '**/*.test.{ts,tsx}'),
    join(specimens, 'drawer/Inline.tsx'),
    join(specimens, 'drawer/Overlay.tsx'),
    join(specimens, 'drawer/Push.test.tsx'),
    join(specimens, 'modal/Confirmation.tsx'),
    join(specimens, 'registry.ts'),
  ])
})

test('the review build, which shows every variant, keeps every specimen and helper in its styles and leaves out only what no page runs', () => {
  // Arrange
  const projectRoot = writeSpecimensProject()
  const specimens = join(projectRoot, 'specimens')

  // Act
  const leftOut = sourcesLeftOutOfStyles(projectRoot, [
    'drawer--overlay',
    'drawer--push',
    'drawer--inline',
    'modal--confirm',
  ])

  // Assert
  expect(leftOut).toEqual([
    join(projectRoot, 'tests'),
    join(projectRoot, 'scripts'),
    join(projectRoot, '**/*.test.{ts,tsx}'),
    join(specimens, 'drawer/Push.test.tsx'),
    join(specimens, 'registry.ts'),
  ])
})

test('a style sheet Tailwind reads gets an @source not line for each path the build leaves out, after its own lines', () => {
  // Arrange
  const stylesheet =
    '@import "tailwindcss";\n@source "/project/**/*.{astro,ts,tsx}";\n'

  // Act
  const withLines = withSourcesLeftOut(stylesheet, [
    '/project/tests',
    '/project/specimens/drawer/Push.tsx',
  ])

  // Assert
  expect(withLines).toBe(
    '@import "tailwindcss";\n@source "/project/**/*.{astro,ts,tsx}";\n@source not "/project/tests";\n@source not "/project/specimens/drawer/Push.tsx";\n',
  )
})
