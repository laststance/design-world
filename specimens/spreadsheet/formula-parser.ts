import { columnOfLabel } from './cell-address.ts'

/** A reference to a cell as a formula writes it: its place, and whether each part is pinned by a `$`. */
export interface CellReference {
  /** The row's place, counted from zero; it may lie outside the sheet, which the evaluation turns into a reference error. */
  readonly row: number
  /** The column's place, counted from zero. */
  readonly column: number
  /** Whether the row is written `$3`, so that a paste does not move it. */
  readonly isRowPinned: boolean
  /** Whether the column is written `$B`, so that a paste does not move it. */
  readonly isColumnPinned: boolean
}

/** What a formula holds, as a tree: each node is a number, a cell, a block of cells, a call or an operation. */
export type Expression =
  | { readonly type: 'number'; readonly value: number }
  | { readonly type: 'reference'; readonly reference: CellReference }
  | {
      readonly type: 'range'
      readonly start: CellReference
      readonly end: CellReference
    }
  | {
      readonly type: 'call'
      readonly name: string
      readonly args: readonly Expression[]
    }
  | {
      readonly type: 'unary'
      readonly operator: '-' | '+'
      readonly operand: Expression
    }
  | {
      readonly type: 'binary'
      readonly operator: Operator
      readonly left: Expression
      readonly right: Expression
    }
  | { readonly type: 'name'; readonly name: string }
  | { readonly type: 'broken-reference' }

/** One piece of a formula's text, with the places in the text where it begins and ends. */
export type Token =
  | {
      readonly kind: 'number'
      readonly value: number
      readonly start: number
      readonly end: number
    }
  | {
      readonly kind: 'word'
      readonly text: string
      readonly start: number
      readonly end: number
    }
  | {
      readonly kind: 'broken-reference'
      readonly start: number
      readonly end: number
    }
  | {
      readonly kind: 'symbol'
      readonly text: string
      readonly start: number
      readonly end: number
    }

/** The failure of reading a formula: a sentence that says what is wrong with its text. */
interface ParseFailure {
  readonly ok: false
  readonly message: string
}

/** What reading a formula gives: its tree, or a sentence that says what is wrong with its text. */
type ParseResult =
  { readonly ok: true; readonly expression: Expression } | ParseFailure

/** An arithmetic operator. */
type Operator = '+' | '-' | '*' | '/'

/** The text that stands in a formula for a reference that points at nothing, which a paste writes when it moves a reference off the sheet. */
export const BROKEN_REFERENCE_TEXT = '#REF!'

/** A number as a formula writes it: digits with an optional point, or a point and digits, and an optional exponent. */
const NUMBER_PATTERN = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/u

/** A word: what a name, a function or a reference is written with. */
const WORD_PATTERN = /^[$A-Za-z_][$\w.]*/u

/** A reference as written: optional `$`, column letters, optional `$`, row digits. */
const REFERENCE_PATTERN = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/u

/** The symbols a formula is made of besides numbers and words. */
const SYMBOLS = '+-*/(),:'

/** The operators of the loosest level, sums and differences. */
const SUM_OPERATORS: readonly Operator[] = ['+', '-']

/** The operators of the tighter level, products and quotients. */
const PRODUCT_OPERATORS: readonly Operator[] = ['*', '/']

/**
 * Reads a piece of a formula that begins at a position: a number, the broken reference, a word or a symbol.
 *
 * @param text - The formula's text.
 * @param start - Where the piece begins.
 * @returns The token, or `null` when the character there begins no piece of a formula.
 */
function readToken(text: string, start: number): Token | null {
  const rest = text.slice(start)
  const number = NUMBER_PATTERN.exec(rest)?.[0]
  // A number runs as far as its digits, point and exponent go
  if (number !== undefined) {
    return {
      kind: 'number',
      value: Number(number),
      start,
      end: start + number.length,
    }
  }
  // The text a paste writes where a reference was moved off the sheet
  if (rest.startsWith(BROKEN_REFERENCE_TEXT)) {
    return {
      kind: 'broken-reference',
      start,
      end: start + BROKEN_REFERENCE_TEXT.length,
    }
  }
  const word = WORD_PATTERN.exec(rest)?.[0]
  // A word runs as far as its letters, digits, dollars, points and underscores go
  if (word !== undefined) {
    return { kind: 'word', text: word, start, end: start + word.length }
  }
  const symbol = rest.charAt(0)
  return SYMBOLS.includes(symbol)
    ? { kind: 'symbol', text: symbol, start, end: start + 1 }
    : null
}

