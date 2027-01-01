import { Worker } from 'node:worker_threads'

import { afterAll, expect, test } from 'vitest'

import { createProjectScanner } from './code-rules.ts'
import type { FileShare, RuleFindings, RuleName } from './code-rules.ts'

/**
 * The owner's code rules, applied to every file the project has. The rules are in `code-rules.ts`, and the scan of the
 * project's own files runs in a worker thread (`code-rules-worker.ts`): the TypeScript parser is what the scan costs,
 * and under V8's coverage, which every shard of CI runs with, it is five times slower than it is without (the one test
 * that read all 2,200 files took 24 s of its 60, and the file raised its own limit to pass). The worker measures no
 * coverage, and none of what it runs is a file the coverage is for, so the same files are read by the same rules. Each
 * rule is a test of its own, so that a failure names its rule, and each reads only the files whose text can hold what
 * the rule looks for; the worker keeps the tree of a file it parsed for the rules after.
 *
 * The tests after the five run the same scan on wrong files, one of each kind, and on files that hold none of a rule's
 * words, so that a rule that stops finding what it looks for, or a gate that leaves out a file it should read, fails
 * here and not by a project that passes unseen.
 */

/** What the worker answers: the request's number, and the rule's findings or the text of what stopped the scan. */
type Answer = ({ id: number } & RuleFindings) | { id: number; error: string }

/** A request that waits for its answer: the worker it was posted to, and the way to settle the test's promise. */
interface Waiting {
  readonly thread: Worker
  readonly resolve: (findings: RuleFindings) => void
  readonly reject: (cause: Error) => void
}

/** What the tests ask of a worker thread that scans: one rule on the project's files, or on a share of them. */
interface RuleClient {
  /**
   * Asks the worker for one rule's findings on the project's files, or on one share of them.
   *
   * @param rule - The rule's name.
   * @param share - The share of the files to read; every file unless given.
   * @returns What the rule read and found.
   * @throws When the scan stopped in the worker, with the text of its error; when the worker failed or exited, with the
   *   cause, at once.
   */
  readonly scan: (rule: RuleName, share?: FileShare) => Promise<RuleFindings>
  /**
   * Ends the worker, if one is running.
   *
   * @returns Nothing once the worker has ended.
   */
  readonly stop: () => Promise<void>
}

/**
 * Makes the client of a worker thread that scans the project's files: it starts the worker when the first request comes,
 * numbers each request so that the answer to one that timed out is never taken for the answer to the next, and, when the
 * worker fails or exits (a throw as it starts, a crash), rejects every request that waits for it at once with the cause
 * and starts a worker anew for the next request. A client that kept the dead worker would let each test wait out its
 * 5 s and say only "Test timed out".
 *
 * @param startWorker - Starts a worker thread; called again for the request that follows a worker that is gone.
 * @returns The client.
 *
 * @example
 * ```ts
 * const client = createRuleClient(() => new Worker(new URL('./code-rules-worker.ts', import.meta.url)))
 * await client.scan('branches', { index: 0, of: 3 }) // => { filesRead: 660, findings: [] }
 * ```
 */
function createRuleClient(startWorker: () => Worker): RuleClient {
  let thread: Worker | undefined
  let requestsMade = 0
  const waiting = new Map<number, Waiting>()
  /**
   * Fails every request that waits for a worker that is gone.
   *
   * @param lost - The worker that failed or exited.
   * @param cause - Why it is gone.
   */
  const lose = (lost: Worker, cause: Error): void => {
    // The next request starts a worker anew
    if (thread === lost) {
      thread = undefined
    }
    // Each request posted to this worker fails with the cause; a request posted to a newer worker keeps waiting
    for (const [id, request] of waiting) {
      // A request that waits for another worker is not this one's
      if (request.thread === lost) {
        waiting.delete(id)
        request.reject(cause)
      }
    }
  }
  /**
   * Starts a worker and listens to it.
   *
   * @returns The worker.
   */
  const start = (): Worker => {
    const started = startWorker()
    started.on('message', (answer: Answer) => {
      const request = waiting.get(answer.id)
      // An answer to a request that nobody waits for (one that timed out) is let pass
      if (request === undefined) {
        return
      }
      waiting.delete(answer.id)
      // A scan that stopped says why
      if ('error' in answer) {
        request.reject(new Error(answer.error))
        return
      }
      request.resolve({
        filesRead: answer.filesRead,
        findings: answer.findings,
      })
    })
    started.on('error', (error) => {
      lose(started, error)
    })
    started.on('exit', (code) => {
      lose(
        started,
        new Error(
          `The code rules worker exited with code ${code} before it answered`,
        ),
      )
    })
    return started
  }
  return {
    scan: async (rule, share) => {
      thread ??= start()
      const target = thread
      requestsMade += 1
      const id = requestsMade
      return new Promise<RuleFindings>((resolve, reject) => {
        waiting.set(id, { thread: target, resolve, reject })
        target.postMessage({ id, rule, share })
      })
    },
    stop: async (): Promise<void> => {
      await thread?.terminate()
    },
  }
}

