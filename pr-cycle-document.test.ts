import { existsSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { parseChangelog } from './lib/changelog.ts'
import { readVersionRecords } from './lib/review-record.ts'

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

test('PR_CYCLE.md says how the three skills of the start are used in this repo: nobody answers a question, the version and the changelog stay as they are, no TODOS.md, the pre-gate list is kept, a pull request merges only when every check of its CI is green, through the merge queue, and what a failed merge group means', () => {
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
    'Ahead of the merge, CI is the gate: a pull request merges only when every check of its CI is green and its diff is read, and a branch rule on `main` holds it (step 4).',
    "Every check of the pull request's CI is green, and you have read the whole diff. A branch rule on `main` holds the merge until the checks below are green.",
    'The merge itself goes through the merge queue of `main` (#625): put the pull request in it with `gh pr merge <number> --auto`, with no merge method',
    'The branch needs no update with `main` before it joins: the group is the commit that is tested',
    'A merge group that fails takes its pull request out of the queue',
    '`gh run list --event merge_group',
    'The queue moves `main` to the commit of the group it tested, and the push of that commit runs no workflow (#728)',
    "`pnpm qa:release` reads their runs of the commit at `main`'s head (`gh run list --commit <sha>`), the group's among them; the rule lets nobody push past it, so a head with no such run came in another way and fails the gate.",
    'it lets nobody merge past it, an administrator neither',
    'E2E and Walk with the rest',
    'The branch rule holds the merge until the check is green.',
    'No check is removed or weakened.',
    'Every workflow of `main` is green',
    'the whole sitemap on a schedule',
  ].filter((words) => !cycle.includes(words))

  // Assert
  expect(missing).toEqual([])
})

test('PR_CYCLE.md has every step ask what a change does for a person who is looking for a name: the opening, the "Purpose:" line of an issue, the choices of the build, the first line of the template, the one way a check leaves, and the findings of the reviews', () => {
  // Arrange
  const cycle = readFileSync('PR_CYCLE.md', 'utf8')

  // Act
  const opening = cycle.slice(0, cycle.indexOf('\n## ')).replace(/\s+/gu, ' ')
  const spec = sectionOf(cycle, '## 1. Spec: `/spec` files the issue').replace(
    /\s+/gu,
    ' ',
  )
  const implement = sectionOf(
    cycle,
    '## 2. Implement: `/pstack:poteto-mode` builds the issue',
  ).replace(/\s+/gu, ' ')
  const open = sectionOf(
    cycle,
    '## 3. Open the pull request: `/gstack-ship`',
  ).replace(/\s+/gu, ' ')
  const merge = sectionOf(cycle, '## 4. Merge').replace(/\s+/gu, ' ')
  const qa = sectionOf(cycle, '## 5. Production QA, after the deploy').replace(
    /\s+/gu,
    ' ',
  )
  const close = sectionOf(cycle, '## 7. Close every finding').replace(
    /\s+/gu,
    ' ',
  )

  // Assert
  expect(opening).toContain(
    'Every step judges by the purpose (`PRODUCT_GOAL.md`, "The purpose"): Design World is where you find the name of a design or a UI part that you have seen and cannot name.',
  )
  expect(opening).toContain(
    'the step asks **what does this do for a person who is looking for a name?**',
  )
  expect(spec).toContain(
    'An issue opens with a line "Purpose:" that says what the change does for a person who is looking for a name. Work that has no such line is not filed; an open issue that has none is closed as not planned, with the purpose as the reason.',
  )
  expect(implement).toContain(
    '7. A choice the issue leaves open is made by the purpose\'s question (`PRODUCT_GOAL.md`, "The purpose"): what does this do for a person who is looking for a name?',
  )
  expect(open).toContain(
    "The first line of the template's checklist answers the purpose's question for the pull request, from the issue's \"Purpose:\" line (step 1).",
  )
  expect(merge).toContain(
    'The one exception is a check that does not serve the purpose: it is removed whole, in a pull request whose issue names the purpose as the reason',
  )
  expect(qa).toContain(
    '- The purpose (`PRODUCT_GOAL.md`, "The purpose"): what does the page do for a person who is looking for a name?',
  )
  expect(qa).toContain(
    "A finding becomes an issue only when it passes the purpose's question: it says what the fault costs a person who is looking for a name. A finding that only a screen reader or an audit tool would notice is recorded as `declined`, with that reason. A fault that a check of the repository still catches is fixed while that check stands: a check leaves only as step 4 says.",
  )
  expect(close).toContain(
    "each cause of the four reviews of a pull request, or of a round over a whole version, that passes the purpose's question (step 5) is filed that day as a GitHub issue of its own",
  )
  expect(close).toContain(
    "The findings of a cause that does not pass the purpose's question are recorded as `declined`, with the purpose as the reason.",
  )
})