/**
 * Cuts a formula's text into its pieces, leaving the spaces between them out.
 *
 * {@link parseFormula} calls it first, and the paste that moves a formula's references calls it to find them again
 * in the text.
 *
 * @param text - The formula's text, with or without its leading `=`.
 * @returns The tokens in order, or a sentence that names the first character no piece can begin with.
 *
 * @example
 * ```ts
 * tokenize('SUM(A1:B2)') // => { ok: true, tokens: [ { kind: 'word', text: 'SUM', … }, … ] }
 * tokenize('3 # 4') // => { ok: false, message: 'Unexpected character "#" at position 3.' }
 * ```
 */
export function tokenize(
  text: string,
): { readonly ok: true; readonly tokens: Token[] } | ParseFailure {
  const tokens: Token[] = []
  let position = 0
  // Each pass reads one piece, or steps over one space
  while (position < text.length) {
    // Spaces between pieces mean nothing
    if (/\s/u.test(text.charAt(position))) {
      position += 1
      continue
    }
    const token = readToken(text, position)
    // A character that begins no piece cannot be read
    if (token === null) {
      return {
        ok: false,
        message: `Unexpected character "${text.charAt(position)}" at position ${String(position + 1)}.`,
      }
    }
    tokens.push(token)
    position = token.end
  }
  return { ok: true, tokens }
}

/**
 * Reads a word as a cell reference.
 *
 * @param word - The word, such as `B2` or `$B$2`.
 * @returns The reference, or `null` when the word is not written as one.
 *
 * @example
 * ```ts
 * referenceOfWord('$b2') // => { row: 1, column: 1, isRowPinned: false, isColumnPinned: true }
 * referenceOfWord('SUM') // => null
 * ```
 */
export function referenceOfWord(word: string): CellReference | null {
  const match = REFERENCE_PATTERN.exec(word)
  const [, columnPin, letters, rowPin, digits] = match ?? []
  // A word that is not letters and digits is no reference
  if (letters === undefined || digits === undefined) {
    return null
  }
  return {
    row: Number(digits) - 1,
    column: columnOfLabel(letters),
    isRowPinned: rowPin === '$',
    isColumnPinned: columnPin === '$',
  }
}

/** Where the parser stands in the tokens, and how it moves through them. */
interface Cursor {
  /** The token at the position, or `undefined` at the end. */
  peek(): Token | undefined
  /** Takes the token at the position and moves past it. */
  next(): Token | undefined
}

/** What parsing one part of a formula gives: the part, or what stopped it. */
type Parsed = ParseResult

/**
 * Makes a cursor over a formula's tokens.
 *
 * @param tokens - The tokens.
 * @returns The cursor, at the first token.
 */
function cursorOver(tokens: readonly Token[]): Cursor {
  let index = 0
  return {
    peek: () => tokens[index],
    next: () => {
      const token = tokens[index]
      index += 1
      return token
    },
  }
}

/**
 * Writes a token as it stands in the formula, for a sentence that names it.
 *
 * @param token - The token.
 * @returns The token's text.
 */
function textOfToken(token: Token): string {
  // A number is shown as its value, a broken reference as its own text
  if (token.kind === 'number') {
    return String(token.value)
  }
  return token.kind === 'broken-reference' ? BROKEN_REFERENCE_TEXT : token.text
}

/**
 * Makes the failure of a parse that stops at a token or at the end.
 *
 * @param token - The token that cannot stand there, or `undefined` when the formula ended.
 * @returns The failure, with a sentence that says where.
 */
function stoppedAt(token: Token | undefined): ParseFailure {
  // Past the last token the formula has ended too early
  if (token === undefined) {
    return { ok: false, message: 'The formula ends too early.' }
  }
  return {
    ok: false,
    message: `Unexpected "${textOfToken(token)}" at position ${String(token.start + 1)}.`,
  }
}

