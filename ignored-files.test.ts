import { expect, test } from 'vitest'

import { runGit } from './git-files.ts'

/**
 * Asks whether `.gitignore` keeps a path out of git, as `git add .` would see it, tracked or not.
 *
 * @param path - A path from the project's root; it need not exist.
 * @returns Whether git ignores it.
 */
function isIgnored(path: string): boolean {
  return runGit(['check-ignore', '--quiet', '--no-index', path]).status === 0
}

test('keeps reference/ out of git: ignored by .gitignore, with no tracked file under it and no commit that holds a path of it', () => {
  // Arrange
  const pathsUnderReference = [
    'reference/some-site/home.png',
    'reference/some-site/pages/pricing.png',
  ]

  // Act
  const notIgnored = pathsUnderReference.filter((path) => !isIgnored(path))
  const trackedPaths = runGit(['ls-files', '--', 'reference']).output
  const commitsHoldingIt = runGit([
    'log',
    '--all',
    '--format=%h',
    '--',
    'reference',
  ]).output

  // Assert
  expect(notIgnored, 'paths of reference/ that .gitignore lets in').toEqual([])
  expect(trackedPaths, 'tracked paths of reference/').toBe('')
  expect(commitsHoldingIt, 'commits that hold a path of reference/').toBe('')
})

test('keeps Web UI/ out of git: the owner’s found designs are ignored by .gitignore, with no tracked file under it and no commit that holds a path of it', () => {
  // Arrange
  const pathsUnderWebUi = [
    'Web UI/Form/Some_Capture.png',
    'Web UI/Cookie_Banner/Some_Recording.mp4',
    'Web UI/.reorg-log.tsv',
  ]

  // Act
  const notIgnored = pathsUnderWebUi.filter((path) => !isIgnored(path))
  const trackedPaths = runGit(['ls-files', '--', 'Web UI']).output
  const commitsHoldingIt = runGit([
    'log',
    '--all',
    '--format=%h',
    '--',
    'Web UI',
  ]).output

  // Assert
  expect(notIgnored, 'paths of Web UI/ that .gitignore lets in').toEqual([])
  expect(trackedPaths, 'tracked paths of Web UI/').toBe('')
  expect(commitsHoldingIt, 'commits that hold a path of Web UI/').toBe('')
})

test('keeps .gstack/ out of git except for the pre-gate policy: only .gstack/pregate.json is tracked, and any other path of the folder is ignored', () => {
  // Arrange
  const privatePaths = [
    '.gstack/plans/design.md',
    '.gstack/tmp/spike/index.ts',
    '.gstack/pregate.json.bak',
  ]

  // Act
  const notIgnored = privatePaths.filter((path) => !isIgnored(path))
  const policyIsIgnored = isIgnored('.gstack/pregate.json')
  const trackedPaths = runGit(['ls-files', '--', '.gstack']).output

  // Assert
  expect(
    notIgnored,
    'private paths of .gstack/ that .gitignore lets in',
  ).toEqual([])
  expect(policyIsIgnored, '.gstack/pregate.json, shared, is ignored').toBe(
    false,
  )
  expect(trackedPaths, 'tracked paths of .gstack/').toBe(
    '.gstack/pregate.json\n',
  )
})

test('ignores the local tool folders and the files that hold secrets (.claude/ but its skills, .serena/, .idea/, .playwright-cli/, .vercel/, .env*), and tracks nothing in them', () => {
  // Arrange
  const localPaths = [
    '.claude/settings.local.json',
    '.claude/worktrees/some-agent/package.json',
    '.serena/memories/notes.md',
    '.idea/workspace.xml',
    '.playwright-cli/page.yml',
    '.vercel/project.json',
    '.env',
    '.env.local',
    '.env.production.local',
  ]

  // Act
  const notIgnored = localPaths.filter((path) => !isIgnored(path))
  const trackedPaths = runGit([
    'ls-files',
    '--',
    '.claude',
    ':(exclude).claude/skills',
    '.serena',
    '.idea',
    '.playwright-cli',
    '.vercel',
    '.env*',
  ]).output

  // Assert
  expect(notIgnored, 'local paths that .gitignore lets in').toEqual([])
  expect(trackedPaths, 'tracked paths of the local tool folders').toBe('')
})

test('shares the project skills: a file under .claude/skills/ is no ignored path, while the rest of .claude/ stays out', () => {
  // Arrange
  const skillPaths = [
    '.claude/skills/entry-stage-switch/SKILL.md',
    '.claude/skills/verify/SKILL.md',
    '.claude/skills/verify/verify.sh',
  ]
  const agentPaths = [
    '.claude/scheduled_tasks.lock',
    '.claude/verify/journeys/my-change.journey.ts',
    '.claude/verify/instances/8830.pid',
  ]

  // Act
  const ignoredSkillPaths = skillPaths.filter(isIgnored)
  const agentPathsLetIn = agentPaths.filter((path) => !isIgnored(path))

  // Assert
  expect(ignoredSkillPaths, 'project skills that are ignored').toEqual([])
  expect(agentPathsLetIn, "the agents' own state that is let in").toEqual([])
})
