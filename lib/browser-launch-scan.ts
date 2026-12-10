import ts from 'typescript'

/**
 * The scan of `browser-launch-tags.test.ts`: it reads a spec of `tests/site/` with TypeScript's parser and names each
 * test that starts a browser by name without the tag that keeps it to that browser's project. It is a module of its own
 * so that the test can run it in a worker thread, where V8's coverage does not run (`findings-without-coverage.ts`):
 * under the coverage of CI the parser took 86 % of the test's time, up to 2.1 s (#567). The test hands it only the specs whose text holds {@link BROWSER_WORDS} and {@link LAUNCH_WORDS}.
 */

/** The browser types a test can start by name. */
const BROWSER_TYPES = new Set(['chromium', 'firefox', 'webkit'])

/** The methods of a browser type that start a browser of that type. */
const LAUNCHING_METHODS = new Set(['launch', 'launchPersistentContext'])

/** The tag that keeps a test to the project of Chromium, in its title or in its details. */
const KEEPS_TO_CHROMIUM = '@chromium'

/**
 * The words that a spec that starts a browser by name holds, whichever way it starts it: the name of a browser type.
 * A spec whose text holds none, or an escape that may write one (`text-words.ts`), is not parsed.
 */
export const BROWSER_WORDS = /\b(?:chromium|firefox|webkit)\b/u

/**
 * The words that a spec that starts a browser by name holds beside the name of the type: the method that starts it
 * (`launch`, `launchPersistentContext`). Under coverage the parser took 3.3 s of this test's 5 on a runner of CI, and 55
 * of the specs name a browser type (`browserName === 'webkit'`, a project's name) while few of them launch one: a spec
 * that lacks either word is not parsed.
 */
export const LAUNCH_WORDS = /\blaunch(?:PersistentContext)?\b/u

/** The calls that open a test, `test(` and `test.only(`: the callee's text. */
const TEST_CALL = /^test(?:\.only)?$/u

/** The calls that open a group of tests, `test.describe(` and its forms: the callee's text. */
const DESCRIBE_CALL = /^test\.describe(?:\.(?:only|serial|parallel))?$/u

/** A function of a spec that a test may call, with the body to look into. */
type FunctionNode =
  ts.FunctionDeclaration | ts.ArrowFunction | ts.FunctionExpression

/**
 * Tells which browser type a call starts, when it starts one by name.
 *
 * @param node - A node of a spec.
 * @returns The browser type (`chromium`, `firefox` or `webkit`) when the node is `<type>.launch(...)` or
 *   `<anything>.<type>.launchPersistentContext(...)`, `null` for any other node.
 *
 * @example
 * ```ts
 * browserLaunchedBy(callOf('chromium.launch(TOUCH_SCREEN)')) // => 'chromium'
 * ```
 */
function browserLaunchedBy(node: ts.Node): string | null {
  // Only a call of the form `<something>.<method>(...)` can start a browser
  if (
    !ts.isCallExpression(node) ||
    !ts.isPropertyAccessExpression(node.expression) ||
    !LAUNCHING_METHODS.has(node.expression.name.text)
  ) {
    return null
  }
  const owner = node.expression.expression
  // `chromium.launch(...)`, or `playwright.chromium.launch(...)`
  const type = ts.isIdentifier(owner)
    ? owner.text
    : ts.isPropertyAccessExpression(owner)
      ? owner.name.text
      : ''
  return BROWSER_TYPES.has(type) ? type : null
}

/**
 * Lists the functions a spec declares by name, the helpers that a test may call to start its browser (`openOnPhone`).
 *
 * @param sourceFile - The parsed spec.
 * @returns Each function's name with its node: a declaration, or a constant holding an arrow or function expression.
 */