/** The worker that scans the project's files, started when the first test asks it for a rule. */
const projectScanner = createRuleClient(
  () =>
    new Worker(new URL('./code-rules-worker.ts', import.meta.url), {
      execArgv: [],
    }),
)

afterAll(async () => {
  await projectScanner.stop()
})

/**
 * Asks the worker thread for one rule's findings on the project's files, or on one share of them.
 *
 * @param rule - The rule's name.
 * @param share - The share of the files to read; every file unless given.
 * @returns What the rule read and found.
 * @throws When the scan stopped in the worker, with the text of its error.
 *
 * @example
 * ```ts
 * await scanProject('branches', { index: 0, of: 3 }) // => { filesRead: 660, findings: [] }
 * ```
 */
async function scanProject(
  rule: RuleName,
  share?: FileShare,
): Promise<RuleFindings> {
  return projectScanner.scan(rule, share)
}

/**
 * How many shares the rules that read most of the files are asked for: each share is a test of its own, so that no test
 * carries the whole scan. A scan that grows with the project asks for more shares, never for a longer limit.
 */
const SHARES = 3

test('the scan finds the source files, the tests and the components of the project, and reads each file once for the rules after it', async () => {
  // Arrange
  const rule = 'project-files'

  // Act
  const { filesRead } = await scanProject(rule)

  // Assert
  // A scan that found no file would pass on nothing
  expect(filesRead).toBeGreaterThan(1000)
})

// Each share of the files is a test of its own
for (let index = 0; index < SHARES; index++) {
  test(`each exported function, class and constant of the project has a docstring, and each function has its @param, @returns, @throws and @example (share ${index + 1} of ${SHARES})`, async () => {
    // Arrange
    const rule = 'docstrings'

    // Act
    const { filesRead, findings } = await scanProject(rule, {
      index,
      of: SHARES,
    })

    // Assert
    // A scan that read no file with an export would pass on nothing
    expect(filesRead).toBeGreaterThan(100)
    expect(findings).toEqual([])
  })
}

test('no docstring of the project names one of its symbols in backticks where {@link} is the rule', async () => {
  // Arrange
  const rule = 'backticked-symbols'

  // Act
  const { filesRead, findings } = await scanProject(rule)

  // Assert
  // A scan that read no file would pass on nothing
  expect(filesRead).toBeGreaterThan(100)
  expect(findings).toEqual([])
})

// Each share of the files is a test of its own
for (let index = 0; index < SHARES; index++) {
  test(`each if, loop and switch of the project has a comment before it (share ${index + 1} of ${SHARES})`, async () => {
    // Arrange
    const rule = 'branches'

    // Act
    const { filesRead, findings } = await scanProject(rule, {
      index,
      of: SHARES,
    })

    // Assert
    // A scan that read no file with a branch would pass on nothing
    expect(filesRead).toBeGreaterThan(100)
    expect(findings).toEqual([])
  })
}

test('no test of the project calls it, skips or focuses a test, lacks its Arrange, Act and Assert comments, opens its title with what the code returns, or takes the expected value of an assertion from another file of the project', async () => {
  // Arrange
  const rule = 'test-rules'

  // Act
  const { filesRead, findings } = await scanProject(rule)

  // Assert
  // A scan that found no test file would pass on nothing
  expect(filesRead).toBeGreaterThan(100)
  expect(findings).toEqual([])
})

test('each .astro component of the project opens with a docstring that has an @example', async () => {
  // Arrange
  const rule = 'astro-docstrings'

  // Act
  const { filesRead, findings } = await scanProject(rule)

  // Assert
  // A scan that found no component would pass on nothing
  expect(filesRead).toBeGreaterThan(0)
  expect(findings).toEqual([])
})

