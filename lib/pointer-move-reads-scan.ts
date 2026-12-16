import ts from 'typescript'

/**
 * The scan of `pointer-move-reads.test.ts`. React draws what a continuous event brings (a move, a hover, a wheel, an
 * event a spec dispatches) in a task of its scheduler after the event, so a read of the page made at once can come
 * before the drawing: the node graph's status was read 4.8 ms after a move in WebKit, a red of the daily runs (#1053).
 * This scan reads a spec of `tests/site/` or `tests/walk/` with TypeScript's parser and names each read of the page
 * that comes right after a pointer's move, with no wait for the page's answer between them (#1081).
 *
 * It reads statements, not lines: a call written over several lines, a comment, a statement that awaits nothing and a
 * wait on the wall's clock between the move and the read hide nothing. A call of a function of the spec that may end
 * on a move moves as the move does (the red's own `dragLine`, with the button held). After any other call (a wait for
 * the page's answer, an `expect` that retries, a press, a release, a key) a read reads what that call brought: a press
 * and a release are discrete events, which React draws before their dispatch returns. A read made through a function
 * of the spec, and a move made through a function of another module, are past its reach.
 *
 * It is a module of its own so that the test can run it in a worker thread, where V8's coverage does not run
 * (`findings-without-coverage.ts`); the test hands it only the specs whose text holds {@link MOVE_WORDS}.
 */

/**
 * How a spec writes the calls that move the pointer: `.hover(`, `.dispatchEvent(`, `mouse.move(` and `mouse.wheel(`,
 * with or without spaces and an optional chain. A spec whose text holds none, or an escape that may write one
 * (`text-words.ts`), is not parsed. A function of the spec that ends on a move holds one in its own body.
 */
export const MOVE_WORDS =
  /\.\s*(?:hover|dispatchEvent)\b|\bmouse\s*\??\.\s*(?:move|wheel)\b/u

/** The calls that read the page once and do not retry: Playwright's reads of a locator, an element or the page. */
const READS: ReadonlySet<string> = new Set([
  'allInnerTexts',
  'allTextContents',
  'ariaSnapshot',
  'boundingBox',
  'count',
  'evaluate',
  'evaluateAll',
  'evaluateHandle',
  'getAttribute',
  'innerHTML',
  'innerText',
  'inputValue',
  'isChecked',
  'isDisabled',
  'isEditable',
  'isEnabled',
  'isHidden',
  'isVisible',
  'screenshot',
  'textContent',
  '$eval',
  '$$eval',
])

/**
 * The reads that run a function in the page. One whose value the test drops acts and reads nothing (a focus), and
 * one whose function dispatches an event moves as `dispatchEvent()` does.
 */
const PAGE_FUNCTIONS: ReadonlySet<string> = new Set([
  'evaluate',
  'evaluateAll',
  'evaluateHandle',
  '$eval',
  '$$eval',
])

/** A pointer's move whose answer the page may not have drawn yet: the call that made it, and its line. */
interface Move {
  readonly call: string
  readonly line: number
}

/** Where one path through a function stands: a move waits for the page's answer, or `null` when none does. */
type PathState = Move | null

/** A function of a spec: a declaration, a method, an accessor, a constructor, or a function expression or arrow. */
type FunctionNode = ts.FunctionLikeDeclaration

/** What the walk of one function of a spec found. */
interface FunctionWalk {
  /** Each read of the function's own that comes right after a move of its own, as `file:line what`. */
  readonly findings: string[]
  /** How each path through the function ends: at its last statement, or at a `return`. */
  readonly exits: PathState[]
  /** Whether the function is the block of an `expect` that retries it (`toPass()`, `expect.poll()`), so its reads retry. */
  readonly isRetried: boolean
}

/** What the walk of one spec keeps: its file, its tree, its functions by name, and each function's walk once made. */
interface Spec {
  readonly file: string
  readonly sourceFile: ts.SourceFile
  readonly functions: ReadonlyMap<string, readonly FunctionNode[]>
  /** The walk of each function walked so far; `walking` while its own walk calls it. */
  readonly walks: Map<FunctionNode, FunctionWalk | 'walking'>
}

/**
 * What a call that a statement awaits does, with the call's name for a move and a read: it moves the pointer, reads
 * the page, waits on the wall's clock, or does anything else, after which a read reads what that call brought.
 */