/**
 * Tells whether a token is a given symbol.
 *
 * @param token - The token, or `undefined` at the end.
 * @param symbol - The symbol.
 * @returns Whether the token is that symbol.
 */
function isSymbol(token: Token | undefined, symbol: string): boolean {
  return token?.kind === 'symbol' && token.text === symbol
}

/**
 * Reads the arguments of a call, after its opening bracket: expressions separated by commas, up to the closing bracket.
 *
 * @param cursor - The cursor, past the `(`.
 * @param name - The function's name.
 * @returns The call, or what stopped the reading.
 */
function parseCall(cursor: Cursor, name: string): Parsed {
  const args: Expression[] = []
  // A call with no arguments closes at once
  if (isSymbol(cursor.peek(), ')')) {
    cursor.next()
    return { ok: true, expression: { type: 'call', name, args } }
  }
  // Each pass reads one argument and then a comma or the closing bracket
  for (;;) {
    const argument = parseSum(cursor)
    // A bad argument stops the whole call
    if (!argument.ok) {
      return argument
    }
    args.push(argument.expression)
    const separator = cursor.next()
    // The closing bracket ends the call
    if (isSymbol(separator, ')')) {
      return { ok: true, expression: { type: 'call', name, args } }
    }
    // Anything but a comma or the closing bracket is a mistake
    if (!isSymbol(separator, ',')) {
      return stoppedAt(separator)
    }
  }
}

/**
 * Reads the second end of a block, after its colon.
 *
 * @param cursor - The cursor, past the `:`.
 * @param start - The block's first end.
 * @returns The block, or what stopped the reading.
 */
function parseRangeEnd(cursor: Cursor, start: CellReference): Parsed {
  const second = cursor.next()
  const end = second?.kind === 'word' ? referenceOfWord(second.text) : null
  // The second end of a block must be a cell too
  if (end === null) {
    return stoppedAt(second)
  }
  return { ok: true, expression: { type: 'range', start, end } }
}

/**
 * Reads a word: a call when a bracket follows, a block when a colon follows a cell, a cell when it is written as one,
 * and a name otherwise.
 *
 * @param cursor - The cursor, past the word.
 * @param word - The word's text.
 * @returns The expression, or what stopped the reading.
 */
function parseWord(cursor: Cursor, word: string): Parsed {
  // A word with a bracket after it names a function
  if (isSymbol(cursor.peek(), '(')) {
    cursor.next()
    return parseCall(cursor, word.toUpperCase())
  }
  const reference = referenceOfWord(word)
  // A word that is not written as a cell is a name, which no sheet defines
  if (reference === null) {
    return { ok: true, expression: { type: 'name', name: word } }
  }
  // A colon and a second reference make a block
  if (isSymbol(cursor.peek(), ':')) {
    cursor.next()
    return parseRangeEnd(cursor, reference)
  }
  return { ok: true, expression: { type: 'reference', reference } }
}

/**
 * Finds the operator of a token, among those a level takes.
 *
 * @param token - The token, or `undefined` at the end.
 * @param operators - The operators of the level.
 * @returns The operator, or `undefined` when the token is none of them.
 */
function operatorOf(
  token: Token | undefined,
  operators: readonly Operator[],
): Operator | undefined {
  return token?.kind === 'symbol'
    ? operators.find((operator) => operator === token.text)
    : undefined
}

/**
 * Reads a bracketed expression, after its opening bracket.
 *
 * @param cursor - The cursor, past the `(`.
 * @returns The expression inside, or what stopped the reading.
 */
function parseBracket(cursor: Cursor): Parsed {
  const inner = parseSum(cursor)
  const closing = cursor.next()
  // The bracket must close where the expression inside ends
  return inner.ok && !isSymbol(closing, ')') ? stoppedAt(closing) : inner
}

/**
 * Reads a sign and the value after it.
 *
 * @param cursor - The cursor, past the sign.
 * @param operator - The sign.
 * @returns The expression, or what stopped the reading.
 */
