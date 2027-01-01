/**
 * Takes from the development sets the questions that nearly repeat a question of the search proof, so that the exam is
 * not in the practice book. `pnpm search:dev:prune` reads the proof's questions and the seven files of development
 * questions, removes each development question that nearly repeats a proof question of the same entry and language
 * ({@link isNearRepeat} of `lib/search-proof-guards.ts`: a shared run of four words or eight characters, or an overlap of 0.6
 * of the shorter question's content words or character pairs), writes the files again and prints, for each file, how
 * many questions it took out of how many. It never changes the proof's questions, and it prints no question's words.
 *
 * Run it again after the proof's questions are replaced: a test fails on a pair that is left.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { format, resolveConfig } from 'prettier'

import {
  DEVELOPMENT_QUESTION_FILES,
  parseDevQuestions,
} from '../../lib/search-dev-set.ts'
import { nearRepeatsOf } from '../../lib/search-proof-guards.ts'
import { readQuestions } from '../../lib/search-proof.ts'

const projectRoot = process.cwd()
const proofQuestions = readQuestions(projectRoot)
let removed = 0
let total = 0

// Each file of development questions is read, pruned and written again when something went
for (const file of DEVELOPMENT_QUESTION_FILES) {
  const path = join(projectRoot, file)
  const questions = parseDevQuestions(JSON.parse(readFileSync(path, 'utf8')))
  const repeated = new Set(
    nearRepeatsOf(proofQuestions, questions).map(
      ({ developmentId }) => developmentId,
    ),
  )
  const kept = questions.filter(({ id }) => !repeated.has(id))
  // A file with no near-repeat is left as it is
  if (kept.length !== questions.length) {
    writeFileSync(
      path,
      await format(JSON.stringify(kept), {
        ...(await resolveConfig(path)),
        filepath: path,
      }),
    )
  }
  removed += questions.length - kept.length
  total += questions.length
  console.log(
    `${file}: ${questions.length - kept.length} removed of ${questions.length}`,
  )
}
console.log(`${removed} removed of ${total} development questions.`)
