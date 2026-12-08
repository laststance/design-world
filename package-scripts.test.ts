import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/**
 * Reads the commands of package.json's scripts, by name.
 *
 * @returns Each script's command.
 */
function packageScripts(): Readonly<Record<string, string>> {
  const manifest: { readonly scripts: Readonly<Record<string, string>> } =
    JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
  return manifest.scripts
}

/**
 * Picks out the builds of a script: each command of its chain that runs one of the site's builds.
 *
 * @param command - The script's command.
 * @returns Those commands, with the variables they set.
 */
function buildsIn(command: string): string[] {
  return command
    .split('&&')
    .map((part) => part.trim())
    .filter((part) => part.includes('pnpm build'))
}

// The site's address comes from SITE_URL, or from a Vercel project's host once VERCEL is set ({@link siteUrlFrom} in
// lib/site.ts, and Blume's own guess): the tests and the walker read the addresses a build without a host writes
test('builds the site the tests and the walker read with addresses of no host, also where a Vercel project gives one; the hosted build alone takes the example address its own script sets', () => {
  // Arrange
  const scripts = packageScripts()

  // Act
  const builds = ['build:e2e', 'build:walk'].flatMap((name) =>
    buildsIn(scripts[name] ?? ''),
  )
  const buildsOfTheSuites = ['test:e2e', 'walk', 'walk:all'].flatMap((name) =>
    buildsIn(scripts[name] ?? ''),
  )

  // Assert
  expect(builds).toEqual([
    'pnpm build:hosted',
    'SITE_URL= VERCEL= pnpm build',
    'SITE_URL= VERCEL= pnpm build',
  ])
  // The end-to-end suite and the walker make the builds above, each by the script that CI runs beside the browser install
  expect(buildsOfTheSuites).toEqual([
    'pnpm build:e2e',
    'pnpm build:walk',
    'pnpm build:walk',
  ])
})

test('there is one build of the site, pnpm build, which publishes everything written; pnpm build:hosted makes the same build with a base address and moves it into a folder of its own', () => {
  // Arrange
  const scripts = packageScripts()

  // Act
  const builds = Object.fromEntries(
    Object.entries(scripts).filter(([, command]) =>
      /\bblume build\b/u.test(command),
    ),
  )

  // Assert
  expect(builds).toEqual({
    build: 'blume build',
    'build:hosted':
      'SITE_URL=https://design-world.example VERCEL= blume build && rm -rf .hosted-build && mkdir .hosted-build && mv dist .hosted-build/dist',
  })
})

test('the commands of the PR cycle each run their own script of scripts/, and pnpm verify, which must run offline, calls none of them', () => {
  // Arrange
  const scripts = packageScripts()

  // Act
  const qaScripts = Object.fromEntries(
    Object.entries(scripts).filter(([name]) => name.startsWith('qa:')),
  )
  const verifyCommands = (scripts.verify ?? '')
    .split('&&')
    .map((command) => command.trim())

  // Assert
  expect(qaScripts).toEqual({
    'qa:plan': 'jiti scripts/qa-plan.ts',
    'qa:production': 'jiti scripts/qa-production.ts',
    'qa:report': 'jiti scripts/qa-report.ts',
    'qa:record': 'jiti scripts/qa-record.ts',
    'qa:release': 'jiti scripts/qa-release.ts',
  })
  expect(verifyCommands.filter((command) => command.includes('qa:'))).toEqual(
    [],
  )
})

test('the source link check runs its own script of scripts/ and stays out of pnpm verify, which must run offline', () => {
  // Arrange
  const scripts = packageScripts()

  // Act
  const verifyCommands = (scripts.verify ?? '')
    .split('&&')
    .map((command) => command.trim())

  // Assert
  expect(scripts['sources:links']).toBe('jiti scripts/check-source-links.ts')
  expect(verifyCommands).not.toContain('pnpm sources:links')
})
