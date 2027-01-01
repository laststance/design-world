import { parentPort } from 'node:worker_threads'

import ts from 'typescript'

/**
 * The worker thread that `specimen-files.test.ts` starts: it names the modules that each text of code imports, with
 * TypeScript's reader of imports (`preProcessFile`), where V8's coverage does not run. Under the coverage that every
 * shard of CI measures, the reader took 480 ms of the 540 the test took on a laptop, against 72 ms without it, and over
 * two seconds on a runner of CI. A request is a number and the texts of some files; the answer carries the request's
 * number and, for each text in its order, the names its imports give (an `import`, an `export … from`, an `import()` or
 * a `require()` of a name written out), or the text of what stopped the reader, so that the test takes no answer to
 * an earlier request for the answer to this one.
 */

/** What the test posts: a number for the request, and the texts of the files whose imports it asks for. */
interface Request {
  readonly id: number
  readonly texts: readonly string[]
}

/**
 * Tells whether a message is a request for the imports of some texts.
 *
 * @param message - What the test posted.
 * @returns Whether it holds a number and a list of texts.
 */
function isRequest(message: unknown): message is Request {
  return (
    typeof message === 'object' &&
    message !== null &&
    'id' in message &&
    typeof message.id === 'number' &&
    'texts' in message &&
    Array.isArray(message.texts) &&
    message.texts.every((text) => typeof text === 'string')
  )
}

// Each request is answered once, in the order the test asks
parentPort?.on('message', (message: unknown) => {
  // A message that holds no texts is the test's mistake, and the test is told
  if (!isRequest(message)) {
    parentPort?.postMessage({ id: -1, error: 'The message holds no texts' })
    return
  }
  try {
    parentPort?.postMessage({
      id: message.id,
      imports: message.texts.map((text) =>
        ts
          .preProcessFile(text, true, true)
          .importedFiles.map(({ fileName }) => fileName),
      ),
    })
  } catch (error) {
    parentPort?.postMessage({
      id: message.id,
      error: error instanceof Error ? error.message : String(error),
    })
  }
})
