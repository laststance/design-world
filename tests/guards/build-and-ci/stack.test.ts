import { readFileSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

import ts from 'typescript'
import { expect, test } from 'vitest'

import { projectFiles } from '../code/git-files.ts'

/** A release written out in full, `1.2.3`: no range (`^`, `~`, `>=`), no tag (`latest`), no prefix (`workspace:`). */
const EXACT_RELEASE = /^\d+\.\d+\.\d+$/u

/** An address in a page or a file of a variant: from `http` to the first character that ends a link. */
const ADDRESS = /https?:\/\/[^\s)"'<>\]`]+/giu

/** The one repository of Storybook stories that a page may link to: it is a repository, not a hosted Storybook. */
const MUI_STORYBOOK_REPOSITORY = 'https://github.com/laststance/mui-storybook'

test('pins Blume to exactly 2.3.2 and every other dependency to an exact release, with no range, and the installed Blume is 2.3.2', () => {
  // Arrange
  const manifest: {
    dependencies: Record<string, string>
    devDependencies: Record<string, string>
  } = JSON.parse(readFileSync('package.json', 'utf8'))
  const installedBlume: { version: string } = JSON.parse(
    readFileSync('node_modules/blume/package.json', 'utf8'),
  )

  // Act
  const dependenciesWithARange = Object.entries({
    ...manifest.dependencies,
    ...manifest.devDependencies,
  })
    .filter(([, release]) => !EXACT_RELEASE.test(release))
    .map(([name, release]) => `${name}@${release}`)

  // Assert
  expect(manifest.dependencies.blume).toBe('2.3.2')
  expect(installedBlume.version).toBe('2.3.2')
  expect(dependenciesWithARange).toEqual([])
})

test('runs on Blume 2.3.2 with Astro 7 and Tailwind v4, with React, Base UI and Zod, on Node 24 with pnpm and strict TypeScript', () => {
  // Arrange
  const manifest: {
    dependencies: Record<string, string>
    engines: { node: string }
    packageManager: string
  } = JSON.parse(readFileSync('package.json', 'utf8'))
  const installedAstro: { version: string } = JSON.parse(
    readFileSync('node_modules/astro/package.json', 'utf8'),
  )
  // Tailwind is Blume's own dependency, found from where Blume is installed
  const requireFromBlume = createRequire(
    join(realpathSync('node_modules/blume'), 'package.json'),
  )
  const installedTailwind: { version: string } = JSON.parse(
    readFileSync(requireFromBlume.resolve('tailwindcss/package.json'), 'utf8'),
  )
  const tsconfig = ts.readConfigFile('tsconfig.json', (path) =>
    ts.sys.readFile(path),
  )

  // Act
  const { options } = ts.parseJsonConfigFileContent(
    tsconfig.config,
    ts.sys,
    process.cwd(),
  )

  // Assert
  expect(manifest.dependencies.blume).toBe('2.3.2')
  expect(installedAstro.version).toMatch(/^7\./u)
  expect(installedTailwind.version).toMatch(/^4\./u)
  expect(Object.keys(manifest.dependencies)).toEqual(
    expect.arrayContaining(['react', 'react-dom', '@base-ui/react', 'zod']),
  )
  expect(readFileSync('.node-version', 'utf8').trim()).toBe('24')
  expect(manifest.engines.node).toBe('24.x')
  expect(manifest.packageManager).toMatch(/^pnpm@\d+\.\d+\.\d+$/u)
  expect(options.strict).toBe(true)
})

test('has no Storybook: no dependency of Storybook or MUI, no .storybook folder or *.stories file, and no iframe or link to a hosted Storybook in the pages or the variant files', () => {
  // Arrange
  const manifest: {
    dependencies: Record<string, string>
    devDependencies: Record<string, string>
  } = JSON.parse(readFileSync('package.json', 'utf8'))
  const files = projectFiles()
  const writtenFiles = files.filter(
    (file) =>
      /^(?:content|variants)\//u.test(file) && /\.(?:mdx?|json)$/u.test(file),
  )

  // Act
  const storybookDependencies = Object.keys({
    ...manifest.dependencies,
    ...manifest.devDependencies,
  }).filter((name) => /storybook|chromatic|^@mui\//iu.test(name))
  const storybookFiles = files.filter(
    (file) =>
      /\.stories\.[^/]+$/u.test(file) || /(?:^|\/)\.storybook\//u.test(file),
  )
  const filesWithAnIframe = writtenFiles.filter((file) =>
    /<iframe/iu.test(readFileSync(file, 'utf8')),
  )
  const hostedStorybookAddresses = writtenFiles
    .flatMap((file) => [...readFileSync(file, 'utf8').matchAll(ADDRESS)])
    .map((match) => match[0])
    .filter((address) => /storybook|chromatic/iu.test(address))
    .filter((address) => !address.startsWith(MUI_STORYBOOK_REPOSITORY))

  // Assert
  // The pages and the variant files are what the test reads: it must have found some, or it would pass on nothing
  expect(writtenFiles).toContain('content/licence.mdx')
  expect(storybookDependencies).toEqual([])
  expect(storybookFiles).toEqual([])
  expect(filesWithAnIframe).toEqual([])
  expect(hostedStorybookAddresses).toEqual([])
})

test('is not ejected from Blume: no astro.config, no src/ folder and no copy of its components, scripts that call blume, no dependency that an eject adds, and its own parts only through components.ts and an integration in blume.config.ts', () => {
  // Arrange
  const manifest: {
    dependencies: Record<string, string>
    devDependencies: Record<string, string>
    scripts: Record<string, string>
  } = JSON.parse(readFileSync('package.json', 'utf8'))
  const files = projectFiles()
  const registrySource = readFileSync('components.ts', 'utf8')
  const configurationSource = readFileSync('blume.config.ts', 'utf8')

  // Act
  const ejectedAppFiles = files.filter(
    (file) =>
      /^astro\.config\.[cm]?[jt]s$/u.test(file) ||
      file.startsWith('src/') ||
      file.startsWith('components/blume/'),
  )
  // Blume's eject adds Astro and the Tailwind packages as the project's own dependencies
  const ejectDependencies = Object.keys({
    ...manifest.dependencies,
    ...manifest.devDependencies,
  }).filter((name) =>
    /^(?:astro|tailwindcss|@astrojs\/.+|@tailwindcss\/.+)$/u.test(name),
  )

  // Assert
  expect(ejectedAppFiles).toEqual([])
  expect(ejectDependencies).toEqual([])
  expect(manifest.scripts.dev).toMatch(/\bblume dev$/u)
  expect(manifest.scripts.build).toBe('blume build')
  expect(manifest.scripts.preview).toBe('blume preview')
  expect(manifest.scripts.validate).toBe('blume validate --strict')
  expect(registrySource).toContain('export default defineComponents({')
  expect(configurationSource).toMatch(/\bintegrations:\s*\[/u)
})
