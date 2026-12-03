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

// Blume shows draft pages in its dev server by itself; the catalog shows draft variants only when the variable is 1,
// and lib/draft-mode.ts stops a command in which the two disagree
test('the dev server shows drafts by the one variable the builds read: pnpm dev sets DESIGN_WORLD_SHOW_DRAFTS=1 for blume dev', () => {
  // Arrange
  const scripts = packageScripts()

  // Act
  const devServer = scripts.dev

  // Assert
  expect(devServer).toBe('DESIGN_WORLD_SHOW_DRAFTS=1 blume dev')
})

test('there are two builds of the site: pnpm build, the production build, which leaves drafts out, and pnpm build:review, which shows them by the variable and --preview, in a runtime folder of its own', () => {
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
    'build:review':
      'DESIGN_WORLD_SHOW_DRAFTS=1 BLUME_RUNTIME_DIR=.blume-review blume build --preview',
  })
})

test('the review helper is a script of the project: pnpm review starts scripts/review.ts, which exists, and pnpm review:summary the same script for its summary alone', () => {
  // Arrange
  const scripts = packageScripts()

  // Act
  const helper = [scripts.review, scripts['review:summary']]
  // By its path from the project's root, where the tests run: a guard at the root imports nothing of scripts/
  const script = readFileSync('scripts/review.ts', 'utf8')

  // Assert
  expect(helper).toEqual([
    'jiti scripts/review.ts',
    'jiti scripts/review.ts --summary',
  ])
  expect(script).toContain('async function review(): Promise<void> {')
})
