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
 * The words of the calls that move the pointer: `hover` or `dispatchEvent` as a word, or `mouse` and `move` or `wheel`
 * as words anywhere in the spec. A spec whose text holds none, or an escape that may write one (`text-words.ts`), is
 * not parsed; one that holds them in a comment or a sentence is parsed and finds nothing. Words, and not the shape of
 * the call, so that no way of writing a call (a line break, an optional chain, a parenthesis, `as`, a comment between
 * its words) hides it from the scan. A function of the spec that ends on a move holds one in its own body.
 */
export const MOVE_WORDS =
  /\b(?:hover|dispatchEvent)\b|^(?=[\s\S]*\bmouse\b)[\s\S]*\b(?:move|wheel)\b/u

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

/** The methods that move the pointer, or stand for its move, whatever they are called on: a locator, an element, the page. */
const MOVES_OF_ANY_OWNER: ReadonlySet<string> = new Set([
  'hover',
  'dispatchEvent',
])

/** The methods of the mouse that move the pointer. */
const MOVES_OF_THE_MOUSE: ReadonlySet<string> = new Set(['move', 'wheel'])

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
  /** The statements the walk is inside that a jump leaves for, the innermost last. */
  readonly targets: JumpTarget[]
}

/**
 * A statement that paths jump to the end of, or into, with the states of the paths that jumped: a loop or a `switch`
 * that a `break` leaves, a loop whose next turn a `continue` starts, a labelled statement that a `break` of its label
 * leaves, and the block of a `try` or its `catch`, from any point of which a throw leaves for the `catch` or the
 * `finally`.
 */
