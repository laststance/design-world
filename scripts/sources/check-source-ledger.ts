/**
 * The ledger check: walks the owner's tried ideas and found designs on this machine, hashes every file, and fails when
 * a file, a capture or a session has no row in `lib/source-ledger.json` or a row matches no file or session. It prints
 * how many files went into variants, into checks, and stayed out, for the sessions and for the found designs, and says
 * that every file has a destination only when that is so.
 *
 * Run it with `pnpm sources:ledger`. It is local: the owner's folders are not on CI, which runs the ledger's own
 * consistency test and the test that no owner's file was copied into the repository.
 */
import { homedir } from 'node:os'

import {
  countDestinations,
  destinationCounts,
  destinationLines,
  readSourceLedger,
  walkProblems,
} from '../../lib/source-ledger.ts'

import {
  SESSION_ROOTS,
  walkFoundDesigns,
  walkSessions,
} from './source-ledger-walk.ts'

/** How many problems the script prints before it counts the rest: a ledger that is empty has one for each file. */
const PROBLEMS_SHOWN = 20

try {
  const ledger = readSourceLedger()
  const walked = walkSessions(homedir())
  const foundDesigns = walkFoundDesigns(process.cwd(), homedir())
  const problems = walkProblems(walked, ledger, foundDesigns)
  const counts = destinationCounts(walked, ledger)
  const foundCounts = countDestinations(foundDesigns, ledger)
  const allCounts = countDestinations(
    [...walked.flatMap((session) => session.files), ...foundDesigns],
    ledger,
  )
  // Each problem on a line of its own, the first few, then the counts
  if (problems.length > 0) {
    console.log(problems.slice(0, PROBLEMS_SHOWN).join('\n'))
  }
  // The rest of a long list is counted, not printed
  if (problems.length > PROBLEMS_SHOWN) {
    console.log(`… and ${problems.length - PROBLEMS_SHOWN} more.`)
  }
  console.log(
    `${walked.length} of ${SESSION_ROOTS.length} sessions walked: ${counts.files} files, ${counts.hashes} distinct hashes.`,
  )
  console.log(destinationLines(counts).join('\n'))
  console.log(
    `Found designs: ${foundCounts.files} files, ${foundCounts.hashes} distinct hashes.`,
  )
  console.log(destinationLines(foundCounts).join('\n'))
  console.log(
    `Together: ${allCounts.files} files, ${allCounts.hashes} distinct hashes.`,
  )
  console.log(destinationLines(allCounts).join('\n'))
  console.log(
    `Public mui-storybook: ${ledger.muiStorybook.length} items recorded.`,
  )
  console.log(
    problems.length === 0
      ? 'Every file, every found design and every session has a destination.'
      : `${problems.length} problems.`,
  )
  process.exitCode = problems.length === 0 ? 0 : 1
} catch (error: unknown) {
  console.error(error)
  process.exitCode = 1
}