test("the pull request template's checklist opens by asking what the pull request does for a person who is looking for a name, from the issue's Purpose line", () => {
  // Arrange
  const template = readFileSync('.github/pull_request_template.md', 'utf8')

  // Act
  const firstItem = template
    .slice(template.indexOf('\n- [ ] ') + 1)
    .split('\n- [ ] ')[0]
    ?.replace(/\s+/gu, ' ')

  // Assert
  expect(firstItem).toBe(
    '- [ ] Purpose: what does this pull request do for a person who is looking for a name? One line, from the issue\'s "Purpose:" line (`PR_CYCLE.md`, step 1; `PRODUCT_GOAL.md`, "The purpose"):',
  )
})

test("PR_CYCLE.md says what the production QA asks production for, as the workflow does: a deploy's plan in Chromium alone in a phone's and a laptop's window, the whole sitemap once a week and before a version, and no axe (#794)", () => {
  // Arrange
  const cycle = readFileSync('PR_CYCLE.md', 'utf8')
  const step5 = sectionOf(
    cycle,
    '## 5. Production QA, after the deploy',
  ).replace(/\s+/gu, ' ')

  // Act
  const missing = [
    "It opens them in Chromium alone, in the phone's window (390 px, touch) and the laptop's (1280 px, mouse)",
    '**Once a week** (Sunday), **and when the workflow is started by hand:** the whole sitemap and every specimen page, in the three engines and the four windows',
    'The production QA runs no axe (#794).',
    '`QA_SCOPE_BROWSERS` in `scripts/production-qa.ts`',
  ].filter((words) => !step5.includes(words))

  // Assert
  expect(missing).toEqual([])
  expect(step5).not.toContain('an axe violation')
  expect(step5).not.toContain('Once a day')
  expect(step5).not.toContain('rebuild')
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

test('the pull request template asks for DESIGN.md read, every check of CI green with E2E and Walk among them, screenshots at three widths, a rule for a class of fault and the recorded visual review', () => {
  // Arrange
  const template = readFileSync(
    '.github/pull_request_template.md',
    'utf8',
  ).replace(/\s+/gu, ' ')

  // Act
  const missing = [
    '`PR_CYCLE.md`',
    'Closes #',
    'filed with `/spec`',
    'built from that issue with `/pstack:poteto-mode`',
    'opened with `/gstack-ship`',
    'I read `DESIGN.md`',
    '`pnpm exec vitest run`, `pnpm check`, `pnpm lint`, `pnpm exec fallow` and `pnpm format:check`',
    "Every check of this pull request's CI is green, E2E and Walk among them.",
    'The branch rule of `main` holds the merge until the checks of `PR_CYCLE.md`, step 4, are green, and the merge queue runs them again on the merge group (`gh pr merge <number> --auto`).',
    '390, 768 and 1280 px',
    'class of fault',
    '`qa: visual pending`',
    '`pnpm qa:record`',
  ].filter((words) => !template.includes(words))

  // Assert
  expect(missing).toEqual([])
})

test('CLAUDE.md has a section on the PR cycle that points to PR_CYCLE.md, names the three skills of the start, says that nobody answers a question, that a pull request runs E2E and Walk and merges only when every job of its CI is green, and that a class of fault changes DESIGN.md', () => {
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
    'every pull request runs E2E (the Chromium project) and Walk beside the quick checks, and merges only when every job of its CI is green and its diff is read',
  )
  expect(section).toContain(
    'A branch rule on `main` holds it: the checks of the table in `PR_CYCLE.md`, step 4',
  )
  expect(section).toContain('and no bypass for an administrator')
  expect(section).toContain(
    'A pull request merges through the merge queue of `main` (`gh pr merge <n> --auto`; #625)',
  )
  expect(section).toContain(
    'A review finding that is a class of fault changes `DESIGN.md` in the pull request that fixes it',
  )
})

test('no document of the cycle and no head of the E2E and Walk workflows says the rule of 2026-12-05 again, that a pull request merges on the quick checks while E2E and Walk are no gate, so that the documents hold one rule', () => {
  // Arrange
  const files = [
    'CLAUDE.md',
    'PR_CYCLE.md',
    'README.md',
    'CONTRIBUTING.md',
    '.github/pull_request_template.md',
    '.github/workflows/e2e.yml',
    '.github/workflows/walk.yml',
  ]

  // Act
  const oldRuleSaid = files.flatMap((file) => {
    const text = readFileSync(file, 'utf8')
      .replaceAll(/^\s*#\s?/gmu, '')
      .replace(/\s+/gu, ' ')
    return [
      'no merge gate',
      'are no gate',
      'rough cutoff',
      'merges on the quick checks',
      'once the quick checks are green',
      'once its quick checks are green',
      'no pull request runs any of it',
      'and on no pull request',
    ]
      .filter((words) => text.includes(words))
      .map((words) => `${file}: ${words}`)
  })

  // Assert
  expect(oldRuleSaid).toEqual([])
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

test("PR_CYCLE.md says how many pages a version's round opens and on which commit it, Production QA's whole run and pnpm verify stand, with the record's merge alone between the round and the tag, so that no version is tagged on a state its round did not see (#510)", () => {
  // Arrange
  const step8 = sectionOf(
    readFileSync('PR_CYCLE.md', 'utf8'),
    '## 8. Version',
  ).replace(/\s+/gu, ' ')

  // Act
  const missing = [
    'Each of the four reviews of step 5 opens every page of one list, at 390, 768 and 1280 px in Chromium',
    'The fixed sample of step 5 (`fixedSample` in `scripts/production-plan.ts`): every page of the sitemap that is no entry',
    "each area's first and last entry by address, each with the specimen page of every variant",
    "A draw of each area's other entries: one in ten of the area's entries, rounded up and at least two, those whose SHA-256 of `v<N>:<the entry's address>` is lowest",
    'The pages of each merged pull request that still carries `qa: visual pending` when the round is planned',
    '`pnpm qa:release <N> --round` prints the pages of 1 and 2',
    "The version's file holds the pages its round opened (`pages`), and `pnpm qa:release <N>` fails while that list lacks a page of the round.",
    'the list of version 1 is 229 pages',
    'a fault on one entry in ten escapes the 56 drawn entries with a chance of 0.9^56, about 0.3 %',
    'Each request to production is billed (step 5).',
    "The round looks at one commit of `main`, the round's commit, which production serves while it runs",
    "Between the round's commit and the tag stands one merge: the version's record, `reviews/v<N>.json` and the version's row of `CHANGELOG.md`",
    "The tag stands on that merge. So the row's Commit, written before the merge, is the round's commit, the tag's parent.",
    "Merge every fix first and look once, on the last one's commit, which becomes the round's commit",
    "Production QA's whole run (step 5) is the workflow started by hand once the round's last fix has merged (`gh workflow run production-qa.yml`), so that it stands on the round's commit.",
    "`pnpm verify` runs whole on the commit the tag stands on, after the record's merge",
    "`pnpm qa:release <N>` fails when `main`'s head does not follow the round's commit, or the commit of Production QA's newest whole run, with the version's record alone between them.",
  ].filter((words) => !step8.includes(words))

  // Assert
  expect(missing).toEqual([])
})

test("CHANGELOG.md says what a version's Commit is: the round's commit, the commit of reviews/v<N>.json, and the tag's parent (#510)", () => {
  // Arrange
  const changelog = readFileSync('CHANGELOG.md', 'utf8')

  // Act
  const opening = changelog
    .slice(0, changelog.indexOf('\n## '))
    .replace(/\s+/gu, ' ')

  // Assert
  expect(opening).toContain(
    'Commit is the commit whose content a version counts and whose pages its round looked at, the commit of `reviews/v<N>.json`.',
  )
  expect(opening).toContain(
    "The version's row and that file merge on top of it, and the tag stands on that merge, so Commit is the tag's parent (`PR_CYCLE.md`, step 8).",
  )
})

test("each version of CHANGELOG.md that has a file in reviews/ names that file's commit as its Commit, or the file's opening names the row's commit and says why, so that no row names another commit than its round's unexplained (#510)", () => {
  // Arrange
  const text = readFileSync('CHANGELOG.md', 'utf8')
  const opening = text.slice(0, text.indexOf('\n## ')).replace(/\s+/gu, ' ')
  const rows = parseChangelog(text).versions

  // Act
  const unexplained = readVersionRecords().flatMap(({ file, record }) => {
    const row = rows.find((version) => version.label === `v${record.version}`)
    // A row that names its file's commit, or one the opening explains, says what its commit is
    return row === undefined ||
      record.commit.startsWith(row.commit) ||
      opening.includes(
        `Version ${record.version} was first tagged before that rule (#510): its counts are of ${row.commit}`,
      )
      ? []
      : [`${file}: ${record.commit.slice(0, 7)}, its row: ${row.commit}`]
  })

  // Assert
  expect(unexplained).toEqual([])
})
