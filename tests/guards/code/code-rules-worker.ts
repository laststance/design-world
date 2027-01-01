import { parentPort } from 'node:worker_threads'

import { createProjectScanner, RULE_NAMES } from './code-rules.ts'
import type { FileShare, RuleName } from './code-rules.ts'

/**
 * The worker thread that `code-rules.test.ts` starts: it scans the project's files for the owner's code rules, where
 * V8's coverage does not run, and answers one rule at a time. A request is a number, a rule's name and the share of the
 * files it reads; the answer carries the request's number and that rule's findings, or the text of what stopped the
 * scan, so that the test takes no answer to an earlier request (one that timed out) for the answer to this one.
 */

/** What the test posts: a number for the request, the rule, and the share of the files when the rule is asked for one. */
interface Request {
  readonly id: number
  readonly rule: RuleName
  readonly share?: FileShare
}

/**
 * Tells whether a message is a request for a rule.
 *
 * @param message - What the test posted.
 * @returns Whether it names one of {@link RULE_NAMES}.
 */
function isRequest(message: unknown): message is Request {
  return (
    typeof message === 'object' &&
    message !== null &&
    'id' in message &&
    typeof message.id === 'number' &&
    'rule' in message &&
    RULE_NAMES.some((rule) => rule === message.rule)
  )
}

const scan = createProjectScanner()

// Each request is answered once, in the order the test asks
parentPort?.on('message', (message: unknown) => {
  // A message that names no rule is the test's mistake, and the test is told
  if (!isRequest(message)) {
    parentPort?.postMessage({ id: -1, error: 'The message names no rule' })
    return
  }
  try {
    parentPort?.postMessage({
      id: message.id,
      ...scan(message.rule, message.share),
    })
  } catch (error) {
    parentPort?.postMessage({
      id: message.id,
      error: error instanceof Error ? error.message : String(error),
    })
  }
})
