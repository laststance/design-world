import {
  isMainThread,
  parentPort,
  Worker,
  workerData,
} from 'node:worker_threads'

/**
 * Why this module exists. Under the block coverage that every shard of CI measures, the code of another package runs
 * several times slower than it does without it: TypeScript's parser was 86 % of the scan of
 * `browser-launch-tags.test.ts`, happy-dom's 75 % of the held copies of `specimen-rules.test.ts`, and the PNG reader's
 * rows 40 % of `features/indexes/area-cover-crops.test.ts`, which took up to 2.1, 1.8 and 1.8 s in CI (#567). A worker
 * thread that a test starts runs without V8's coverage, so this module runs such a scan in one. The module of the scan
 * runs in Node as it is (Node reads its TypeScript): it imports nothing that only Vite resolves, and nothing of a
 * package that ships TypeScript. Its own lines are covered by the proofs that call it in the test's own thread, which
 * every test that runs a scan here keeps beside it.
 */

/** The key of the data a worker of this module is started with, which no other worker's data holds. */
const SCAN_KEY = 'findingsWithoutCoverage'

/** What a test asks of a thread: a number for the request, the name of the function and the arguments to call it with. */
interface Request {
  readonly id: number
  readonly name: string
  readonly args: readonly unknown[]
}

/** What the thread answers a request: the scan's findings, or the text of what stopped it. */
type Answer = { readonly found: string[] } | { readonly error: string }

/** A worker thread that loads a scan's module as it starts and runs the module's functions on request. */
interface ScanThread {
  /**
   * Calls a function of the module in the thread and gives back its findings.
   *
   * @param name - The name of the function the module exports.
   * @param args - The arguments to call it with, which the thread gets as a structured clone.
   * @returns The findings, one line each.
   * @throws When the scan stopped, with the text of what stopped it; when the thread failed or ended.
   */
  readonly findings: (
    name: string,
    args: readonly unknown[],
  ) => Promise<string[]>
  /** Ends the thread; a request made after it fails at once. */
  readonly end: () => Promise<void>
}

/**
 * Tells whether a value is a list of findings: lines of text.
 *
 * @param value - What a scan returned, or what a thread posted as the findings.
 * @returns Whether it is a list of strings.
 */
function isListOfLines(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((line) => typeof line === 'string')
}

/**
 * Reads one field of a message that a thread or a test posted, which may be any value.
 *
 * @param message - The message.
 * @param key - The field's name.
 * @returns The field's value; none when the message is no object or has no such field.
 */
function fieldOf(message: unknown, key: string): unknown {
  return typeof message === 'object' && message !== null
    ? Reflect.get(message, key)
    : undefined
}

/**
 * Reads a request that a test posted to a thread of this module.
 *
 * @param message - What the thread received.
 * @returns The request: its number, the function's name and the arguments; none for a message that is no request.
 */
function requestOf(message: unknown): Request | undefined {
  const [id, name, args] = ['id', 'name', 'args'].map((key) =>
    fieldOf(message, key),
  )
  return typeof id === 'number' &&
    typeof name === 'string' &&
    Array.isArray(args)
    ? { id, name, args }
    : undefined
}

/**
 * Calls a function of a scan's module and gives its findings, or the text of what stopped it: the function the module
 * exports under the name is called with the arguments, and what it returns must be a list of lines.
 *
 * Called in a thread of this module for each request, with the module the thread loaded as it started; its unit test
 * calls it in the test's own thread.
 *
 * @param loading - The module, as its import gives it.
 * @param name - The name of the function the module exports.
 * @param args - The arguments to call it with.
 * @returns `{ found }` with the findings, or `{ error }` with the reason there are none.
 *
 * @example
 * ```ts
 * await answerOf(import('./scans.ts'), 'linesOf', [['a.ts: found']]) // => { found: ['a.ts: found'] }
 * await answerOf(import('./scans.ts'), 'missing', []) // => { error: 'The module exports no function missing' }
 * ```
 */
export async function answerOf(
  loading: Promise<unknown>,
  name: string,
  args: readonly unknown[],
): Promise<Answer> {
  try {
    const exported: unknown = Reflect.get(Object(await loading), name)
    // A name that is no function of the module cannot be called
    if (typeof exported !== 'function') {
      return { error: `The module exports no function ${name}` }
    }
    const found: unknown = await Reflect.apply(exported, undefined, args)
    // Findings are lines of text: anything else is no answer to trust
    return isListOfLines(found)
      ? { found }
      : { error: `${name} gave no list of findings` }
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) }
  }
}

