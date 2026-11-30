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
test('builds the sites the tests and the walker read with addresses of no host, also where a Vercel project gives one', () => {
  // Arrange
  const scripts = packageScripts()

  // Act
  const builds = ['test:e2e', 'walk', 'walk:all'].flatMap((name) =>
    buildsIn(scripts[name] ?? ''),
  )

  // Assert
  expect(builds).toEqual([
    'SITE_URL= VERCEL= pnpm build',
    'SITE_URL= VERCEL= pnpm build:review',
    'SITE_URL= VERCEL= pnpm build:published',
    'SITE_URL= VERCEL= pnpm build:review',
    'SITE_URL= VERCEL= pnpm build:review',
  ])
})