test('a worker that throws as it starts fails each request at once with the cause, and a worker is started anew for the request after', async () => {
  // Arrange
  let workersStarted = 0
  const client = createRuleClient(() => {
    workersStarted += 1
    return new Worker("throw new Error('the worker cannot start')", {
      eval: true,
      execArgv: [],
    })
  })

  // Act
  const first = client.scan('docstrings')
  await expect(first).rejects.toThrow('the worker cannot start')
  const second = client.scan('branches')
  await expect(second).rejects.toThrow('the worker cannot start')

  // Assert
  // The second request did not wait on the dead worker: a worker was started for it
  expect(workersStarted).toBe(2)
})

test('a worker that exits before it answers fails the waiting request at once with its exit code', async () => {
  // Arrange
  const client = createRuleClient(
    () => new Worker('process.exit(3)', { eval: true, execArgv: [] }),
  )

  // Act
  const request = client.scan('test-rules')

  // Assert
  await expect(request).rejects.toThrow(
    'The code rules worker exited with code 3 before it answered',
  )
})

test('a worker that answers with the text of a stopped scan fails that request alone, and the worker stays', async () => {
  // Arrange
  let workersStarted = 0
  const client = createRuleClient(() => {
    workersStarted += 1
    return new Worker(
      [
        "const { parentPort } = require('node:worker_threads')",
        'parentPort.on("message", ({ id, rule }) => {',
        '  parentPort.postMessage(rule === "branches" ? { id, error: "the scan stopped" } : { id, filesRead: 7, findings: [] })',
        '})',
      ].join('\n'),
      { eval: true, execArgv: [] },
    )
  })

  // Act
  const stopped = client.scan('branches')
  await expect(stopped).rejects.toThrow('the scan stopped')
  const answered = await client.scan('docstrings')
  await client.stop()

  // Assert
  expect(answered).toEqual({ filesRead: 7, findings: [] })
  expect(workersStarted).toBe(1)
})

/**
 * Scans a few files written for a test with one rule.
 *
 * @param rule - The rule's name.
 * @param texts - Each file's path, with the text it holds.
 * @returns What the rule read and found in those files.
 *
 * @example
 * ```ts
 * scanFiles('branches', { 'lib/a.ts': 'if (x) {}' }) // => { filesRead: 1, findings: ['lib/a.ts:1 if (x) {}'] }
 * ```
 */
function scanFiles(
  rule: RuleName,
  texts: Readonly<Record<string, string>>,
): RuleFindings {
  return createProjectScanner(
    Object.keys(texts),
    (file) => texts[file] ?? '',
  )(rule)
}

test('the docstring rule names an exported function, class and constant with no docstring, and each part of a function that its docstring lacks', () => {
  // Arrange
  const texts = {
    'lib/undocumented.ts': [
      'export function undocumented() {}',
      'export class Undocumented {}',
      'export const UNDOCUMENTED = 1',
      '',
    ].join('\n'),
    'lib/incomplete.ts': [
      '/** Adds one to a number. */',
      'export function addOne(value: number): number {',
      '  return value + 1',
      '}',
      '',
      '/**',
      ' * Fails whatever it is asked.',
      ' *',
      ' * @returns Never.',
      ' * @example',
      ' * fail()',
      ' */',
      'export function fail(): never {',
      "  throw new Error('no')",
      '}',
      '',
    ].join('\n'),
    'lib/complete.ts': [
      '/**',
      ' * Adds one to a number.',
      ' *',
      ' * @param value - The number.',
      ' * @returns The number and one more.',
      ' * @example',
      ' * addOne(1) // => 2',
      ' */',
      'export function addOne(value: number): number {',
      '  return value + 1',
      '}',
      '',
    ].join('\n'),
  }

  // Act
  const { filesRead, findings } = scanFiles('docstrings', texts)

  // Assert
  expect(filesRead).toBe(3)
  expect(findings).toEqual([
    'lib/undocumented.ts:1 undocumented: no docstring',
    'lib/undocumented.ts:2 Undocumented: no docstring',
    'lib/undocumented.ts:3 constant: no docstring',
    'lib/incomplete.ts:2 addOne: no @param value',
    'lib/incomplete.ts:2 addOne: no @returns',
    'lib/incomplete.ts:2 addOne: no @example',
    'lib/incomplete.ts:13 fail: no @throws',
  ])
})