function functionsOf(sourceFile: ts.SourceFile): Map<string, FunctionNode> {
  const functions = new Map<string, FunctionNode>()
  const visit = (node: ts.Node): void => {
    // `function openOnPhone() {}`
    if (ts.isFunctionDeclaration(node) && node.name !== undefined) {
      functions.set(node.name.text, node)
    }
    // `const openOnPhone = async () => {}`
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer !== undefined &&
      (ts.isArrowFunction(node.initializer) ||
        ts.isFunctionExpression(node.initializer))
    ) {
      functions.set(node.name.text, node.initializer)
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return functions
}

/**
 * Lists the browser types that the code under a node starts: by a launch in it, or by a call of a function of the spec
 * that starts one.
 *
 * @param node - The body of a test, or of a helper.
 * @param launchers - The functions of the spec known to start a browser, each with the types it starts.
 * @returns The browser types started, in the order they are met.
 */
function browsersStartedUnder(
  node: ts.Node,
  launchers: ReadonlyMap<string, ReadonlySet<string>>,
): Set<string> {
  const started = new Set<string>()
  const visit = (child: ts.Node): void => {
    const launched = browserLaunchedBy(child)
    // A launch by name
    if (launched !== null) {
      started.add(launched)
    }
    // A call of a helper that starts a browser
    if (ts.isCallExpression(child) && ts.isIdentifier(child.expression)) {
      // Each type that helper starts
      for (const type of launchers.get(child.expression.text) ?? []) {
        started.add(type)
      }
    }
    ts.forEachChild(child, visit)
  }
  visit(node)
  return started
}

/**
 * Finds the functions of a spec that start a browser, through the functions they call: a helper that calls a helper
 * that launches starts a browser too.
 *
 * @param functions - The functions of the spec ({@link functionsOf}).
 * @returns The functions that start a browser, each with the browser types it starts.
 */
function launchersOf(
  functions: ReadonlyMap<string, FunctionNode>,
): Map<string, Set<string>> {
  const launchers = new Map<string, Set<string>>()
  let isGrowing = true
  // Each round may find a function that calls the ones found in the round before; it ends when a round finds none
  while (isGrowing) {
    isGrowing = false
    // Each function of the spec
    for (const [name, fn] of functions) {
      const started = browsersStartedUnder(fn, launchers)
      // A function that starts a type no round has seen it start yet
      if (started.size > (launchers.get(name)?.size ?? 0)) {
        launchers.set(name, started)
        isGrowing = true
      }
    }
  }
  return launchers
}

/**
 * Tells whether the arguments of a `test(` or `test.describe(` call keep it to Chromium: the tag is in its title, or in
 * the `tag` of its details.
 *
 * @param call - A call of `test` or `test.describe`.
 * @returns Whether `@chromium` is in the title (a string, or a template with the tag in it) or in the details' `tag`.
 */
function keepsToChromium(call: ts.CallExpression): boolean {
  const [title, details] = call.arguments
  // The tag in the title, as `found-colour-misc.spec.ts` writes it
  if (title?.getText().includes(KEEPS_TO_CHROMIUM) === true) {
    return true
  }
  // The tag in the details, as `{ tag: '@chromium' }` or `{ tag: ['@desktop', '@chromium'] }`
  return (
    details !== undefined &&
    ts.isObjectLiteralExpression(details) &&
    details.properties.some(
      (property) =>
        ts.isPropertyAssignment(property) &&
        property.name.getText() === 'tag' &&
        property.initializer.getText().includes(KEEPS_TO_CHROMIUM),
    )
  )
}

/**
 * Describes the one fault of a test: it starts a browser by name that no tag keeps it to the project of.
 *
 * @param type - The browser type the test starts.
 * @param isKept - Whether `@chromium` keeps the test to Chromium's project.
 * @returns The words of the fault, or `null` when there is none: Chromium, and the test is kept to it.
 */
function faultOf(type: string, isKept: boolean): string | null {
  // Chromium has a tag that keeps a test to its project
  if (type === 'chromium') {
    return isKept ? null : 'without @chromium'
  }
  return "and no tag keeps a test to its project: start the project's own browser with playwright[browserName]"
}

/**
 * Lists the faults of one test: each browser it starts by name that it is not kept to the project of.
 *
 * @param call - The `test(` call.
 * @param isKept - Whether `@chromium` keeps the test to Chromium's project (its own, or a group's round it).
 * @param launchers - The functions of the spec that start a browser.
 * @returns One line for each fault, as `file:line title starts <type> <fault>`.
 */
function faultsOfTest(
  call: ts.CallExpression,
  isKept: boolean,
  launchers: ReadonlyMap<string, ReadonlySet<string>>,
): string[] {
  const body = call.arguments.at(-1)
  const started =
    body === undefined
      ? new Set<string>()
      : browsersStartedUnder(body, launchers)
  const sourceFile = call.getSourceFile()
  const { line } = sourceFile.getLineAndCharacterOfPosition(call.getStart())
  const title = call.arguments[0]?.getText().slice(0, 60) ?? ''
  return [...started].flatMap((type) => {
    const fault = faultOf(type, isKept)
    return fault === null
      ? []
      : [
          `${sourceFile.fileName}:${String(line + 1)} ${title} starts ${type} ${fault}`,
        ]
  })
}

/**
 * Lists the tests of a spec that start a browser by name without being kept to its project.
 *
 * Called through {@link untaggedLaunchesInSpecs} on the specs of `tests/site/` that hold the words of a launch, and by
 * the tests of `browser-launch-tags.test.ts` on the wrong files that show the rule fails.
 *
 * @param file - The spec's name, for the findings.
 * @param text - The spec's text.
 * @returns One line for each fault of a test, with the reason when no tag can help.
 *
 * @example
 * ```ts
 * untaggedLaunchesIn('a.spec.ts', "test('taps', async () => { await chromium.launch() })")
 * // => ["a.spec.ts:1 'taps' starts chromium without @chromium"]
 * ```
 */
export function untaggedLaunchesIn(file: string, text: string): string[] {
  const sourceFile = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  )
  const launchers = launchersOf(functionsOf(sourceFile))
  const found: string[] = []
  const visit = (node: ts.Node, isKept: boolean): void => {
    const callee = ts.isCallExpression(node) ? node.expression.getText() : ''
    // A test: its faults are listed, and no test holds another
    if (ts.isCallExpression(node) && TEST_CALL.test(callee)) {
      found.push(
        ...faultsOfTest(node, isKept || keepsToChromium(node), launchers),
      )
      return
    }
    // A group that says `@chromium` keeps the tests inside it
    const isKeptInside =
      isKept ||
      (ts.isCallExpression(node) &&
        DESCRIBE_CALL.test(callee) &&
        keepsToChromium(node))
    ts.forEachChild(node, (child) => {
      visit(child, isKeptInside)
    })
  }
  visit(sourceFile, false)
  return found
}

/**
 * Lists the tests of some specs that start a browser by name without being kept to its project: the scan of
 * {@link untaggedLaunchesIn} on each spec, in their order.
 *
 * Called in a worker thread by the test of every spec of `tests/site/`, with the texts of the specs that hold the words
 * of a launch.
 *
 * @param specs - Each spec's name and text.
 * @returns One line for each fault of a test of the specs.
 *
 * @example
 * ```ts
 * untaggedLaunchesInSpecs([{ file: 'a.spec.ts', text: "test('taps', async () => { await chromium.launch() })" }])
 * // => ["a.spec.ts:1 'taps' starts chromium without @chromium"]
 * ```
 */
export function untaggedLaunchesInSpecs(
  specs: readonly { readonly file: string; readonly text: string }[],
): string[] {
  return specs.flatMap(({ file, text }) => untaggedLaunchesIn(file, text))
}