type Step =
  | { readonly kind: 'move' | 'read'; readonly call: string }
  | { readonly kind: 'wall-clock' | 'other' }

/**
 * Leaves out what wraps an expression and changes nothing of its value: parentheses, `!`, `as` and `satisfies`.
 *
 * @param expression - An expression of a spec.
 * @returns The expression inside the wrapping.
 */
function unwrapped(expression: ts.Expression): ts.Expression {
  let inner = expression
  // Each wrapping in turn, from the outside in
  while (
    ts.isParenthesizedExpression(inner) ||
    ts.isNonNullExpression(inner) ||
    ts.isAsExpression(inner) ||
    ts.isSatisfiesExpression(inner)
  ) {
    inner = inner.expression
  }
  return inner
}

/**
 * Gives the line of a node, counted from 1.
 *
 * @param node - A node of the spec.
 * @param spec - The spec.
 * @returns The line its first character stands on.
 */
function lineOf(node: ts.Node, spec: Spec): number {
  return (
    spec.sourceFile.getLineAndCharacterOfPosition(
      node.getStart(spec.sourceFile),
    ).line + 1
  )
}

/**
 * Joins the states of several paths, each once.
 *
 * @param states - The states, with repeats.
 * @returns Each state once, in the order first met.
 */
function distinct(states: readonly PathState[]): PathState[] {
  const byKey = new Map<string, PathState>()
  // A state is known by its move's call and line
  for (const state of states) {
    byKey.set(
      state === null ? 'answered' : `${state.call}:${String(state.line)}`,
      state,
    )
  }
  return [...byKey.values()]
}

/** The combinators of promises whose array of calls a statement awaits as steps of its own. */
const PROMISE_COMBINATORS = new Set(['all', 'allSettled', 'any', 'race'])

/**
 * Gives the calls that one awaited call stands for: each call in the array of a combinator of promises
 * (`Promise.all([panel.innerText(), panel.boundingBox()])` reads the page twice, and waits for nothing between), or the
 * call itself.
 *
 * {@link awaitedCalls} calls it for each call a statement awaits.
 *
 * @param call - An awaited call.
 * @returns The calls it stands for, in the order they are written.
 *
 * @example
 * ```ts
 * callsItStandsFor(promiseAllOfTwoReads) // => [the first read, the second read]
 * ```
 */
function callsItStandsFor(call: ts.CallExpression): ts.CallExpression[] {
  const callee = unwrapped(call.expression)
  const [first] = call.arguments
  const isCombinator =
    ts.isPropertyAccessExpression(callee) &&
    ts.isIdentifier(callee.expression) &&
    callee.expression.text === 'Promise' &&
    PROMISE_COMBINATORS.has(callee.name.text)
  // A combinator's array holds the calls that run; anything else is the call alone
  return isCombinator &&
    first !== undefined &&
    ts.isArrayLiteralExpression(first)
    ? first.elements.map(unwrapped).filter(ts.isCallExpression)
    : [call]
}

/**
 * Lists the calls that a statement awaits, in the order they run: an awaited call after the awaited calls inside it,
 * and a call that a function returns without awaiting it last, since its caller awaits it.
 *
 * @param node - A statement, or the expression a function returns; nothing for a `return` with no value.
 * @param isReturned - Whether the node is what a function returns.
 * @returns The calls, in the order they run. A function written inside the node runs later or in the page, and its
 *   own walk reads it.
 */
function awaitedCalls(
  node: ts.Node | undefined,
  isReturned: boolean,
): ts.CallExpression[] {
  const calls: ts.CallExpression[] = []
  const visit = (child: ts.Node): void => {
    // A function inside the statement is no step of it
    if (ts.isFunctionLike(child)) {
      return
    }
    ts.forEachChild(child, visit)
    const awaited = ts.isAwaitExpression(child)
      ? unwrapped(child.expression)
      : undefined
    // An awaited call runs once the calls inside it have run
    if (awaited !== undefined && ts.isCallExpression(awaited)) {
      calls.push(...callsItStandsFor(awaited))
    }
  }
  // A return with no value awaits nothing
  if (node === undefined) {
    return calls
  }
  visit(node)
  const returned = isReturned && ts.isExpression(node) ? unwrapped(node) : node
  // A call returned unawaited runs last, awaited by the function's caller
  if (isReturned && ts.isCallExpression(returned)) {
    calls.push(returned)
  }
  return calls
}