test('the docstring rule reads an export spelt the way a reader would not think of first: glued to the statement before it, as the default, async, or only declared, and in a file of components', () => {
  // Arrange
  const texts = {
    'lib/glued.ts': 'const a = 1;export function glued() {}\n',
    'lib/default.ts': 'export default function () {}\n',
    'lib/async.ts': 'export async function later() {}\n',
    'lib/declared.ts': 'export declare function declared(): void\n',
    'lib/Component.tsx': 'export const Component = () => <p>Hi</p>\n',
  }

  // Act
  const { filesRead, findings } = scanFiles('docstrings', texts)

  // Assert
  expect(filesRead).toBe(5)
  expect(findings).toEqual([
    'lib/glued.ts:1 glued: no docstring',
    'lib/default.ts:1 default: no docstring',
    'lib/async.ts:1 later: no docstring',
    'lib/declared.ts:1 declared: no docstring',
    'lib/Component.tsx:1 Component: no docstring',
  ])
})

test('the docstring rule reads a file that writes export, even through an escape, and leaves out a file that exports nothing', () => {
  // Arrange
  const texts = {
    'lib/exports.ts': 'export const NAME = 1\n',
    'lib/escaped.ts': "const name = 'ex\\u0070ort'\n",
    'lib/private.ts': 'const NAME = 1\nfunction name() {}\n',
  }

  // Act
  const { filesRead } = scanFiles('docstrings', texts)

  // Assert
  expect(filesRead).toBe(2)
})

test('the backticked-symbols rule names a docstring that writes in backticks a name that a file of the project exports or an Astro component carries, and none that writes another word or the name of a route that Astro asks for', () => {
  // Arrange
  const texts = {
    'lib/probe-widget.ts': 'export function ProbeWidget() {}\n',
    'pages/post.ts': 'export function getStaticPaths() {}\n',
    'components/ProbeCard.astro': '---\n/** A card. */\n---\n<p />\n',
    'lib/notes.ts': [
      '/** Wraps `ProbeWidget`, draws a `ProbeCard`, and is no `plain` word. */',
      'const wrapped = 1',
      '/**',
      ' * Written for `getStaticPaths` of a page, and for `ProbeWidget()` too.',
      ' */',
      'const written = 2',
      '',
    ].join('\n'),
  }

  // Act
  const { findings } = scanFiles('backticked-symbols', texts)

  // Assert
  expect(findings).toEqual([
    'lib/notes.ts:1 `ProbeWidget`',
    'lib/notes.ts:1 `ProbeCard`',
    'lib/notes.ts:4 `ProbeWidget()`',
  ])
})

test('the comment rule names an if, a for, a while, a do and a switch with no comment before it, and none that has one, nor an else if', () => {
  // Arrange
  const texts = {
    'lib/uncommented.ts': [
      'export function pick(values: number[]): number {',
      '  if (values.length > 0) { values.pop() }',
      '  for (const value of values) { void value }',
      '  while (values.length > 5) { values.pop() }',
      '  do { values.pop() } while (values.length > 9)',
      '  switch (values.length) { default: return 0 }',
      '  return 1',
      '}',
      '',
    ].join('\n'),
    'lib/commented.ts': [
      'export function pick(values: number[]): number {',
      '  // An empty list has nothing to drop',
      '  if (values.length === 0) {',
      '    values.pop()',
      '  } else if (values.length === 1) {',
      '    values.pop()',
      '  }',
      '  // Each value is looked at once',
      '  for (const value of values) { void value }',
      '  /* The loop runs while the list is long */',
      '  while (values.length > 5) { values.pop() }',
      '  // The list is cut once more',
      '  do { values.pop() } while (values.length > 9)',
      '  // The length picks the answer',
      '  switch (values.length) { default: return 0 }',
      '}',
      '',
    ].join('\n'),
  }

  // Act
  const { filesRead, findings } = scanFiles('branches', texts)

  // Assert
  expect(filesRead).toBe(2)
  expect(findings).toEqual([
    'lib/uncommented.ts:2 if (values.length > 0) { values.pop() }',
    'lib/uncommented.ts:3 for (const value of values) { void value }',
    'lib/uncommented.ts:4 while (values.length > 5) { values.pop() }',
    'lib/uncommented.ts:5 do { values.pop() } while (values.length > 9)',
    'lib/uncommented.ts:6 switch (values.length) { default: return 0 }',
  ])
})

