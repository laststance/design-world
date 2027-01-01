import { existsSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'
import { parse } from 'yaml'

import playwrightConfig from '../../../playwright.config.ts'
import { sourcesLeftOutOfStyles } from '../../../specimens/specimen-styles.ts'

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
    'pnpm dev              # serve the site with hot reload at http://localhost:4321',
    'pnpm build            # the build: dist/, everything written is published',
  ])
  expect(manifest.scripts.dev).toBe('blume dev')
  expect(manifest.scripts.build).toBe('blume build')
  expect(readmeOnOneLine).toContain(
    `You need Node.js ${nodeMajor} (\`.node-version\`) and pnpm ${pnpmRelease} (the \`packageManager\` field of \`package.json\`).`,
  )
})

test('has README and CLAUDE.md name the address of a preview run by hand (http://localhost:4321) and say that only the test suite adds --host 127.0.0.1 and its own port, which is the port the suite uses', () => {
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
    .filter((line) => /^pnpm preview\s/u.test(line))

  // Assert
  expect(previewLines).toEqual([
    'pnpm preview          # serve the build at http://localhost:4321',
  ])
  expect(readmeOnOneLine).toContain(
    'Only the test suite adds `--host 127.0.0.1` and a port of its own to it (8821).',
  )
  expect(claudeOnOneLine).toContain(
    'run by hand, it serves at http://localhost:4321, which answers on `localhost` and not on `127.0.0.1`',
  )
  expect(claudeOnOneLine).toContain(
    'the suite adds `--host 127.0.0.1 --port 8821` to `pnpm preview`',
  )
  // The script carries no host and no port, so that a run by hand takes the default address
  expect(manifest.scripts.preview).toBe('blume preview')
  expect(suiteCommands).toEqual(['pnpm preview --host 127.0.0.1 --port 8821'])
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
  const patchPath = workspace.patchedDependencies['blume@2.3.2']

  // Assert
  expect(globItem).toContain(
    'On every build Blume globs the project root for `*.tsx`, `*.jsx`, `*.md` and `*.mdx` (to detect React and math) and no setting of its own excludes a folder: `scripts/patches/` patches it to leave `reference/` out (`patchedDependencies` in `pnpm-workspace.yaml`).',
  )
  expect(globItem).toContain(
    '`scripts/patches/blume-patch.test.ts` fails without it',
  )
  expect(patchPath).toBe('scripts/patches/blume@2.3.2.patch')
  expect(existsSync('scripts/patches/blume@2.3.2.patch')).toBe(true)
  expect(existsSync('scripts/patches/blume-patch.test.ts')).toBe(true)
})

test('has GitHub issue templates for entry or variant problems and site problems, with blank issues kept open for Report a problem links', () => {
  // Arrange
  const configPath = '.github/ISSUE_TEMPLATE/config.yml'
  const entryTemplatePath = '.github/ISSUE_TEMPLATE/entry-or-variant.yml'
  const siteTemplatePath = '.github/ISSUE_TEMPLATE/site-problem.yml'

  // Act
  const config: { blank_issues_enabled?: boolean } = parse(
    readFileSync(configPath, 'utf8'),
  )
  const entryForm: { name?: string; body?: { id?: string }[] } = parse(
    readFileSync(entryTemplatePath, 'utf8'),
  )
  const siteForm: { name?: string; body?: { id?: string }[] } = parse(
    readFileSync(siteTemplatePath, 'utf8'),
  )

  // Assert
  expect(config.blank_issues_enabled).toBe(true)
  expect(entryForm.name).toBe('Problem with an entry or variant')
  expect(entryForm.body?.map((field) => field.id)).toEqual([
    'page',
    'variant',
    'problem',
    'environment',
  ])
  expect(siteForm.name).toBe('Problem with the site')
  expect(siteForm.body?.map((field) => field.id)).toEqual([
    'page',
    'actual',
    'expected',
    'environment',
  ])
})

test('has a contributing guide listed in pregate and excluded from styles that explains drafts, who publishes and pnpm verify', () => {
  // Arrange
  const guide = readOnOneLine('CONTRIBUTING.md')
  const pregate: { strays: { allow: string[] } } = JSON.parse(
    readFileSync('.gstack/pregate.json', 'utf8'),
  )

  // Act
  const excludedSources = sourcesLeftOutOfStyles('/project')

  // Assert
  expect(pregate.strays.allow).toContain('CONTRIBUTING.md')
  expect(excludedSources).toContain('/project/CONTRIBUTING.md')
  expect(guide).toContain('There are no drafts.')
  expect(guide).toContain('DW1405')
  expect(guide).toContain('Who publishes.')
  expect(guide).toContain('pnpm verify')
})