interface JumpTarget {
  readonly kind: 'loop' | 'switch' | 'label' | 'try'
  /** The labels written before the statement. */
  readonly labels: readonly string[]
  /** The states of the paths that a `break` sent past the statement's end. */
  readonly breaks: PathState[]
  /** The states of the paths that a `continue` sent to the loop's next turn. */
  readonly continues: PathState[]
  /** The states from which a throw may have left the block. */
  readonly throws: PathState[]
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

/**
 * A call that a statement awaits, the calls that a combinator of promises starts together, or the ways a part that runs
 * on some paths only can go, of which each path takes one (`shouldWait && (await pageHasAnswered(page))` waits or not).
 */
type AwaitedStep =
  | ts.CallExpression
  | { readonly together: readonly ts.CallExpression[] }
  | { readonly ways: readonly (readonly AwaitedStep[])[] }

/** The operators whose right side runs on some paths only: `&&`, `||`, `??` and the assignments they make. */
const SHORT_CIRCUITS: ReadonlySet<ts.SyntaxKind> = new Set([
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken,
  ts.SyntaxKind.AmpersandAmpersandEqualsToken,
  ts.SyntaxKind.BarBarEqualsToken,
  ts.SyntaxKind.QuestionQuestionEqualsToken,
])

/**
 * Gives the ways a part of a statement can go: the right side of `&&`, `||` or `??` runs or does not, and one branch
 * of `?:` runs, each after the part that always runs first.
 *
 * {@link awaitedCalls} calls it for each part of a statement it visits.
 *
 * @param node - A part of a statement.
 * @returns The part that runs first and the ways after it, `undefined` standing for a way that runs nothing; `undefined`
 *   for a part with one way.
 *
 * @example
 * ```ts
 * waysOf(shouldWaitAndWait) // => { first: shouldWait, ways: [(await pageHasAnswered(page)), undefined] }
 * ```
 */
function waysOf(
  node: ts.Node,
):
  | { readonly first: ts.Node; readonly ways: readonly (ts.Node | undefined)[] }
  | undefined {
  // `a && b`, `a || b` and `a ?? b` run their right side on some paths
  if (
    ts.isBinaryExpression(node) &&
    SHORT_CIRCUITS.has(node.operatorToken.kind)
  ) {
    return { first: node.left, ways: [node.right, undefined] }
  }
  return ts.isConditionalExpression(node)
    ? { first: node.condition, ways: [node.whenTrue, node.whenFalse] }
    : undefined
}

/** The combinators of promises whose array of calls a statement awaits as steps of its own. */
const PROMISE_COMBINATORS = new Set(['all', 'allSettled', 'any', 'race'])

/**
 * Gives what one awaited call stands for: the calls in the array of a combinator of promises, which start together and
 * none of which waits for another (`Promise.all([panel.innerText(), panel.boundingBox()])` reads the page twice, both
 * before the page answers), or the call itself.
 *
 * {@link awaitedCalls} calls it for each call a statement awaits, and for a call a function returns.
 *
 * @param call - An awaited or returned call.
 * @returns The call, or the combinator's calls as one step.
 *
 * @example
 * ```ts
 * awaitedStepOf(promiseAllOfTwoReads) // => { together: [the first read, the second read] }
 * ```
 */
function awaitedStepOf(call: ts.CallExpression): AwaitedStep {
  const callee = unwrapped(call.expression)
  const [first] = call.arguments
  const isCombinator =
    ts.isPropertyAccessExpression(callee) &&
    ts.isIdentifier(callee.expression) &&
    callee.expression.text === 'Promise' &&
    PROMISE_COMBINATORS.has(callee.name.text)
  // A combinator's array holds the calls that start together; anything else is the call alone
  return isCombinator &&
    first !== undefined &&
    ts.isArrayLiteralExpression(first)
    ? { together: first.elements.map(unwrapped).filter(ts.isCallExpression) }
    : call
}

/**
 * Lists the calls that a statement awaits, in the order they run: an awaited call after the awaited calls inside it,
 * a part that runs on some paths only as its ways ({@link waysOf}), and a call that a function returns without awaiting
 * it last, since its caller awaits it.
 *
 * @param node - A statement, or the expression a function returns; nothing for a `return` with no value.
 * @param isReturned - Whether the node is what a function returns.
 * @returns The calls, in the order they run. A function written inside the node runs later or in the page, and its
 *   own walk reads it.
 */
function awaitedCalls(
  node: ts.Node | undefined,
  isReturned: boolean,
): AwaitedStep[] {
  const calls: AwaitedStep[] = []
  // A return with no value awaits nothing
  if (node === undefined) {
    return calls
  }
  const returned = isReturned && ts.isExpression(node) ? unwrapped(node) : node
  // A returned `?:` returns the call of the branch it takes, which the function's caller awaits
  if (isReturned && ts.isConditionalExpression(returned)) {
    return [
      ...awaitedCalls(returned.condition, false),
      {
        ways: [
          awaitedCalls(returned.whenTrue, true),
          awaitedCalls(returned.whenFalse, true),
        ],
      },
    ]
  }
  const visit = (child: ts.Node): void => {
    // A function inside the statement is no step of it
    if (ts.isFunctionLike(child)) {
      return
    }
    const branching = waysOf(child)
    // A part that runs on some paths only: what runs first, then the ways, of which each path takes one
    if (branching !== undefined) {
      visit(branching.first)
      const ways = branching.ways.map((way) => awaitedCalls(way, false))
      // Ways that await nothing change no path
      if (ways.some((way) => way.length > 0)) {
        calls.push({ ways })
      }
      return
    }
    ts.forEachChild(child, visit)
    const awaited = ts.isAwaitExpression(child)
      ? unwrapped(child.expression)
      : undefined
    // An awaited call runs once the calls inside it have run
    if (awaited !== undefined && ts.isCallExpression(awaited)) {
      calls.push(awaitedStepOf(awaited))
    }
  }
  visit(node)
  // A call returned unawaited runs last, awaited by the function's caller
  if (isReturned && ts.isCallExpression(returned)) {
    calls.push(awaitedStepOf(returned))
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
 * Gives the functions that a name stands for where the spec writes it, as JavaScript finds them: those of the innermost
 * scope around the name that declares it (`prepare()` of one test, and not the `prepare()` of another test).
 *
 * {@link stepOf} calls it for a call of a function of the spec, and {@link dispatchesInThePage} for a function handed to
 * the page by its name.
 *
 * @param name - The name, where the spec writes it.
 * @param spec - The spec, with its functions by name.
 * @returns The functions; none when no scope around the name declares one (an import).
 */
function functionsNamed(
  name: ts.Identifier,
  spec: Spec,
): readonly FunctionNode[] {
  const declared = spec.functions.get(name.text) ?? []
  let scope: ts.Node | undefined = name.parent
  // The scopes around the name, from the innermost out
  while (scope !== undefined) {
    const around = scope
    const inScope = declared.filter(
      (functionNode) => scopeOf(functionNode) === around,
    )
    // The innermost scope that declares the name is the one it stands for
    if (inScope.length > 0) {
      return inScope
    }
    scope = scope.parent
  }
  return []
}

/**
 * Gives the scope that declares a function of the spec under its name: the block or the file whose statement declares
 * it.
 *
 * @param functionNode - A function that {@link namedFunctionOf} names: a declaration, or a variable's arrow or function.
 * @returns The block, the clause or the file that holds the declaring statement.
 */
function scopeOf(functionNode: FunctionNode): ts.Node {
  // function prepare() {} stands in its block; const prepare = () => {} stands in the block of its statement
  return ts.isFunctionDeclaration(functionNode)
    ? functionNode.parent
    : functionNode.parent.parent.parent.parent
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
      return functionsNamed(given, spec).some(holdsADispatch)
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
  const move = moveOfMethod(callee, call, spec)
  // A call that moves the pointer
  if (move !== undefined) {
    return { kind: 'move', call: move }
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
 * Names the move that a call of a method makes, if it makes one: `hover()` or `dispatchEvent()` of a locator, an
 * element or the page, `move()` or `wheel()` of the mouse, or a function run in the page that dispatches an event.
 *
 * {@link stepOfMethod} calls it first for each call of a method.
 *
 * @param callee - The method's access, `owner.name`.
 * @param call - The call.
 * @param spec - The spec, whose functions a function handed to the page may name.
 * @returns The move as the findings name it; `undefined` for a call that moves nothing.
 */
function moveOfMethod(
  callee: ts.PropertyAccessExpression,
  call: ts.CallExpression,
  spec: Spec,
): string | undefined {
  const name = callee.name.text
  // A hover, or an event dispatched by a locator, an element or the page
  if (MOVES_OF_ANY_OWNER.has(name)) {
    return `${name}()`
  }
  // A move or a wheel of the mouse
  if (MOVES_OF_THE_MOUSE.has(name) && isTheMouse(callee.expression)) {
    return `mouse.${name}()`
  }
  // A function run in the page that dispatches an event
  return PAGE_FUNCTIONS.has(name) && dispatchesInThePage(call, spec)
    ? `dispatchEvent() in ${name}()`
    : undefined
}

/**
 * Tells whether the owner of a method is the mouse: `mouse`, or `page.mouse` and any other `….mouse`.
 *
 * @param owner - What the method is called on.
 * @returns Whether it is the mouse.
 */
function isTheMouse(owner: ts.Expression): boolean {
  const inner = unwrapped(owner)
  const name = ts.isIdentifier(inner)
    ? inner.text
    : ts.isPropertyAccessExpression(inner)
      ? inner.name.text
      : undefined
  return name === 'mouse'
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
    const endsOnAMove = functionsNamed(callee, spec).some((declared) =>
      walkOf(declared, spec).exits.some((exit) => exit !== null),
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
  // A call may throw before it has done what it does, into the catch or the finally of a try around it
  noteThrowFrom(states, walk)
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
 * Hands states from which a throw may leave to the innermost `try` block or `catch` that the walk is in, whose `catch`
 * or `finally` the throw enters. Outside every `try`, a throw ends its path.
 *
 * {@link statesAfterCall} calls it before each call, since any call may throw, and {@link statesAfterStatement} for a
 * `throw`.
 *
 * @param states - The states.
 * @param walk - The walk, with the statements it is inside.
 */
function noteThrowFrom(states: readonly PathState[], walk: FunctionWalk): void {
  walk.targets
    .findLast((target) => target.kind === 'try')
    ?.throws.push(...states)
}

/**
 * Makes a statement that jumps leave for, with no path in it yet.
 *
 * @param kind - What the statement is.
 * @param labels - The labels written before it.
 * @returns The target.
 */
function jumpTarget(
  kind: JumpTarget['kind'],
  labels: readonly string[] = [],
): JumpTarget {
  return { kind, labels, breaks: [], continues: [], throws: [] }
}

/**
 * Finds the statement that a `break` or a `continue` leaves for: the one its label names, or else the innermost loop,
 * and for a `break` the innermost loop or `switch`.
 *
 * {@link statesAfterStatement} calls it for each `break` and `continue`.
 *
 * @param jump - The `break` or the `continue`.
 * @param targets - The statements the walk is inside, the innermost last.
 * @returns The statement; `undefined` for none in the function, which valid code never writes.
 */
function jumpTargetOf(
  jump: ts.BreakOrContinueStatement,
  targets: readonly JumpTarget[],
): JumpTarget | undefined {
  const label = jump.label?.text
  const isBreak = ts.isBreakStatement(jump)
  return targets.findLast((target) =>
    label === undefined
      ? target.kind === 'loop' || (isBreak && target.kind === 'switch')
      : target.labels.includes(label),
  )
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
  calls: readonly AwaitedStep[],
  states: readonly PathState[],
  walk: FunctionWalk,
  spec: Spec,
): PathState[] {
  let current = [...states]
  // Each step in the order it runs
  for (const step of calls) {
    current = statesAfterStep(step, current, walk, spec)
  }
  return current
}

/**
 * Gives the states after one step of a statement: a call, the calls that a combinator of promises starts together,
 * each of which meets the states from before it since none waits for another, or the ways of which each path takes one.
 *
 * {@link statesAfterCalls} calls it for each step.
 *
 * @param step - The step.
 * @param states - The states of the paths that reach it.
 * @param walk - The walk of the function it is in, which takes the findings.
 * @param spec - The spec.
 * @returns The states of the paths that leave it.
 */
function statesAfterStep(
  step: AwaitedStep,
  states: readonly PathState[],
  walk: FunctionWalk,
  spec: Spec,
): PathState[] {
  // A combinator's calls start together, and one of no calls changes no path
  if ('together' in step) {
    return step.together.length === 0
      ? [...states]
      : distinct(
          step.together.flatMap((call) =>
            statesAfterCall(call, states, walk, spec),
          ),
        )
  }
  // Each path takes one of the ways
  if ('ways' in step) {
    return distinct(
      step.ways.flatMap((way) => statesAfterCalls(way, states, walk, spec)),
    )
  }
  return statesAfterCall(step, states, walk, spec)
}

/**
 * Tells whether a loop's test can end it. A `for` with no test, or a `while` or a `do` whose test is `true`, ends only by
 * a `break`, a `return` or a `throw`; a `for…of` and a `for…in` end when their list does.
 *
 * {@link statesAfterLoop} calls it for each loop.
 *
 * @param loop - The loop.
 * @returns Whether a path leaves the loop where its test fails.
 */
function canEndByItsTest(loop: ts.IterationStatement): boolean {
  const test = ts.isForStatement(loop)
    ? loop.condition
    : ts.isWhileStatement(loop) || ts.isDoStatement(loop)
      ? loop.expression
      : undefined
  // A for with no test never ends by it, a for…of or a for…in ends with its list
  if (test === undefined) {
    return !ts.isForStatement(loop)
  }
  return unwrapped(test).kind !== ts.SyntaxKind.TrueKeyword
}

/**
 * Gives the parts of a loop that run besides its body: once before the first turn (a `for`'s initializer, the list of a
 * `for…of` or a `for…in`), before each turn (a `for`'s or a `while`'s test), and after each turn (a `for`'s update, a
 * `do`'s test).
 *
 * {@link statesAfterLoop} calls it for each loop.
 *
 * @param loop - The loop.
 * @returns Each part; `undefined` for a part the loop does not have.
 */
function partsOfLoop(loop: ts.IterationStatement): {
  readonly runsOnce: ts.Node | undefined
  readonly runsBeforeEachTurn: ts.Node | undefined
  readonly runsAfterEachTurn: ts.Node | undefined
} {
  // A for loop has all three parts
  if (ts.isForStatement(loop)) {
    return {
      runsOnce: loop.initializer,
      runsBeforeEachTurn: loop.condition,
      runsAfterEachTurn: loop.incrementor,
    }
  }
  return {
    runsOnce:
      ts.isForOfStatement(loop) || ts.isForInStatement(loop)
        ? loop.expression
        : undefined,
    runsBeforeEachTurn: ts.isWhileStatement(loop) ? loop.expression : undefined,
    runsAfterEachTurn: ts.isDoStatement(loop) ? loop.expression : undefined,
  }
}

/**
 * Gives the states after a loop, which runs its body no time, once, or again from where the body ended. Two turns of
 * the body reach every state that more turns could: a state is a move of the loop's own or one it started with. A
 * `continue` goes on to the next turn and a `break` leaves the loop, each from where it stands.
 *
 * @param loop - A `for`, `for…of`, `for…in`, `while` or `do` statement.
 * @param states - The states of the paths that reach the loop.
 * @param walk - The walk of the function it is in.
 * @param spec - The spec.
 * @param labels - The labels written before the loop, which a `break` or a `continue` may name.
 * @returns The states of the paths that leave it.
 */
function statesAfterLoop(
  loop: ts.IterationStatement,
  states: readonly PathState[],
  walk: FunctionWalk,
  spec: Spec,
  labels: readonly string[] = [],
): PathState[] {
  const { runsOnce, runsBeforeEachTurn, runsAfterEachTurn } = partsOfLoop(loop)
  const isDo = ts.isDoStatement(loop)
  const endsByItsTest = canEndByItsTest(loop)
  const start = statesAfterCalls(
    awaitedCalls(runsOnce, false),
    states,
    walk,
    spec,
  )
  const target = jumpTarget('loop', labels)
  walk.targets.push(target)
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
    const afterBody = statesAfterStatement(
      loop.statement,
      beforeBody,
      walk,
      spec,
    )
    // A continue goes on to the end of the turn, as the end of the body does
    const afterTurn = statesAfterCalls(
      awaitedCalls(runsAfterEachTurn, false),
      distinct([...afterBody, ...target.continues]),
      walk,
      spec,
    )
    // A loop leaves where its test fails: a `do` after each turn, since its body runs first, any other before each body
    if (endsByItsTest) {
      leaving.push(...(isDo ? afterTurn : beforeBody))
    }
    entering = distinct([...start, ...afterTurn])
  }
  walk.targets.pop()
  // A loop other than a `do` tests once more after its second turn
  const lastTest =
    isDo || !endsByItsTest
      ? []
      : statesAfterCalls(
          awaitedCalls(runsBeforeEachTurn, false),
          entering,
          walk,
          spec,
        )
  return distinct([...leaving, ...lastTest, ...target.breaks])
}

/**
 * Gives the states after a `try`: its block; its `catch`, entered from wherever the block threw; and its `finally`,
 * which every path runs, the paths that returned and the paths that threw too.
 *
 * @param statement - The `try` statement.
 * @param states - The states of the paths that reach it.
 * @param walk - The walk of the function it is in, which takes its findings, its exits and the throws that go on.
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
  const inBlock = jumpTarget('try')
  walk.targets.push(inBlock)
  const afterBlock = statesAfterStatement(
    statement.tryBlock,
    states,
    walk,
    spec,
  )
  walk.targets.pop()
  // A throw leaves the block from where it was thrown, or from before the block's first call
  const thrownInBlock = distinct([...states, ...inBlock.throws])
  const inCatch = jumpTarget('try')
  walk.targets.push(inCatch)
  const afterCatch =
    statement.catchClause === undefined
      ? []
      : statesAfterStatement(
          statement.catchClause.block,
          thrownInBlock,
          walk,
          spec,
        )
  walk.targets.pop()
  // With no catch the block's throws go on, and with one the catch's own throws do
  const thrown =
    statement.catchClause === undefined
      ? thrownInBlock
      : distinct(inCatch.throws)
  const beforeFinally = distinct([...afterBlock, ...afterCatch])
  // A try with no finally leaves as its block and its catch leave, and its throws go on to a try around it
  if (statement.finallyBlock === undefined) {
    noteThrowFrom(thrown, walk)
    return beforeFinally
  }
  // A path that returned in the try or its catch runs the finally too, and leaves the function at the finally's end
  const returned = walk.exits.splice(exitsBefore)
  walk.exits.push(
    ...statesAfterStatement(statement.finallyBlock, returned, walk, spec),
  )
  // A path that threw runs the finally on its way out, while its test fails: a read there turns no passing test red, so
  // it is no finding, and the path goes on throwing from the finally's end to a try around it
  noteThrowFrom(
    statesAfterStatement(
      statement.finallyBlock,
      thrown,
      { ...walk, findings: [] },
      spec,
    ),
    walk,
  )
  return statesAfterStatement(statement.finallyBlock, beforeFinally, walk, spec)
}

/**
 * Gives the states after a `switch`: a path enters a clause by its case, or from the clause before it when that one
 * ends with no `break`, and leaves at a `break` or the last clause's end; with no `default`, a path may run no clause.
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
  const target = jumpTarget('switch')
  walk.targets.push(target)
  let fallingThrough: PathState[] = []
  // Each clause in turn, entered by its case or by the clause before it falling through
  for (const clause of clauses) {
    fallingThrough = statesAfterStatements(
      clause.statements,
      distinct([...atTest, ...fallingThrough]),
      walk,
      spec,
    )
  }
  walk.targets.pop()
  return distinct([
    ...fallingThrough,
    ...target.breaks,
    ...(hasDefault ? [] : atTest),
  ])
}

/**
 * Gives the states after a labelled statement: a labelled loop takes the `break` and the `continue` of its labels
 * itself, and any other statement is left by a `break` of its label from where that stands.
 *
 * @param statement - The labelled statement.
 * @param states - The states of the paths that reach it.
 * @param walk - The walk of the function it is in.
 * @param spec - The spec.
 * @returns The states of the paths that leave it.
 */
function statesAfterLabelled(
  statement: ts.LabeledStatement,
  states: readonly PathState[],
  walk: FunctionWalk,
  spec: Spec,
): PathState[] {
  const labels: string[] = []
  let inner: ts.Statement = statement
  // Labels written one after another all name the statement after the last
  while (ts.isLabeledStatement(inner)) {
    labels.push(inner.label.text)
    inner = inner.statement
  }
  // A labelled loop takes its labels' jumps itself
  if (ts.isIterationStatement(inner, false)) {
    return statesAfterLoop(inner, states, walk, spec, labels)
  }
  const target = jumpTarget('label', labels)
  walk.targets.push(target)
  const after = statesAfterStatement(inner, states, walk, spec)
  walk.targets.pop()
  return distinct([...after, ...target.breaks])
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
  // A label names its statement for the jumps inside it
  if (ts.isLabeledStatement(statement)) {
    return statesAfterLabelled(statement, states, walk, spec)
  }
  return statesAfterPlainStatement(statement, states, walk, spec)
}

/**
 * Gives the states after a statement with no statements of its own: a declaration of a function or a class, which runs
 * nothing; a `break` or a `continue`, which jumps; a `return` or a `throw`, which ends its path; and any other statement,
 * which runs the calls it awaits.
 *
 * {@link statesAfterStatement} calls it for each such statement.
 *
 * @param statement - The statement.
 * @param states - The states of the paths that reach it; none when no path does.
 * @param walk - The walk of the function it is in, which takes its findings, its exits and its jumps.
 * @param spec - The spec.
 * @returns The states of the paths that leave it; none after a jump, a `return` or a `throw`.
 */
function statesAfterPlainStatement(
  statement: ts.Statement,
  states: readonly PathState[],
  walk: FunctionWalk,
  spec: Spec,
): PathState[] {
  // A function or a class declared here runs nothing until it is called
  if (ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) {
    return [...states]
  }
  // A break leaves for the end of its loop, its switch or its labelled statement, and a continue for its loop's next turn
  if (ts.isBreakOrContinueStatement(statement)) {
    jump(statement, states, walk)
    return []
  }
  const isReturn = ts.isReturnStatement(statement)
  const after = statesAfterCalls(
    awaitedCalls(isReturn ? statement.expression : statement, isReturn),
    states,
    walk,
    spec,
  )
  // A return ends its path where what it returns has run
  if (isReturn) {
    walk.exits.push(...after)
  }
  // A throw ends its path there too, and a try around it takes the path into its catch or its finally
  if (ts.isThrowStatement(statement)) {
    noteThrowFrom(after, walk)
  }
  return isReturn || ts.isThrowStatement(statement) ? [] : after
}

/**
 * Sends the paths of a `break` to the end of the statement it leaves, and those of a `continue` to its loop's next turn.
 *
 * {@link statesAfterPlainStatement} calls it for each `break` and `continue`.
 *
 * @param statement - The `break` or the `continue`.
 * @param states - The states of the paths that reach it.
 * @param walk - The walk, with the statements it is inside.
 */
function jump(
  statement: ts.BreakOrContinueStatement,
  states: readonly PathState[],
  walk: FunctionWalk,
): void {
  const target = jumpTargetOf(statement, walk.targets)
  // A break goes past its statement's end, a continue to its loop's next turn
  if (ts.isBreakStatement(statement)) {
    target?.breaks.push(...states)
  } else {
    target?.continues.push(...states)
  }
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
      ? { findings: [], exits: [null], isRetried: false, targets: [] }
      : known
  }
  spec.walks.set(functionNode, 'walking')
  const walk: FunctionWalk = {
    findings: [],
    exits: [],
    isRetried: isRetried(functionNode),
    targets: [],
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