test('the comment rule reads a branch spelt the way a reader would not think of first: with no space, after a string and a semicolon, inside an else, as a for await, and as a do with no braces', () => {
  // Arrange
  const texts = {
    'lib/glued.ts':
      "export function f(x: number): void {\n  'a';if(x){return}else{if(x){return}}\n}\n",
    'lib/for-await.ts':
      'export async function f(y: AsyncIterable<number>): Promise<void> {\n  for await(const v of y){void v}\n}\n',
    'lib/do.ts':
      'export function f(x: number): void {\n  do x--;while(x>0)\n}\n',
    'lib/switch.ts':
      'export function f(x: number): void {\n  switch(x){case 1:break}\n}\n',
  }

  // Act
  const { filesRead, findings } = scanFiles('branches', texts)

  // Assert
  expect(filesRead).toBe(4)
  expect(findings).toEqual([
    'lib/glued.ts:2 if(x){return}else{if(x){return}}',
    'lib/glued.ts:2 if(x){return}',
    'lib/for-await.ts:2 for await(const v of y){void v}',
    'lib/do.ts:2 do x--;while(x>0)',
    'lib/switch.ts:2 switch(x){case 1:break}',
  ])
})

test('the comment rule reads a file that writes a branch keyword, even through an escape, and leaves out a file that writes none', () => {
  // Arrange
  const texts = {
    'lib/branches.ts':
      'export const run = (x: number) => { if (x) return 1 }\n',
    'lib/escaped.ts': "const keyword = 'sw\\u0069tch'\n",
    'lib/flat.ts': 'export const NAME = 1\nexport const OTHER = 2\n',
  }

  // Act
  const { filesRead } = scanFiles('branches', texts)

  // Assert
  expect(filesRead).toBe(2)
})

test('the test rule names a short form of test, a skipped or focused test, a test without its three comments, a title that opens with what the code returns, toBeInTheDocument, and an expected value taken from another file', () => {
  // Arrange
  const texts = {
    'lib/wrong.test.ts': [
      "import { expect, test } from 'vitest'",
      "import { EXPECTED } from './expected.ts'",
      '',
      "it('adds', () => {})",
      "test.skip('is postponed', () => {})",
      "test('returns the sum', () => {",
      '  expect(1).toBe(1)',
      '})',
      "test('shows the label', () => {",
      '  // Arrange',
      '  // Act',
      '  // Assert',
      '  expect(document.body).toBeInTheDocument()',
      '})',
      "test('adds one', () => {",
      '  // Arrange',
      '  // Act',
      '  // Assert',
      '  expect(1 + 1).toBe(EXPECTED)',
      '})',
      '',
    ].join('\n'),
    'lib/right.test.ts': [
      "import { expect, test } from 'vitest'",
      '',
      "test('adds one to a number', () => {",
      '  // Arrange',
      '  const one = 1',
      '',
      '  // Act',
      '  const sum = one + 1',
      '',
      '  // Assert',
      '  expect(sum).toBe(2)',
      '})',
      '',
    ].join('\n'),
  }

  // Act
  const { filesRead, findings } = scanFiles('test-rules', texts)

  // Assert
  expect(filesRead).toBe(2)
  expect(findings).toEqual([
    'lib/wrong.test.ts:4 calls it(',
    'lib/wrong.test.ts:5 calls test.skip(',
    'lib/wrong.test.ts:6 has a test body without // Arrange, // Act, // Assert in order',
    'lib/wrong.test.ts:6 has a test whose title opens with what the code returns: returns the sum',
    'lib/wrong.test.ts:13 asserts with toBeInTheDocument, where toBeVisible is the word',
    'lib/wrong.test.ts:19 takes the expected value of an assertion from another file of the project: EXPECTED',
  ])
})

test('the Astro rule names a component that opens with no docstring or with one that has no @example, and none that opens with a complete one', () => {
  // Arrange
  const texts = {
    'components/Bare.astro': '---\nconst title = "A"\n---\n<p>{title}</p>\n',
    'components/Short.astro':
      '---\n/** A title. */\nconst title = "A"\n---\n<p />\n',
    'components/Whole.astro': [
      '---',
      '/**',
      ' * A title.',
      ' *',
      ' * @example',
      ' * <Whole />',
      ' */',
      'const title = "A"',
      '---',
      '<p>{title}</p>',
      '',
    ].join('\n'),
  }

  // Act
  const { filesRead, findings } = scanFiles('astro-docstrings', texts)

  // Assert
  expect(filesRead).toBe(3)
  expect(findings).toEqual(['components/Bare.astro', 'components/Short.astro'])
})