/**
 * Tells whether a node is a function with code of its own: a declaration, a method, an accessor, a constructor, or a
 * function expression or arrow.
 *
 * @param node - A node of a spec.
 * @returns Whether it is such a function; a signature of a type is not.
 */
function isFunction(node: ts.Node): node is FunctionNode {
  return (
    ts.isFunctionDeclaration(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isGetAccessorDeclaration(node) ||
    ts.isSetAccessorDeclaration(node) ||
    ts.isConstructorDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isArrowFunction(node)
  )
}

/**
 * Tells whether code dispatches an event: a call of `dispatchEvent` anywhere in it.
 *
 * @param node - The code of a function that runs in the page.
 * @returns Whether it calls `dispatchEvent`.
 */
function holdsADispatch(node: ts.Node): boolean {
  // A call of dispatchEvent, on an element, the document or the window
  if (
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    node.expression.name.text === 'dispatchEvent'
  ) {
    return true
  }
  return ts.forEachChild(node, holdsADispatch) ?? false
}

/**
 * Tells whether a function that a call runs in the page dispatches an event: a function written in the call, or one of
 * the spec named there.
 *
 * @param call - A call of `evaluate()` or another call that runs a function in the page.
 * @param spec - The spec, whose functions a name may stand for.
 * @returns Whether a function the call hands the page dispatches an event.
 */
function dispatchesInThePage(call: ts.CallExpression, spec: Spec): boolean {
  return call.arguments.some((argument) => {
    const given = unwrapped(argument)
    // A function of the spec handed to the page by its name
    if (ts.isIdentifier(given)) {
      return (spec.functions.get(given.text) ?? []).some(holdsADispatch)
    }
    return isFunction(given) && holdsADispatch(given)
  })
}

/**
 * Tells whether the test drops what a call gives back: the call, awaited, is a statement of its own.
 *
 * @param call - A call of a spec.
 * @returns Whether its value is used by nothing.
 */
function isDropped(call: ts.CallExpression): boolean {
  let outer: ts.Node = call
  // The await and the parentheses round the call keep its value
  while (
    ts.isAwaitExpression(outer.parent) ||
    ts.isParenthesizedExpression(outer.parent)
  ) {
    outer = outer.parent
  }
  return ts.isExpressionStatement(outer.parent)
}

/**
 * Tells what a call of a method does: `hover()`, `dispatchEvent()`, `mouse.move()`, `mouse.wheel()` and a function
 * run in the page that dispatches an event move the pointer; `waitForTimeout()` waits on the wall's clock; a read reads,
 * unless it runs a function in the page whose value the test drops; any other call is a step of another kind.
 *
 * @param callee - The method's access, `owner.name`.
 * @param call - The call.
 * @param spec - The spec.
 * @returns The step.
 */
function stepOfMethod(
  callee: ts.PropertyAccessExpression,
  call: ts.CallExpression,
  spec: Spec,
): Step {
  const name = callee.name.text
  const owner = unwrapped(callee.expression)
  const isMouse =
    (ts.isIdentifier(owner) && owner.text === 'mouse') ||
    (ts.isPropertyAccessExpression(owner) && owner.name.text === 'mouse')
  // A hover, or an event dispatched by a locator, an element or the page
  if (name === 'hover' || name === 'dispatchEvent') {
    return { kind: 'move', call: `${name}()` }
  }
  // A move or a wheel of the mouse
  if ((name === 'move' || name === 'wheel') && isMouse) {
    return { kind: 'move', call: `mouse.${name}()` }
  }
  // A function run in the page that dispatches an event
  if (PAGE_FUNCTIONS.has(name) && dispatchesInThePage(call, spec)) {
    return { kind: 'move', call: `dispatchEvent() in ${name}()` }
  }
  // The wall's clock, which no page answers
  if (name === 'waitForTimeout') {
    return { kind: 'wall-clock' }
  }
  // A function run in the page for what it does, its value dropped, reads nothing
  const isRead =
    READS.has(name) && !(PAGE_FUNCTIONS.has(name) && isDropped(call))
  return isRead ? { kind: 'read', call: `${name}()` } : { kind: 'other' }
}

/**
 * Tells what an awaited call does: a method's step ({@link stepOfMethod}), or, for a call of a function of the spec, a
 * move when a path through the function may end on a move of its own, unanswered.
 *
 * @param call - A call that a statement awaits.
 * @param spec - The spec.
 * @returns The step.
 */
function stepOf(call: ts.CallExpression, spec: Spec): Step {
  const callee = unwrapped(call.expression)
  // A function of the spec, called by its name
  if (ts.isIdentifier(callee)) {
    const endsOnAMove = (spec.functions.get(callee.text) ?? []).some(
      (declared) => walkOf(declared, spec).exits.some((exit) => exit !== null),
    )
    return endsOnAMove
      ? { kind: 'move', call: `${callee.text}()` }
      : { kind: 'other' }
  }
  return ts.isPropertyAccessExpression(callee)
    ? stepOfMethod(callee, call, spec)
    : { kind: 'other' }
}

/**
 * Gives the states after one awaited call, and notes a read on each path where a move still waits.
 *
 * @param call - The call.
 * @param states - The states of the paths that reach it.
 * @param walk - The walk of the function it is in, which takes the findings.
 * @param spec - The spec.
 * @returns The states of the paths after it: a move waits after a move, and a wait on the wall's clock changes
 *   nothing; after a read or any other call no move waits for the read that comes next.
 */
function statesAfterCall(
  call: ts.CallExpression,
  states: readonly PathState[],
  walk: FunctionWalk,
  spec: Spec,
): PathState[] {
  // A call that no path reaches changes nothing
  if (states.length === 0) {
    return []
  }
  const step = stepOf(call, spec)
  // A move: from here on, every path waits for its answer
  if (step.kind === 'move') {
    return [{ call: step.call, line: lineOf(call, spec) }]
  }
  // The wall's clock leaves every move waiting
  if (step.kind === 'wall-clock') {
    return [...states]
  }
  const waiting = states.filter((state) => state !== null)
  // A read on a path where a move waits, unless its block retries it
  if (step.kind === 'read' && !walk.isRetried) {
    walk.findings.push(
      ...waiting.map(
        (move) =>
          `${spec.file}:${String(lineOf(call, spec))} reads the page with ${step.call} right after ${move.call} of line ${String(move.line)}`,
      ),
    )
  }
  return [null]
}

/**
 * Gives the states after the awaited calls of a statement, in the order they run.
 *
 * @param calls - The calls ({@link awaitedCalls}).
 * @param states - The states of the paths that reach the first.
 * @param walk - The walk of the function they are in.
 * @param spec - The spec.
 * @returns The states of the paths after the last; the same states when there is no call.
 */
function statesAfterCalls(
  calls: readonly ts.CallExpression[],
  states: readonly PathState[],
  walk: FunctionWalk,
  spec: Spec,
): PathState[] {
  let current = [...states]
  // Each call in the order it runs
  for (const call of calls) {
    current = statesAfterCall(call, current, walk, spec)
  }
  return current
}

/**
 * Gives the states after a loop, which runs its body no time, once, or again from where the body ended. Two turns of
 * the body reach every state that more turns could: a state is a move of the loop's own or one it started with.
 *
 * @param loop - A `for`, `for…of`, `for…in`, `while` or `do` statement.
 * @param states - The states of the paths that reach the loop.
 * @param walk - The walk of the function it is in.
 * @param spec - The spec.
 * @returns The states of the paths that leave it.
 */
function statesAfterLoop(
  loop: ts.IterationStatement,
  states: readonly PathState[],
  walk: FunctionWalk,
  spec: Spec,
): PathState[] {
  const runsOnce = ts.isForStatement(loop)
    ? loop.initializer
    : ts.isForOfStatement(loop) || ts.isForInStatement(loop)
      ? loop.expression
      : undefined
  const runsBeforeEachTurn = ts.isForStatement(loop)
    ? loop.condition
    : ts.isWhileStatement(loop)
      ? loop.expression
      : undefined
  const runsAfterEachTurn = ts.isForStatement(loop)
    ? loop.incrementor
    : ts.isDoStatement(loop)
      ? loop.expression
      : undefined
  const start = statesAfterCalls(
    awaitedCalls(runsOnce, false),
    states,
    walk,
    spec,
  )
  const leaving: PathState[] = []
  let entering = start
  // The first turn, then a turn from where the first ended
  for (let turn = 0; turn < 2; turn++) {
    const beforeBody = statesAfterCalls(
      awaitedCalls(runsBeforeEachTurn, false),
      entering,
      walk,
      spec,
    )
    const afterTurn = statesAfterCalls(
      awaitedCalls(runsAfterEachTurn, false),
      statesAfterStatement(loop.statement, beforeBody, walk, spec),
      walk,
      spec,
    )
    leaving.push(...beforeBody, ...afterTurn)
    entering = distinct([...start, ...afterTurn])
  }
  return distinct(leaving)
}

/**
 * Gives the states after a `try`: its block, then its `catch` from anywhere in the block, then its `finally`.
 *
 * @param statement - The `try` statement.
 * @param states - The states of the paths that reach it.
 * @param walk - The walk of the function it is in.
 * @param spec - The spec.
 * @returns The states of the paths that leave it.
 */
function statesAfterTry(
  statement: ts.TryStatement,
  states: readonly PathState[],
  walk: FunctionWalk,
  spec: Spec,
): PathState[] {
  const exitsBefore = walk.exits.length
  const afterBlock = statesAfterStatement(
    statement.tryBlock,
    states,
    walk,
    spec,
  )
  const afterCatch =
    statement.catchClause === undefined
      ? []
      : statesAfterStatement(
          statement.catchClause.block,
          distinct([...states, ...afterBlock]),
          walk,
          spec,
        )
  const beforeFinally = distinct([...afterBlock, ...afterCatch])
  // A try with no finally leaves as its block and its catch leave
  if (statement.finallyBlock === undefined) {
    return beforeFinally
  }
  // A path that returned in the try or its catch runs the finally too, and leaves the function at the finally's end
  const returned = walk.exits.splice(exitsBefore)
  walk.exits.push(
    ...statesAfterStatement(statement.finallyBlock, returned, walk, spec),
  )
  return statesAfterStatement(statement.finallyBlock, beforeFinally, walk, spec)
}

/**
 * Gives the states after a `switch`: one clause runs, or none when there is no `default`.
 *
 * @param statement - The `switch` statement.
 * @param states - The states of the paths that reach it.
 * @param walk - The walk of the function it is in.
 * @param spec - The spec.
 * @returns The states of the paths that leave it.
 */
function statesAfterSwitch(
  statement: ts.SwitchStatement,
  states: readonly PathState[],
  walk: FunctionWalk,
  spec: Spec,
): PathState[] {
  const atTest = statesAfterCalls(
    awaitedCalls(statement.expression, false),
    states,
    walk,
    spec,
  )
  const clauses = statement.caseBlock.clauses
  const hasDefault = clauses.some(ts.isDefaultClause)
  return distinct([
    ...clauses.flatMap((clause) =>
      statesAfterStatements(clause.statements, atTest, walk, spec),
    ),
    ...(hasDefault ? [] : atTest),
  ])
}

/**
 * Gives the states after an `if`: its test, then one branch; with no `else`, a path may skip the branch.
 *
 * @param statement - The `if` statement.
 * @param states - The states of the paths that reach it.
 * @param walk - The walk of the function it is in.
 * @param spec - The spec.
 * @returns The states of the paths that leave it.
 */
function statesAfterIf(
  statement: ts.IfStatement,
  states: readonly PathState[],
  walk: FunctionWalk,
  spec: Spec,
): PathState[] {
  const atTest = statesAfterCalls(
    awaitedCalls(statement.expression, false),
    states,
    walk,
    spec,
  )
  const afterElse =
    statement.elseStatement === undefined
      ? atTest
      : statesAfterStatement(statement.elseStatement, atTest, walk, spec)
  return distinct([
    ...statesAfterStatement(statement.thenStatement, atTest, walk, spec),
    ...afterElse,
  ])
}

/**
 * Gives the states after one statement, on every path through it.
 *
 * @param statement - A statement of a function's body.
 * @param states - The states of the paths that reach it; none when no path does.
 * @param walk - The walk of the function it is in, which takes its findings and its exits.
 * @param spec - The spec.
 * @returns The states of the paths that leave it; none after a `return` or a `throw`.
 */
function statesAfterStatement(
  statement: ts.Statement,
  states: readonly PathState[],
  walk: FunctionWalk,
  spec: Spec,
): PathState[] {
  // A block runs its statements in turn
  if (ts.isBlock(statement)) {
    return statesAfterStatements(statement.statements, states, walk, spec)
  }
  // An if, a loop, a try and a switch each have their own ways through
  if (ts.isIfStatement(statement)) {
    return statesAfterIf(statement, states, walk, spec)
  }
  // A loop runs its body no time, once or again
  if (ts.isIterationStatement(statement, false)) {
    return statesAfterLoop(statement, states, walk, spec)
  }
  // A try runs its block, its catch and its finally
  if (ts.isTryStatement(statement)) {
    return statesAfterTry(statement, states, walk, spec)
  }
  // A switch runs one of its clauses
  if (ts.isSwitchStatement(statement)) {
    return statesAfterSwitch(statement, states, walk, spec)
  }
  // A label changes nothing of the statement it names
  if (ts.isLabeledStatement(statement)) {
    return statesAfterStatement(statement.statement, states, walk, spec)
  }
  // A function or a class declared here runs nothing until it is called
  if (ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) {
    return [...states]
  }
  const isReturn = ts.isReturnStatement(statement)
  const after = statesAfterCalls(
    awaitedCalls(isReturn ? statement.expression : statement, isReturn),
    states,
    walk,
    spec,
  )
  // A return ends its path where what it returns has run, and so does a throw
  if (isReturn) {
    walk.exits.push(...after)
  }
  return isReturn || ts.isThrowStatement(statement) ? [] : after
}

/**
 * Gives the states after statements that run in turn.
 *
 * @param statements - The statements of a block, a clause or a function's body.
 * @param states - The states of the paths that reach the first.
 * @param walk - The walk of the function they are in.
 * @param spec - The spec.
 * @returns The states of the paths that leave the last.
 */
function statesAfterStatements(
  statements: readonly ts.Statement[],
  states: readonly PathState[],
  walk: FunctionWalk,
  spec: Spec,
): PathState[] {
  let current = [...states]
  // Each statement in turn, on every path that reaches it
  for (const statement of statements) {
    current = statesAfterStatement(statement, current, walk, spec)
  }
  return current
}

/**
 * Tells whether a function is the block of an `expect` that retries it: the function given to `expect(…)` (for
 * `toPass()`) or to `expect.poll(…)`. Its reads retry with it, so none is a finding.
 *
 * @param functionNode - A function of the spec.
 * @returns Whether the call it is given to starts at `expect`.
 */
function isRetried(functionNode: FunctionNode): boolean {
  const call = functionNode.parent
  // Only a function given to a call can be retried by it
  if (!ts.isCallExpression(call) || call.expression === functionNode) {
    return false
  }
  let first = call.expression
  // The chain's first word: `expect` of `expect.poll`
  while (ts.isPropertyAccessExpression(first)) {
    first = first.expression
  }
  return ts.isIdentifier(first) && first.text === 'expect'
}

/**
 * Walks a function of a spec once: its own findings, and how its paths end. A function that calls itself, through
 * others or at once, sees that call as a step of another kind.
 *
 * @param functionNode - The function.
 * @param spec - The spec, which keeps each walk.
 * @returns The walk.
 */
function walkOf(functionNode: FunctionNode, spec: Spec): FunctionWalk {
  const known = spec.walks.get(functionNode)
  // A function walked before has its walk; one walking now is a call of itself
  if (known !== undefined) {
    return known === 'walking'
      ? { findings: [], exits: [null], isRetried: false }
      : known
  }
  spec.walks.set(functionNode, 'walking')
  const walk: FunctionWalk = {
    findings: [],
    exits: [],
    isRetried: isRetried(functionNode),
  }
  const body = functionNode.body
  // A body of statements, or an expression the function returns
  if (body !== undefined && ts.isBlock(body)) {
    walk.exits.push(
      ...statesAfterStatements(body.statements, [null], walk, spec),
    )
  } else {
    walk.exits.push(
      ...statesAfterCalls(awaitedCalls(body, true), [null], walk, spec),
    )
  }
  spec.walks.set(functionNode, walk)
  return walk
}

/**
 * Gives the function that a node declares under a name a call can use: a function declaration, or a variable that
 * holds an arrow or a function expression.
 *
 * @param node - A node of a spec.
 * @returns The name and the function; `undefined` for any other node.
 */
function namedFunctionOf(
  node: ts.Node,
): { readonly name: string; readonly declared: FunctionNode } | undefined {
  // function dragLine() {}
  if (ts.isFunctionDeclaration(node) && node.name !== undefined) {
    return { name: node.name.text, declared: node }
  }
  // const dragLine = async () => {}
  if (
    ts.isVariableDeclaration(node) &&
    ts.isIdentifier(node.name) &&
    node.initializer !== undefined &&
    (ts.isArrowFunction(node.initializer) ||
      ts.isFunctionExpression(node.initializer))
  ) {
    return { name: node.name.text, declared: node.initializer }
  }
  return undefined
}

/**
 * Lists the functions of a spec that a call can name ({@link namedFunctionOf}), and every function the spec holds.
 *
 * @param sourceFile - The parsed spec.
 * @returns Each name with the functions that have it, in any scope of the spec, and every function in the order they
 *   stand: the tests' own, the helpers' and the ones the page runs.
 */
function functionsOf(sourceFile: ts.SourceFile): {
  readonly byName: Map<string, readonly FunctionNode[]>
  readonly every: readonly FunctionNode[]
} {
  const byName = new Map<string, readonly FunctionNode[]>()
  const every: FunctionNode[] = []
  const visit = (node: ts.Node): void => {
    const named = namedFunctionOf(node)
    // A function with a name that a call can use
    if (named !== undefined) {
      byName.set(named.name, [
        ...(byName.get(named.name) ?? []),
        named.declared,
      ])
    }
    // Every function is walked on its own
    if (isFunction(node)) {
      every.push(node)
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return { byName, every }
}

/**
 * Lists the reads of the page in a spec that come right after a pointer's move, with no wait for the page's answer
 * between them.
 *
 * Called through {@link readsRightAfterAMoveInSpecs} on the specs of `tests/site/` and `tests/walk/` that hold
 * {@link MOVE_WORDS}, and by the tests of `pointer-move-reads.test.ts` on the wrong specs that show the rule fails.
 *
 * @param file - The spec's name, for the findings.
 * @param text - The spec's text.
 * @returns One line for each read, as `file:line reads the page with <the read> right after <the move> of line <its
 *   line>`, in the order of their lines.
 *
 * @example
 * ```ts
 * readsRightAfterAMoveIn('a.spec.ts', "test('t', async ({ page }) => {\n  await row.hover()\n  const text = await panel.innerText()\n})")
 * // => ['a.spec.ts:3 reads the page with innerText() right after hover() of line 2']
 * ```
 */
export function readsRightAfterAMoveIn(file: string, text: string): string[] {
  const sourceFile = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  )
  const { byName, every } = functionsOf(sourceFile)
  const spec: Spec = { file, sourceFile, functions: byName, walks: new Map() }
  const findings = new Set(
    every.flatMap((functionNode) => walkOf(functionNode, spec).findings),
  )
  const lineOfFinding = (finding: string): number =>
    Number(/:(\d+) /u.exec(finding)?.[1])
  return [...findings].sort(
    (first, second) => lineOfFinding(first) - lineOfFinding(second),
  )
}

/**
 * Lists the reads of the page that come right after a pointer's move in some specs: the scan of
 * {@link readsRightAfterAMoveIn} on each spec, in their order.
 *
 * Called in a worker thread by the test of every spec of `tests/site/` and `tests/walk/`, with the texts of the specs
 * that hold {@link MOVE_WORDS}.
 *
 * @param specs - Each spec's name and text.
 * @returns One line for each read of the specs.
 *
 * @example
 * ```ts
 * readsRightAfterAMoveInSpecs([{ file: 'a.spec.ts', text: "test('t', async ({ page }) => {\n  await page.mouse.wheel(0, 90)\n  const top = await list.evaluate((element) => element.scrollTop)\n})" }])
 * // => ['a.spec.ts:3 reads the page with evaluate() right after mouse.wheel() of line 2']
 * ```
 */
export function readsRightAfterAMoveInSpecs(
  specs: readonly { readonly file: string; readonly text: string }[],
): string[] {
  return specs.flatMap(({ file, text }) => readsRightAfterAMoveIn(file, text))
}
