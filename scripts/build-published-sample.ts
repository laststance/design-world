/**
 * Builds the sample of a partly published site (`published-sample.ts` says what it is) into `.published-sample/dist/`,
 * for the production tests that look for anything of a draft in it, and that read the state of its one opened source.
 *
 * Run it with `pnpm build:published`; the end-to-end suite does. It copies the project's files, those git tracks and
 * those it would (never an ignored one), into a folder of its own, and runs the production build there, at the
 * sample's own moment. It stops at a file that is a link or is reached through one (a folder on its way that is a
 * link), which it would otherwise copy as a file the link leads to, at a file that changed while it was opened or read,
 * or at one that is no regular file.
 *
 * Once the files are copied, it has the owner's two reviews written into the copy by the review helper's own writers
 * ({@link sampleReviewWrites}): the sample is published the way the site is.
 *
 * It builds the sample twice. First with a base address, into `.published-sample/hosted/dist/`: only a build that has
 * one writes a sitemap, which the tests read for the pages it lists. Then as the caller's environment says, into
 * `.published-sample/dist/`, the build every other test of the sample reads.
 */
import { execFileSync } from 'node:child_process'
import {
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'

import { readCatalogFiles } from '../lib/catalog.ts'

import {
  SAMPLE_BUILD_MOMENT,
  sampleFileOf,
  sampleReviewWrites,
} from './published-sample.ts'

/** The sample's folder. Git ignores it, and its leading dot keeps Blume's own search for pages out of it. */
const SAMPLE = '.published-sample'

rmSync(SAMPLE, { recursive: true, force: true })
/**
 * Lists files of the project as git knows them.
 *
 * @param which - Which of them, as flags of `git ls-files`.
 * @returns Their paths from the project root.
 */
function gitFiles(...which: readonly string[]): string[] {
  return execFileSync('git', ['ls-files', '-z', ...which], { encoding: 'utf8' })
    .split('\0')
    .filter((path) => path !== '')
}

// A file that was taken away or renamed stands in git's list until that is staged
const missing = new Set(gitFiles('--deleted'))
const paths = gitFiles('--cached', '--others', '--exclude-standard').filter(
  (path) => !missing.has(path),
)
// Every file of the project, in its place in the sample; a link, a file behind one, a file that changed while it was
// opened or read, or anything else that is no regular file stops the build, naming the file
for (const path of paths) {
  const copy = join(SAMPLE, path)
  mkdirSync(dirname(copy), { recursive: true })
  writeFileSync(copy, sampleFileOf(process.cwd(), path))
}
// The owner's two reviews, written into the copy as the review helper writes them
for (const { file, text } of sampleReviewWrites({
  files: readCatalogFiles(SAMPLE),
  read: (file) => readFileSync(join(SAMPLE, file), 'utf8'),
})) {
  writeFileSync(join(SAMPLE, file), text)
}
symlinkSync('../node_modules', join(SAMPLE, 'node_modules'))
// A page with math in a folder of the private folder's name, which a build must never look into: if it does, it finds
// the math and ships the styles that draw it
mkdirSync(join(SAMPLE, 'reference'))
writeFileSync(join(SAMPLE, 'reference', 'probe.mdx'), '$$\nx^2\n$$\n')
/** The base address of the sample's first build, which no site answers at. */
const HOSTED_SITE_URL = 'https://design-world.example'

/** Where the build with a base address is kept inside the sample: a folder named `dist`, which git ignores. */
const HOSTED_OUTPUT = join(SAMPLE, 'hosted', 'dist')

/**
 * Builds the sample where it stands, into its `dist/`.
 *
 * Blume's own program runs, not pnpm: in a folder whose packages are another folder's, pnpm would install them anew.
 * The build judges the sources from the sample's moment, whatever the machine's clock or the caller's environment says.
 *
 * @param environment - What the build's environment holds beside the caller's and the sample's moment.
 */
function buildSample(environment: Readonly<Record<string, string>>): void {
  execFileSync(
    process.execPath,
    [resolve('node_modules/blume/bin/blume.mjs'), 'build'],
    {
      cwd: SAMPLE,
      stdio: 'inherit',
      env: {
        ...process.env,
        DESIGN_WORLD_BUILD_MOMENT: SAMPLE_BUILD_MOMENT,
        ...environment,
      },
    },
  )
}

// With a base address first: its files move aside before the build the other tests read is made in their place
buildSample({ SITE_URL: HOSTED_SITE_URL })
mkdirSync(dirname(HOSTED_OUTPUT), { recursive: true })
renameSync(join(SAMPLE, 'dist'), HOSTED_OUTPUT)
buildSample({})