/**
 * Starts a worker thread of its own, where V8's coverage does not run, that loads a scan's module at once and runs its
 * functions on request. A test file that starts it with its other tests gets the module loaded while they run: the
 * thread's own load of happy-dom took longer than the parse it saves.
 *
 * Called at the top of a test file whose scan is the code of another package (`specimen-rules.test.ts`), which ends the
 * thread after its tests, and by {@link findingsWithoutCoverage} for one call.
 *
 * @param module - The module that exports the scan, as `new URL('./scan.ts', import.meta.url)`.
 * @returns The thread: its findings on request, and its end.
 *
 * @example
 * ```ts
 * const thread = startScanThread(new URL('./lib/held-copies-scan.ts', import.meta.url))
 * await thread.findings('focusableHeldCopiesIn', [specimens]) // => []
 * await thread.end()
 * ```
 */
export function startScanThread(module: URL): ScanThread {
  const thread = new Worker(new URL(import.meta.url), {
    execArgv: [],
    workerData: { [SCAN_KEY]: module.href },
  })
  // The thread keeps no test's process running: each test ends it, and an unended one goes with its process
  thread.unref()
  const waiting = new Map<
    number,
    { resolve: (found: string[]) => void; reject: (error: Error) => void }
  >()
  let gone: Error | undefined
  let requests = 0
  /**
   * Fails every request that waits for a thread that is gone, and every request after.
   *
   * @param error - Why the thread is gone.
   */
  const fail = (error: Error): void => {
    gone ??= error
    // Each request that waits is told why
    for (const request of waiting.values()) {
      request.reject(error)
    }
    waiting.clear()
  }
  thread.on('message', (answer: unknown) => {
    const id = fieldOf(answer, 'id')
    const request = typeof id === 'number' ? waiting.get(id) : undefined
    // An answer to no request that waits has no one to tell
    if (request === undefined) {
      return
    }
    waiting.delete(Number(id))
    const found = fieldOf(answer, 'found')
    const error = fieldOf(answer, 'error')
    // The answer is the findings, or the reason there are none
    if (isListOfLines(found)) {
      request.resolve(found)
    } else {
      request.reject(
        new Error(
          typeof error === 'string'
            ? error
            : 'The scan answered with no findings and no error',
        ),
      )
    }
  })
  thread.on('error', fail)
  thread.on('exit', (code) => {
    fail(new Error(`The scan's thread exited with code ${code}`))
  })
  return {
    findings: async (name, args) => {
      // A thread that is gone answers nothing
      if (gone !== undefined) {
        throw gone
      }
      requests += 1
      const id = requests
      return new Promise((resolve, reject) => {
        waiting.set(id, { resolve, reject })
        thread.postMessage({ id, name, args })
      })
    },
    end: async (): Promise<void> => {
      await thread.terminate()
    },
  }
}

/**
 * Calls a scan in a worker thread of its own, where V8's coverage does not run, and gives back its findings; the thread
 * ends once it has answered.
 *
 * Called by the guard tests whose scan is the code of another package, once each (`browser-launch-tags.test.ts`,
 * `features/indexes/area-cover-crops.test.ts`).
 *
 * @param module - The module that exports the scan, as `new URL('./scan.ts', import.meta.url)`.
 * @param name - The name of the function the module exports.
 * @param args - The arguments to call it with, which the thread gets as a structured clone.
 * @returns The scan's findings, one line each.
 * @throws When the scan stopped, with the text of what stopped it; when the thread failed or ended before it answered.
 *
 * @example
 * ```ts
 * await findingsWithoutCoverage(new URL('./lib/browser-launch-scan.ts', import.meta.url), 'untaggedLaunchesInSpecs', [specs])
 * // => ["a.spec.ts:1 'taps' starts chromium without @chromium"]
 * ```
 */
export async function findingsWithoutCoverage(
  module: URL,
  name: string,
  args: readonly unknown[],
): Promise<string[]> {
  const thread = startScanThread(module)
  try {
    return await thread.findings(name, args)
  } finally {
    await thread.end()
  }
}

/**
 * Reads the address of the module that a thread of this module was started with.
 *
 * @param data - The thread's `workerData`.
 * @returns The address held under {@link SCAN_KEY}; none for the data of a thread that another module started.
 */
function moduleOf(data: unknown): string | undefined {
  const module = fieldOf(data, SCAN_KEY)
  return typeof module === 'string' ? module : undefined
}

const startedWith = isMainThread ? undefined : moduleOf(workerData)
// In a thread that this module started, the scan's module loads at once and each request is answered in turn
if (startedWith !== undefined) {
  const loading = import(startedWith)
  // A module that fails to load is reported to each request, never as a rejection that nobody listens to
  loading.catch(() => undefined)
  parentPort?.on('message', (message: unknown) => {
    const request = requestOf(message)
    // A message that is no request has no answer
    if (request === undefined) {
      return
    }
    void answerOf(loading, request.name, request.args).then((answer) => {
      parentPort?.postMessage({ id: request.id, ...answer })
    })
  })
}
