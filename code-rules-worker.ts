import { parentPort } from 'node:worker_threads'

import { createProjectScanner, RULE_NAMES } from './code-rules.ts'
import type { RuleName } from './code-rules.ts'

/**
 * The worker thread that `code-rules.test.ts` starts: it scans the project's files for the owner's code rules, where
 * V8's coverage does not run, and answers one rule at a time. A request is a rule's name; the answer is that rule's
 * findings, or the text of what stopped the scan (`{ error }`).
 */

/**
 * Tells whether a message is the name of a rule.
 *
 * @param message - What the test posted.
 * @returns Whether it is one of {@link RULE_NAMES}.
 */
function isRuleName(message: unknown): message is RuleName {
  return RULE_NAMES.some((rule) => rule === message)
}

const scan = createProjectScanner()

// Each request is answered once, in the order the test asks
parentPort?.on('message', (message: unknown) => {
  // A message that names no rule is the test's mistake, and the test is told
  if (!isRuleName(message)) {
    parentPort?.postMessage({ error: `No rule is named ${String(message)}` })
    return
  }
  try {
    parentPort?.postMessage(scan(message))
  } catch (error) {
    parentPort?.postMessage({
      error: error instanceof Error ? error.message : String(error),
    })
  }
})