function parseSigned(cursor: Cursor, operator: '-' | '+'): Parsed {
  const operand = parseValue(cursor)
  return operand.ok
    ? {
        ok: true,
        expression: { type: 'unary', operator, operand: operand.expression },
      }
    : operand
}

/**
 * Reads a value: a number, a cell, a block, a call, a bracketed expression, or a sign in front of one.
 *
 * @param cursor - The cursor, at the start of the value.
 * @returns The expression, or what stopped the reading.
 */
function parseValue(cursor: Cursor): Parsed {
  const token = cursor.next()
  // Each kind of token begins a value in its own way
  switch (token?.kind) {
    case 'number':
      return { ok: true, expression: { type: 'number', value: token.value } }
    case 'broken-reference':
      return { ok: true, expression: { type: 'broken-reference' } }
    case 'word':
      return parseWord(cursor, token.text)
    case 'symbol':
      // A sign applies to the value after it, and a bracket holds a whole expression
      if (token.text === '-' || token.text === '+') {
        return parseSigned(cursor, token.text)
      }
      return token.text === '(' ? parseBracket(cursor) : stoppedAt(token)
    default:
      // The formula ended where a value was needed
      return stoppedAt(token)
  }
}

/**
 * Reads one level of binary operators: values joined by the operators of that level, from the left.
 *
 * @param cursor - The cursor.
 * @param operators - The operators of this level.
 * @param readOperand - Reads what stands between them: the next level down.
 * @returns The expression, or what stopped the reading.
 */
function parseLevel(
  cursor: Cursor,
  operators: readonly Operator[],
  readOperand: (cursor: Cursor) => Parsed,
): Parsed {
  let left = readOperand(cursor)
  // Each pass takes an operator of this level and the operand after it
  for (
    let operator = operatorOf(cursor.peek(), operators);
    left.ok && operator !== undefined;
    operator = operatorOf(cursor.peek(), operators)
  ) {
    cursor.next()
    const right = readOperand(cursor)
    // A missing right operand stops the reading
    if (!right.ok) {
      return right
    }
    left = {
      ok: true,
      expression: {
        type: 'binary',
        operator,
        left: left.expression,
        right: right.expression,
      },
    }
  }
  return left
}

/**
 * Reads products and quotients, which bind tighter than sums.
 *
 * @param cursor - The cursor.
 * @returns The expression, or what stopped the reading.
 */
function parseProduct(cursor: Cursor): Parsed {
  return parseLevel(cursor, PRODUCT_OPERATORS, parseValue)
}

/**
 * Reads sums and differences: the loosest level of a formula.
 *
 * @param cursor - The cursor.
 * @returns The expression, or what stopped the reading.
 */
function parseSum(cursor: Cursor): Parsed {
  return parseLevel(cursor, SUM_OPERATORS, parseProduct)
}

/**
 * Reads a formula's text into a tree. A formula is made of numbers, cells (`B2`, `$B$2`), blocks (`B2:D4`), calls
 * (`SUM(B2:B5)`), the operators `+ - * /` and brackets; the leading `=` is the caller's to take off.
 *
 * The evaluation of a sheet calls it once for each formula, and the editing of a cell calls it to say in words what is
 * wrong with a formula that cannot be read.
 *
 * @param text - The formula, without its leading `=`.
 * @returns The tree, or a sentence that says what stopped the reading and where.
 *
 * @example
 * ```ts
 * parseFormula('B2+3')
 * // => { ok: true, expression: { type: 'binary', operator: '+', left: …, right: { type: 'number', value: 3 } } }
 * parseFormula('B2+')
 * // => { ok: false, message: 'The formula ends too early.' }
 * ```
 */
export function parseFormula(text: string): ParseResult {
  const tokenized = tokenize(text)
  // A character no piece can begin with stops the reading before it starts
  if (!tokenized.ok) {
    return tokenized
  }
  const cursor = cursorOver(tokenized.tokens)
  const parsed = parseSum(cursor)
  const leftOver = cursor.peek()
  // A formula that read to the end of an expression must have nothing left
  if (parsed.ok && leftOver !== undefined) {
    return stoppedAt(leftOver)
  }
  return parsed
}
