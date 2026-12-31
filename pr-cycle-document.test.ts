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

test('PR_CYCLE.md has the eight steps of the cycle, in order, each under its own heading, the first five being the chain of skills', () => {
  // Arrange
  const cycle = readFileSync('PR_CYCLE.md', 'utf8')

  // Act
  const steps = [...cycle.matchAll(/^## (\d\. .+)$/gmu)].map(
    (match) => match[1],
  )

  // Assert
  expect(steps).toEqual([
    '1. Spec: `/spec` files the issue',
    '2. Plan: the plan reviews of the issue',
    '3. Implement: `/pstack:poteto-mode` builds the issue',
    '4. Review the local build',
    '5. Open the pull request: `/gstack-ship`',
    '6. Merge',
    '7. Close every finding',
    '8. Version',
  ])
})

test('PR_CYCLE.md says how the chain of skills is used in this repo: nobody answers a question, the version and the changelog stay as they are, no TODOS.md, the pre-gate list is kept, a pull request merges only when every check of its CI is green, through the merge queue, and what a failed merge group means', () => {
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
    'Every review reads a local build of the commit, never the deployed site.',
    'Ahead of the merge, CI is the gate: a pull request merges only when every check of its CI is green and its diff is read, and a branch rule on `main` holds it (step 6).',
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
    '**CI runs it once a week and when started by hand, never on a deploy or a pull request.**',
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
    '## 3. Implement: `/pstack:poteto-mode` builds the issue',
  ).replace(/\s+/gu, ' ')
  const open = sectionOf(
    cycle,
    '## 5. Open the pull request: `/gstack-ship`',
  ).replace(/\s+/gu, ' ')
  const merge = sectionOf(cycle, '## 6. Merge').replace(/\s+/gu, ' ')
  const review = sectionOf(cycle, '## 4. Review the local build').replace(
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
  expect(review).toContain(
    '- The purpose (`PRODUCT_GOAL.md`, "The purpose"): what does the page do for a person who is looking for a name?',
  )
  expect(review).toContain(
    "A finding becomes an issue only when it passes the purpose's question: it says what the fault costs a person who is looking for a name. A finding that only a screen reader or an audit tool would notice is recorded as `declined`, with that reason. A fault that a check of the repository still catches is fixed while that check stands: a check leaves only as step 6 says.",
  )
  expect(close).toContain(
    "each cause of a pull request's reviews that the pull request does not fix, or of the four reviews of a round over a whole version, that passes the purpose's question (step 4) is filed that day as a GitHub issue of its own",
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

test('PR_CYCLE.md says that Page QA opens every page of a local build in three engines in four windows, asks the deployed site for nothing, runs once a week and by hand before a version, and runs no axe', () => {
  // Arrange
  const cycle = readFileSync('PR_CYCLE.md', 'utf8')
  const pageQa = sectionOf(
    cycle,
    '## Page QA: every page of a local build',
  ).replace(/\s+/gu, ' ')

  // Act
  const missing = [
    "serves this checkout's `dist/` on a port of its own (8825; `--port` another) and opens every address of the hosted build's sitemap (`.hosted-build/dist/sitemap.xml`) and every specimen page",
    '(`QA_WINDOWS` in `scripts/page-qa.ts`)',
    'Page QA runs no axe (#794).',
    '**It asks the deployed site for nothing.**',
    'refusing the deployed site with the bill (`originProblem`)',
    '**CI runs it once a week and when started by hand, never on a deploy or a pull request.**',
    'no sweep of `tests/site/` fails on a console error of every page',
  ].filter((words) => !pageQa.includes(words))

  // Assert
  expect(missing).toEqual([])
  expect(pageQa).not.toContain('an axe violation')
})

test("PR_CYCLE.md holds the owner's chain of twelve steps, in order, each with its step and the rule of when it runs: eleven skills, and the CodeRabbit CLI as the last review before the pull request opens", () => {
  // Arrange
  const chain = sectionOf(
    readFileSync('PR_CYCLE.md', 'utf8'),
    '## The chain of skills',
  )

  // Act
  const rows = chain
    .split('\n')
    .filter((line) => /^\| `/u.test(line))
    .map((line) => line.split('|').map((cell) => cell.trim()))
    .map(([, skill = '', step = '', rule = '']) => ({ skill, step, rule }))

  // Assert
  expect(rows.map(({ skill, step }) => `${step} ${skill}`)).toEqual([
    '1 `/spec`',
    '2 `/plan-ceo-review`',
    '2 `/plan-devex-review`',
    '2 `/plan-design-review`',
    '2 `/plan-eng-review`',
    '3 `/pstack:poteto-mode`',
    '4 `/design-review`',
    '4 `/devex-review`',
    '4 `/open-code-review-delegate`',
    '4 `/qa`',
    '4 `coderabbit review`',
    '5 `/gstack-ship`',
  ])
  expect(rows.filter(({ rule }) => rule.startsWith('Always'))).toHaveLength(7)
  expect(chain.replace(/\s+/gu, ' ')).toContain(
    '"Changes what a page shows" is the repository\'s own rule, `changesWhatAPageShows` of `scripts/pull-request-qa.ts`',
  )
  expect(chain.replace(/\s+/gu, ' ')).toContain(
    'One row is no skill: `coderabbit review` is the command of the CodeRabbit CLI (step 4, "The CodeRabbit CLI").',
  )
})

test('PR_CYCLE.md says, in step 4, how the CodeRabbit CLI reviews a branch before its pull request opens: in its worktree, after coderabbit usage, never paid, the whole diff first, the policy of .coderabbit.yaml with no -c, a part review run again, a diff of too many files in parts and a paid one never, each finding fixed or declined in the body, two runs at most and why, and the plain review chosen over --deep with its measure (#1084)', () => {
  // Arrange
  const review = sectionOf(
    readFileSync('PR_CYCLE.md', 'utf8'),
    '## 4. Review the local build',
  ).replace(/\s+/gu, ' ')

  // Act
  const missing = [
    '7. The CodeRabbit CLI, always, last: it reviews the branch\'s commits before step 5 opens the pull request ("The CodeRabbit CLI", below).',
    '### The CodeRabbit CLI',
    'The CodeRabbit bot reviews no pull request on its own (`reviews.auto_review.enabled: false` in `.coderabbit.yaml`)',
    "Work in the branch's worktree, never in the main checkout. Commit first.",
    'Run `coderabbit usage`. Go on when it shows an included review left, and otherwise wait for the time it names. Never pass `--use-credits`, which pays for a review past the limit.',
    'Run the review in the background with a limit of 30 minutes or more, and write its output to a file outside the repository. Stopping it early discards the review.',
    'coderabbit review --agent --committed --fresh --base-commit "$(git merge-base HEAD origin/main)" > <file>',
    "The first run takes `--fresh`, so that it reviews the branch's whole diff, whatever ran on the branch before.",
    'Pass no `-c`. The CLI finds `.coderabbit.yaml` in the commit it reviews and takes its review policy from it',
    'A run that exits with 1, or whose last line holds `outcome: "failed"` or a positive `unreviewedFileCount`, reviewed only a part of the diff: run it again.',
    'When its `error` line says that the diff holds too many files, the same command fails again. Review the diff in parts instead, one run for each folder with `--dir <folder>`, until every changed file was in a reviewed part',
    'A changed file at the root has no folder of its own, and `--dir .` is the whole diff again: when such a file is left, split the pull request.',
    "A last line that holds `reused: true` gives an earlier review of the same diff, and its findings are handled as a new run's.",
    'A run that ends with `action_required` asks for a paid review: it is no review, and its `--use-credits` command is never run.',
    'Write each finding you decline, with its reason, in the pull request\'s body under "CodeRabbit CLI".',
    'The CLI reviews a branch twice at most: the first run, and, when its findings changed the branch, one more on the head that fixes them.',
    "What it finds is fixed, or declined with its reason in the pull request's body, and no third run follows, unless it calls a finding critical or major: that finding is fixed and checked by one more run.",
    'Each run finds something new, so a loop of fixing and running again does not end, and every worktree draws on one pool of included reviews.',
    'The step runs the plain review, not `--deep`, which takes the policy that CodeRabbit uses for a pull request. Both ran once on the diff of #1084 itself',
    'The plain review took 6.3 minutes and made one finding, which the branch fixed. `--deep` took 6.1 minutes and made none.',
    'The finding decided, by the rule written before the runs: fewer included reviews spent, then more findings that the branch fixes, then the shorter run.',
    'What keeps a review unpaid is CodeRabbit\'s setting "After included review limits", which covers the reviews of pull requests and of the CLI alike',
    'Nobody changes that setting (`PRODUCT_GOAL.md`: no paid plan).',
  ].filter((words) => !review.includes(words))

  // Assert
  expect(missing).toEqual([])
})

test('no document of the cycle sends a review to the deployed site: none names a command, a workflow, a label or a comment that left with Production QA, or calls production the staging (the owner, 2026-12-15 and 2026-12-31)', () => {
  // Arrange
  const files = [
    'CLAUDE.md',
    'PR_CYCLE.md',
    'README.md',
    'CONTRIBUTING.md',
    '.github/pull_request_template.md',
    '.claude/skills/verify/SKILL.md',
  ]

  // Act
  const leftSaid = files.flatMap((file) => {
    const text = readFileSync(file, 'utf8').replace(/\s+/gu, ' ')
    return [
      'pnpm qa:production',
      'pnpm qa:report',
      'pnpm qa:record',
      'production-qa.yml',
      'pnpm live',
      'live.yml',
      '## Visual review of the deployed pages',
      '## Production QA (mechanical)',
      "Production is this project's staging",
      '--url https://design-world-two.vercel.app',
    ]
      .filter((words) => text.includes(words))
      .map((words) => `${file}: ${words}`)
  })

  // Assert
  expect(leftSaid).toEqual([])
})

test('the cycle refuses the look at the live site that the ship skill asks for after a release, so that no pull request ends with billed requests (the owner, 2026-12-31)', () => {
  // Arrange
  const cycle = readFileSync('PR_CYCLE.md', 'utf8').replace(/\s+/gu, ' ')

  // Act
  const isRefused = cycle.includes(
    'The skill wants to look at the live site and its logs ten minutes after the release. Never do it',
  )

  // Assert
  expect(isRefused).toBe(true)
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

test('PR_CYCLE.md names the four reviews, the three ways to close a finding and the three widths', () => {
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
    .filter((path) => !path.startsWith('.qa-pages/'))
    .filter((path) => !existsSync(path))
  const ignored = readFileSync('.gitignore', 'utf8').split('\n')

  // Assert
  expect(commandsNamed).toEqual(['qa:pages', 'qa:plan', 'qa:release'])
  expect(commandsWithoutScript).toEqual([])
  expect(filesMissing).toEqual([])
  expect(ignored).toContain('.qa-pages/')
})

test('the pull request template asks for each step of the chain, DESIGN.md read, every check of CI green with E2E and Walk among them, screenshots of the local build at three widths and a rule for a class of fault', () => {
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
    'The branch rule of `main` holds the merge until the checks of `PR_CYCLE.md`, step 6, are green, and the merge queue runs them again on the merge group (`gh pr merge <number> --auto`).',
    '390, 768 and 1280 px, taken on the local build',
    'class of fault',
    '`/plan-eng-review`',
    '`pnpm qa:plan`',
    '`/open-code-review-delegate` in one fresh subagent',
    '`/qa` on the local build',
    'No review opened the deployed site.',
    "CodeRabbit CLI: `coderabbit review` reviewed the branch's commits last, in its worktree, with an included review and no `--use-credits`, and once more on the fixes of its findings, twice at most (`PR_CYCLE.md`, step 4).",
    '## CodeRabbit CLI',
    'A skill of the chain that did not run gets one line here',
  ].filter((words) => !template.includes(words))

  // Assert
  expect(missing).toEqual([])
})

test('CLAUDE.md has a section on the PR cycle that points to PR_CYCLE.md, names the chain of skills with the CodeRabbit CLI as its last review and the bot that reviews nothing on its own, says that every review reads a local build, that nobody answers a question, that a pull request runs E2E and Walk and merges only when every job of its CI is green, and that a class of fault changes DESIGN.md', () => {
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
    "and last the CodeRabbit CLI on the branch's commits, `coderabbit review`, in the branch's worktree, with an included review and never `--use-credits`",
  )
  expect(section).toContain(
    'The CodeRabbit bot reviews no pull request on its own (`.coderabbit.yaml`).',
  )
  expect(section).toContain(
    'Nobody answers a question in any skill of the chain',
  )
  expect(section).toContain('`.gstack/pregate.json`')
  expect(section).toContain(
    'Every review reads a local build of the commit, never the deployed site',
  )
  expect(section).toContain(
    'every pull request runs E2E (the Chromium project) and Walk beside the quick checks, and merges only when every job of its CI is green and its diff is read',
  )
  expect(section).toContain(
    'A branch rule on `main` holds it: the checks of the table in `PR_CYCLE.md`, step 6',
  )
  expect(section).toContain('and no bypass for an administrator')
  expect(section).toContain(
    'A pull request merges through the merge queue of `main` (`gh pr merge <n> --auto`; #625)',
  )
  expect(section).toContain(
    'A review finding that is a class of fault changes `DESIGN.md` in the pull request that fixes it',
  )
})

test("README.md's section on the PR cycle names the CodeRabbit CLI as the last review of the branch, before /gstack-ship opens the pull request, and the bot that reviews nothing on its own (#1084)", () => {
  // Arrange
  const readme = readFileSync('README.md', 'utf8')

  // Act
  const section = sectionOf(readme, '## The PR cycle').replace(/\s+/gu, ' ')

  // Assert
  expect(section).toContain(
    "`/open-code-review-delegate`, `/qa`, and last the CodeRabbit CLI on the branch's commits, `coderabbit review`), `/gstack-ship` opens the pull request",
  )
  expect(section).toContain(
    'The CodeRabbit bot reviews no pull request on its own (`.coderabbit.yaml`).',
  )
})

test('no document of the cycle names coderabbit-resolver, the step that answered the bot on an open pull request before the CodeRabbit CLI replaced it (the owner, 2026-12-16, #1084), so that the documents hold one procedure', () => {
  // Arrange
  const files = [
    'CLAUDE.md',
    'PR_CYCLE.md',
    'README.md',
    'CONTRIBUTING.md',
    '.github/pull_request_template.md',
  ]

  // Act
  const namedIn = files.filter((file) =>
    readFileSync(file, 'utf8').includes('coderabbit-resolver'),
  )

  // Assert
  expect(namedIn).toEqual([])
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

test("PR_CYCLE.md says how many pages a version's round opens, on a local build, and on which commit it, Page QA's run, E2E's whole run and pnpm verify stand, with the record's merge alone between the round and the tag, so that no version is tagged on a state its round did not see (#510)", () => {
  // Arrange
  const step8 = sectionOf(
    readFileSync('PR_CYCLE.md', 'utf8'),
    '## 8. Version',
  ).replace(/\s+/gu, ' ')

  // Act
  const missing = [
    "opens every page of one list, on a local build of the round's commit, at 390, 768 and 1280 px in Chromium",
    'The fixed sample (`fixedSample` in `scripts/page-plan.ts`): every page of the sitemap that is no entry',
    "each area's first and last entry by address, each with the specimen page of every variant",
    "A draw of each area's other entries: one in ten of the area's entries, rounded up and at least two, those whose SHA-256 of `v<N>:<the entry's address>` is lowest",
    "`pnpm qa:release <N> --round` prints the pages of 1 and 2, from the checkout's catalog and the sitemap of its local hosted build (`pnpm build:hosted`), never the deployed site's",
    "The version's file holds the pages its round opened (`pages`), and `pnpm qa:release <N>` fails while that list lacks a page of the round.",
    'the list of version 1 is 229 pages',
    'a fault on one entry in ten escapes the 56 drawn entries with a chance of 0.9^56, about 0.3 %',
    "A round asks the deployed site for nothing: the reviewers open a local build of the round's commit, so it bills no request. Its size is held by the reviewers' usage",
    "Version 1's first look of its round (2026-12-12, at 838dc81d) was made on the deployed site, before the reviews moved to a local build (2026-12-15).",
    "The round looks at one commit of `main`, the round's commit, built on the reviewers' machine",
    "Between the round's commit and the tag stands one merge: the version's record, `reviews/v<N>.json` and the version's row of `CHANGELOG.md`",
    "The tag stands on that merge. So the row's Commit, written before the merge, is the round's commit, the tag's parent.",
    "Merge every fix first and look once, on the last one's commit, which becomes the round's commit",
    "Page QA's run (\"Page QA\", below) is the workflow started by hand once the round's last fix has merged (`gh workflow run page-qa.yml`), so that it stands on the round's commit.",
    "`pnpm verify` runs whole on the commit the tag stands on, after the record's merge",
    "`pnpm qa:release <N>` fails when `main`'s head does not follow the round's commit, the commit of Page QA's newest run, or the commit of E2E's whole run that counts when it is green, with the version's record alone between them",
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
