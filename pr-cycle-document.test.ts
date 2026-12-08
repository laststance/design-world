import { existsSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/**
 * Lists the paths a document names in backticks: each token with a folder and an extension, and none with a
 * placeholder (`<N>`), which names a family of files and no one file.
 *
 * @param document - The document's text.
 * @returns The paths, each once.
 */
function pathsNamedIn(document: string): string[] {
  const tokens = [...document.matchAll(/`([^`\n]+)`/gu)].map(
    (match) => match[1] ?? '',
  )
  return [
    ...new Set(
      tokens.filter(
        (token) =>
          /^[\w.-]+(?:\/[\w.[\]-]+)+\.\w+$/u.test(token) &&
          !token.includes('<'),
      ),
    ),
  ]
}

/**
 * Cuts the text of the section a heading opens, up to the next heading of its level.
 *
 * @param document - The document's text.
 * @param heading - The heading line, such as `## Patterns`.
 * @returns The section's text, without its heading line.
 */
function sectionOf(document: string, heading: string): string {
  const start = document.indexOf(`\n${heading}\n`)
  const rest = document.slice(start + heading.length + 2)
  const end = rest.search(/\n## /u)
  return end === -1 ? rest : rest.slice(0, end)
}

test('PR_CYCLE.md has the eight steps of the cycle, in order, each under its own heading, the first three being the three skills', () => {
  // Arrange
  const cycle = readFileSync('PR_CYCLE.md', 'utf8')

  // Act
  const steps = [...cycle.matchAll(/^## (\d\. .+)$/gmu)].map(
    (match) => match[1],
  )

  // Assert
  expect(steps).toEqual([
    '1. Spec: `/spec` files the issue',
    '2. Implement: `/pstack:poteto-mode` builds the issue',
    '3. Open the pull request: `/gstack-ship`',
    '4. Merge',
    '5. Production QA, after the deploy',
    '6. Record',
    '7. Close every finding',
    '8. Version',
  ])
})

test('PR_CYCLE.md says how the three skills of the start are used in this repo: nobody answers a question, the version and the changelog stay as they are, no TODOS.md, and the pre-gate list is kept', () => {
  // Arrange
  const cycle = readFileSync('PR_CYCLE.md', 'utf8').replace(/\s+/gu, ' ')

  // Act
  const missing = [
    '## Nobody answers a question',
    'Take the option marked recommended, and go on.',
    'Never take a destructive or irreversible option on your own. Take the conservative one',
    '`~/.claude/skills/spec/SKILL.md`',
    '`~/.claude/skills/gstack-ship/SKILL.md`',
    'the `poteto-mode` skill of the `pstack` plugin',
    'The Skill tool does not run it.',
    '`pstack:poteto-agent` subagents',
    '`Closes #<n>`',
    "A fix for a review finding names the finding's id",
    'never create `VERSION`, and never add a row, a section or an `## [Unreleased]` heading to `CHANGELOG.md`',
    'Never create it. When the skill asks whether to create one, take "skip".',
    "go into GitHub issues, one for each, never into the pull request's body or a file",
    '`.gstack/pregate.json`',
    "Production is this project's staging.",
    'CI is a rough cutoff ahead of it, and never a gate that makes the cycle longer.',
    'The slow suites are no merge gate: E2E (`e2e.yml`, in shards) and Walk (`walk.yml`).',
    'Build (`build.yml`), Search proof (the second job of `build.yml`, after Build:',
    'No check is removed or weakened: only the waiting changes.',
    'Every workflow of `main` is green',
    'the whole sitemap on a schedule',
  ].filter((words) => !cycle.includes(words))

  // Assert
  expect(missing).toEqual([])
})

test('the pre-gate list in .gstack/pregate.json allows the root files that the PR cycle added, so that the ship step does not stop on them as strays', () => {
  // Arrange
  const pregate: { strays: { allow: string[] } } = JSON.parse(
    readFileSync('.gstack/pregate.json', 'utf8'),
  )

  // Act
  const missing = ['PR_CYCLE.md', 'pr-cycle-document.test.ts'].filter(
    (file) => !pregate.strays.allow.includes(file),
  )

  // Assert
  expect(missing).toEqual([])
})

test('PR_CYCLE.md names the four reviews, the three ways to close a finding, the label, the heading of the record and the three widths', () => {
  // Arrange
  const cycle = readFileSync('PR_CYCLE.md', 'utf8')

  // Act
  const missing = [
    '`/design-review`',
    '`/visual-lint`',
    'the `web-designer` agent',
    '`/make-interfaces-feel-better`',
    '`fixed`',
    '`fixed-with-rule`',
    '`declined`',
    '`qa: visual pending`',
    '`## Visual review of the deployed pages`',
    '`## Production QA (mechanical)`',
    '390, 768 and 1280 px',
    '`reviews/v<N>.json`',
  ].filter((words) => !cycle.includes(words))

  // Assert
  expect(missing).toEqual([])
})

test('PR_CYCLE.md names only pnpm qa commands that package.json has, and only files that exist', () => {
  // Arrange
  const cycle = readFileSync('PR_CYCLE.md', 'utf8')
  const manifest: { scripts: Record<string, string> } = JSON.parse(
    readFileSync('package.json', 'utf8'),
  )

  // Act
  const commandsNamed = [
    ...new Set(
      [...cycle.matchAll(/pnpm (qa:[a-z-]+)/gu)].map((match) => match[1] ?? ''),
    ),
  ].toSorted()
  const commandsWithoutScript = commandsNamed.filter(
    (command) => manifest.scripts[command] === undefined,
  )
  // The table of the parts names the repo's own files; the skills' files stand outside it, and the QA's own output is
  // written by a run, which git ignores
  const filesMissing = pathsNamedIn(sectionOf(cycle, '## Where the parts live'))
    .filter((path) => !path.startsWith('.qa-production/'))
    .filter((path) => !existsSync(path))
  const ignored = readFileSync('.gitignore', 'utf8').split('\n')

  // Assert
  expect(commandsNamed).toEqual([
    'qa:plan',
    'qa:production',
    'qa:record',
    'qa:release',
  ])
  expect(commandsWithoutScript).toEqual([])
  expect(filesMissing).toEqual([])
  expect(ignored).toContain('.qa-production/')
})

test('the pull request template asks for DESIGN.md read, the checks green, screenshots at three widths, a rule for a class of fault and the recorded visual review', () => {
  // Arrange
  const template = readFileSync('.github/pull_request_template.md', 'utf8')

  // Act
  const missing = [
    '`PR_CYCLE.md`',
    'Closes #',
    'filed with `/spec`',
    'built from that issue with `/pstack:poteto-mode`',
    'opened with `/gstack-ship`',
    'I read `DESIGN.md`',
    '`pnpm exec vitest run`, `pnpm check`, `pnpm lint`, `pnpm exec fallow` and `pnpm format:check`',
    'The quick checks (Build, Search proof, TypeCheck, Lint, Format, Test, Fallow) are green.',
    'E2E and Walk are no merge gate',
    '390, 768 and 1280 px',
    'class of fault',
    '`qa: visual pending`',
    '`pnpm qa:record`',
  ].filter((words) => !template.includes(words))

  // Assert
  expect(missing).toEqual([])
})

test('CLAUDE.md has a section on the PR cycle that points to PR_CYCLE.md, names the three skills of the start, says that nobody answers a question and that a class of fault changes DESIGN.md', () => {
  // Arrange
  const claude = readFileSync('CLAUDE.md', 'utf8')

  // Act
  const section = sectionOf(claude, '## The PR cycle').replace(/\s+/gu, ' ')

  // Assert
  expect(section).toContain('Every pull request follows `PR_CYCLE.md`')
  expect(section).toContain('`/spec` files the GitHub issue')
  expect(section).toContain('`/pstack:poteto-mode` implements it')
  expect(section).toContain('`/gstack-ship` opens the pull request')
  expect(section).toContain(
    'Nobody answers a question in any of the three skills',
  )
  expect(section).toContain('`.gstack/pregate.json`')
  expect(section).toContain("Production is this project's staging")
  expect(section).toContain(
    'quick checks (Build, Search proof, TypeCheck, Lint, Format, Test and Fallow) are green and its diff is read',
  )
  expect(section).toContain(
    'E2E and Walk run on every pull request and on `main`, and are no merge gate',
  )
  expect(section).toContain(
    'A review finding that is a class of fault changes `DESIGN.md` in the pull request that fixes it',
  )
})

test('DESIGN.md says how a review finding becomes a rule, in the three ways, under Rules', () => {
  // Arrange
  const design = readFileSync('DESIGN.md', 'utf8')

  // Act
  const rules = sectionOf(design, '## Rules').replace(/\s+/gu, ' ')

  // Assert
  expect(rules).toContain(
    'A review finding becomes a rule in one of three ways',
  )
  expect(rules).toContain('`fixed`: a one-off fault')
  expect(rules).toContain('`fixed-with-rule`: a class of fault')
  expect(rules).toContain('`declined`')
})

test('DESIGN.md holds the patterns of the code under Patterns, each with a heading, and every file it names with a folder exists', () => {
  // Arrange
  const design = readFileSync('DESIGN.md', 'utf8')
  const patterns = sectionOf(design, '## Patterns')

  // Act
  const names = [...patterns.matchAll(/^### (.+)$/gmu)].map((match) => match[1])
  const filesMissing = pathsNamedIn(patterns)
    .filter((path) => !path.includes('<'))
    .filter((path) => !existsSync(path))

  // Assert
  expect(names).toEqual([
    'Link rows',
    'The pager',
    'Section track',
    'Equal cards',
    'The foot of a page',
    'Section head with its count',
    'State key',
    'Check cards',
    "The entry's first screen",
  ])
  expect(filesMissing).toEqual([])
})

test('PR_CYCLE.md asks every entry for at least ten English and ten Japanese describedAs phrases', () => {
  // Arrange
  const cycle = readFileSync('PR_CYCLE.md', 'utf8').replace(/\s+/gu, ' ')

  // Act
  const hasTenOfEach = cycle.includes(
    '10 to 20 `describedAs` and 10 to 20 `describedAsJa`',
  )

  // Assert
  expect(hasTenOfEach).toBe(true)
})
