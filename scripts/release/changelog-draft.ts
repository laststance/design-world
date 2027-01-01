/**
 * Prints the section of the next version for `CHANGELOG.md`: its commit, its entries and variants, the entries of each
 * area, the names added since the last tag, and the four reviews as "not run", for whoever runs them to replace with
 * their counts. It writes no file: the section goes to standard output, ready to be put above the newest version, and
 * what it counted from goes to standard error.
 *
 * Run it with `pnpm changelog:draft` on the commit the version stands on. The last tag is the newest `v1`, `v2` and so
 * on; while there is none, the commit of the newest version in `CHANGELOG.md` is where it counts from.
 */
import { loadCatalog } from '../../lib/catalog.ts'
import { draftVersion } from '../../lib/changelog-draft.ts'
import { formatVersion, readChangelog } from '../../lib/changelog.ts'

import { addedEntryFiles, headCommit, lastVersionTag } from './changelog-git.ts'

const root = process.cwd()
const changelog = readChangelog(root)
const newest = changelog.versions[0]
const tag = lastVersionTag(root)
// The last tag is where names are counted from; without one, the newest version's own commit is
const since = tag ?? newest?.commit

// Nothing to count from: no tag, and no version in the file
if (since === undefined) {
  console.error(
    'There is no tag and no version in CHANGELOG.md to count from: tag a commit, or write the Baseline first.',
  )
  process.exit(1)
}
// A tag with no version of its own in the file means the file is behind: say so, the names may be too few
if (tag !== undefined && tag !== newest?.label) {
  console.error(
    `The last tag is ${tag}, but the newest version in CHANGELOG.md is ${newest?.label ?? 'none'}: check that the names below are the ones to add.`,
  )
}
console.error(`Names added since ${since}.`)
console.log(
  formatVersion(
    draftVersion({
      catalog: loadCatalog({ projectRoot: root }),
      changelog,
      addedFiles: addedEntryFiles(root, since),
      date: new Date().toISOString().slice(0, 10),
      commit: headCommit(root),
    }),
  ),
)
