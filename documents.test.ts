import { existsSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'
import { parse } from 'yaml'

import playwrightConfig from './playwright.config.ts'

/**
 * Reads a document with every run of white space turned into one space, so that a sentence the document wraps over
 * several lines is read as one.
 *
 * @param path - The document's path from the project's root.
 * @returns The document's text on one line.
 */
function readOnOneLine(path: string): string {
  return readFileSync(path, 'utf8').replace(/\s+/gu, ' ')
}

test('has the README give the commands to install, run and build the site, the versions of Node and pnpm, and the address of the dev server, each as the project has it', () => {
  // Arrange
  const readme = readFileSync('README.md', 'utf8')
  const readmeOnOneLine = readOnOneLine('README.md')
  const manifest: { packageManager: string; scripts: Record<string, string> } =
    JSON.parse(readFileSync('package.json', 'utf8'))
  const nodeMajor = readFileSync('.node-version', 'utf8').trim()
  const pnpmRelease = manifest.packageManager.replace('pnpm@', '')

  // Act
  const commandLines = readme
    .split('\n')
    .filter((line) => /^pnpm (?:install|dev|build)\s/u.test(line))

  // Assert
  expect(commandLines).toEqual([
    'pnpm install          # install the pinned dependencies',
    'pnpm dev              # serve the site with hot reload at http://localhost:4321, drafts shown',
    'pnpm build            # the production build: dist/, drafts left out',
  ])
  expect(manifest.scripts.dev).toBe('DESIGN_WORLD_SHOW_DRAFTS=1 blume dev')
  expect(manifest.scripts.build).toBe('blume build')
  expect(readmeOnOneLine).toContain(
    `You need Node.js ${nodeMajor} (\`.node-version\`) and pnpm ${pnpmRelease} (the \`packageManager\` field of \`package.json\`).`,
  )
})

test('has README and CLAUDE.md name the address of a preview run by hand (http://localhost:4321) and say that only the test suite adds --host 127.0.0.1 and its own ports, which are the ports the suite uses', () => {
  // Arrange
  const readme = readFileSync('README.md', 'utf8')
  const readmeOnOneLine = readOnOneLine('README.md')
  const claudeOnOneLine = readOnOneLine('CLAUDE.md')
  const manifest: { scripts: Record<string, string> } = JSON.parse(
    readFileSync('package.json', 'utf8'),
  )
  // Playwright takes one server or a list of them
  const suiteServers = [playwrightConfig.webServer ?? []].flat()
  const suiteCommands = suiteServers.map((server) => server.command)

  // Act
  const previewLines = readme
    .split('\n')
    .filter((line) => /^pnpm preview(?::review)?\s/u.test(line))

  // Assert
  expect(previewLines).toEqual([
    'pnpm preview          # serve the production build at http://localhost:4321',
    'pnpm preview:review   # serve the review build at http://localhost:4321 (it stops where the port is taken)',
  ])
  expect(readmeOnOneLine).toContain(
    'Only the test suite adds `--host 127.0.0.1` and a port of its own to them (8821 for the production build, 8822 for the review build).',
  )
  expect(claudeOnOneLine).toContain(
    'run by hand, each serves at http://localhost:4321, which answers on `localhost` and not on `127.0.0.1`',
  )
  expect(claudeOnOneLine).toContain(
    'the suite adds `--host 127.0.0.1 --port <port>` to `pnpm preview` and `pnpm preview:review`',
  )
  // The scripts carry no host and no port, so that a run by hand takes the default address
  expect(manifest.scripts.preview).toBe('blume preview')
  expect(manifest.scripts['preview:review']).toBe(
    'astro preview --root .blume-review --ignore-lock',
  )
  expect(suiteCommands).toEqual([
    'pnpm preview --host 127.0.0.1 --port 8821',
    'pnpm preview:review --host 127.0.0.1 --port 8822',
  ])
})

test("has CLAUDE.md say that Blume globs the whole project root on every build, reference/ included, and that the patch of Blume in scripts/patches/ keeps reference/ out, as pnpm-workspace.yaml's patchedDependencies has it", () => {
  // Arrange
  const claudeItems = readFileSync('CLAUDE.md', 'utf8').split('\n- ')
  const workspace: { patchedDependencies: Record<string, string> } = parse(
    readFileSync('pnpm-workspace.yaml', 'utf8'),
  )

  // Act
  const globItem = (
    claudeItems.find((item) => item.includes('Blume globs the project root')) ??
    ''
  ).replace(/\s+/gu, ' ')
  const patchPath = workspace.patchedDependencies['blume@2.2.7']

  // Assert
  expect(globItem).toContain(
    'On every build Blume globs the project root for `*.tsx`, `*.jsx`, `*.md` and `*.mdx` (to detect React and math) and no setting of its own excludes a folder: `scripts/patches/` patches it to leave `reference/` out (`patchedDependencies` in `pnpm-workspace.yaml`).',
  )
  expect(globItem).toContain(
    '`tests/production/published.spec.ts` fails without it',
  )
  expect(patchPath).toBe('scripts/patches/blume@2.2.7.patch')
  expect(existsSync('scripts/patches/blume@2.2.7.patch')).toBe(true)
  expect(existsSync('tests/production/published.spec.ts')).toBe(true)
})
