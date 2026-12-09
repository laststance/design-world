import { expect, test } from 'vitest'

import { EMPTY_FORM } from './filter-fields.ts'
import type { FormValues } from './filter-fields.ts'
import { EMPTY_QUERY, formOf, readForm } from './filter-form.ts'
import type { Query } from './filter-form.ts'
import { buildQueryLine, parseQueryLine, parseTypedLine } from './query-line.ts'

/**
 * Writes the form's values for a test, from only the fields it is about.
 *
 * @param fields - The fields that are not empty.
 * @returns The form's values.
 */
function formWith(fields: Partial<FormValues>): FormValues {
  return { ...EMPTY_FORM, ...fields }
}

/**
 * Reads a line that the test expects to be readable.
 *
 * @param line - The line.
 * @returns The form it stands for.
 * @throws When the line cannot be read.
 */
function formOfLine(line: string): FormValues {
  const parsed = parseQueryLine(line)
  // A line that cannot be read is a mistake in the test
  if (!parsed.ok) {
    throw new Error(parsed.message)
  }
  return parsed.form
}

test('the query line writes words, a phrase, an OR bracket and a minus word in the order the form lists them', () => {
  // Arrange
  const query: Query = {
    ...EMPTY_QUERY,
    all: ['design', 'system'],
    phrase: 'focus ring',
    any: ['button', 'link'],
    none: ['modal'],
  }

  // Act
  const line = buildQueryLine(query)

  // Assert
  expect(line).toBe('design system "focus ring" (button OR link) -modal')
})

test('the query line writes a tag, an account, a mention, a language, three counts and two days with their own keys', () => {
  // Arrange
  const query: Query = {
    ...EMPTY_QUERY,
    tags: ['a11y', 'motion'],
    language: 'en',
    from: 'ana',
    to: 'bo',
    mentioning: 'cy',
    minReplies: 5,
    minLikes: 20,
    minShares: 0,
    since: '2026-01-01',
    until: '2026-06-30',
  }

  // Act
  const line = buildQueryLine(query)

  // Assert
  expect(line).toBe(
    '#a11y #motion lang:en from:@ana to:@bo @cy min-replies:5 min-likes:20 min-shares:0 since:2026-01-01 until:2026-06-30',
  )
})

test('an empty query is an empty line', () => {
  // Arrange
  const query = EMPTY_QUERY

  // Act
  const line = buildQueryLine(query)

  // Assert
  expect(line).toBe('')
})

test('the example line of the brief fills the form: words, phrase, OR words, a minus word, an account and a day', () => {
  // Arrange
  const line =
    'design system "focus ring" (button OR link) -modal from:@ana since:2026-01-01'

  // Act
  const form = formOfLine(line)

  // Assert
  expect(form).toEqual(
    formWith({
      all: 'design system',
      phrase: 'focus ring',
      any: 'button link',
      none: 'modal',
      from: '@ana',
      since: '2026-01-01',
    }),
  )
})

test('a line with every kind of piece fills every field of the form', () => {
  // Arrange
  const line =
    'color  "dark   mode"  ( a OR b OR c )  -glare -haze #a11y from:ana to:@bo @cy lang:JA min-replies:007 min-likes:20 min-shares:3 since:2026-01-01 until:2026-06-30'

  // Act
  const form = formOfLine(line)

  // Assert
  expect(form).toEqual({
    all: 'color',
    phrase: 'dark mode',
    any: 'a b c',
    none: 'glare haze',
    tags: '#a11y',
    language: 'ja',
    from: '@ana',
    to: '@bo',
    mentioning: '@cy',
    minReplies: '7',
    minLikes: '20',
    minShares: '3',
    since: '2026-01-01',
    until: '2026-06-30',
  })
})

test('form to line to form gives the same fields, for a form that holds every kind of field', () => {
  // Arrange
  const typed = formWith({
    all: '  design   system ',
    phrase: ' "focus"  ring ',
    any: 'button OR link',
    none: '-modal   dialog',
    tags: '#a11y  motion',
    language: 'en',
    from: ' @ana ',
    to: 'bo',
    mentioning: '@@cy',
    minReplies: '5',
    minLikes: '20',
    minShares: '3',
    since: '2026-01-01',
    until: '2026-06-30',
  })
  const { query } = readForm(typed)

  // Act
  const line = buildQueryLine(query)
  const back = formOfLine(line)

  // Assert
  expect(line).toBe(
    'design system "focus ring" (button OR link) -modal -dialog #a11y #motion lang:en from:@ana to:@bo @cy min-replies:5 min-likes:20 min-shares:3 since:2026-01-01 until:2026-06-30',
  )
  expect(back).toEqual({
    all: 'design system',
    phrase: 'focus ring',
    any: 'button link',
    none: 'modal dialog',
    tags: '#a11y #motion',
    language: 'en',
    from: '@ana',
    to: '@bo',
    mentioning: '@cy',
    minReplies: '5',
    minLikes: '20',
    minShares: '3',
    since: '2026-01-01',
    until: '2026-06-30',
  })
  expect(readForm(back).query).toEqual(query)
})

test('a query written, read and written again gives the same line, for the forms of one field and the forms of all', () => {
  // Arrange
  const forms = [
    formWith({}),
    formWith({ all: 'one' }),
    formWith({ phrase: 'a b c' }),
    formWith({ any: 'x' }),
    formWith({ none: 'co-op' }),
    formWith({ tags: '#one #two' }),
    formWith({ minShares: '0' }),
    formWith({ all: "it's v1.2 日本語", none: 'x_y' }),
    formWith({ language: 'es', until: '2025-12-31' }),
  ]

  // Act
  const lines = forms.map((form) => buildQueryLine(readForm(form).query))
  const again = lines.map((line) =>
    buildQueryLine(readForm(formOfLine(line)).query),
  )

  // Assert
  expect(lines).toEqual([
    '',
    'one',
    '"a b c"',
    '(x)',
    '-co-op',
    '#one #two',
    'min-shares:0',
    "it's v1.2 日本語 -x_y",
    'lang:es until:2025-12-31',
  ])
  expect(again).toEqual(lines)
})

test('the form shows what a query holds the way the person would type it: tags with a hash, accounts with an at sign', () => {
  // Arrange
  const query: Query = { ...EMPTY_QUERY, tags: ['a11y'], from: 'ana' }

  // Act
  const form = formOf(query)

  // Assert
  expect(form.tags).toBe('#a11y')
  expect(form.from).toBe('@ana')
})

test('a quote that is never closed is named, and the form is not changed', () => {
  // Arrange
  const line = 'design "focus ring'

  // Act
  const parsed = parseQueryLine(line)

  // Assert
  expect(parsed).toEqual({
    ok: false,
    message: 'A quote is never closed. Close it, or take it out.',
  })
})

test('a bracket that is never closed and a closing bracket with no opening one are each named', () => {
  // Arrange
  const lines = ['(button OR link', 'design )']

  // Act
  const messages = lines.map((line) => parseQueryLine(line))

  // Assert
  expect(messages).toEqual([
    {
      ok: false,
      message: 'A bracket is never closed. Close it, or take it out.',
    },
    {
      ok: false,
      message: 'A closing bracket has no opening one before it.',
    },
  ])
})

test('a bare OR between two words asks for any of them, as the bracket does', () => {
  // Arrange
  const lines = ['button OR link', '(button OR link)']

  // Act
  const forms = lines.map((line) => parseQueryLine(line))

  // Assert
  expect(forms).toEqual([
    { ok: true, form: formWith({ any: 'button link' }) },
    { ok: true, form: formWith({ any: 'button link' }) },
  ])
})

test('a chain of ORs is one group of any words, and the words beside the chain are still all needed', () => {
  // Arrange
  const lines = [
    'a OR b OR c',
    'design button OR link -modal',
    'button OR link design',
  ]

  // Act
  const forms = lines.map((line) => parseQueryLine(line))

  // Assert
  expect(forms).toEqual([
    { ok: true, form: formWith({ any: 'a b c' }) },
    {
      ok: true,
      form: formWith({ all: 'design', any: 'button link', none: 'modal' }),
    },
    { ok: true, form: formWith({ all: 'design', any: 'button link' }) },
  ])
})

test('a lower-case or is a word like any other, and an OR inside quotes is a word of the phrase', () => {
  // Arrange
  const lines = ['button or link', '"button OR link"']

  // Act
  const forms = lines.map((line) => parseQueryLine(line))

  // Assert
  expect(forms).toEqual([
    { ok: true, form: formWith({ all: 'button or link' }) },
    { ok: true, form: formWith({ phrase: 'button OR link' }) },
  ])
})

test('a bare OR group stands beside the accounts, the days and the counts', () => {
  // Arrange
  const line =
    'button OR link from:@ana to:@bo since:2026-01-01 until:2026-06-30 min-likes:5'

  // Act
  const parsed = parseQueryLine(line)

  // Assert
  expect(parsed).toEqual({
    ok: true,
    form: formWith({
      any: 'button link',
      from: '@ana',
      to: '@bo',
      since: '2026-01-01',
      until: '2026-06-30',
      minLikes: '5',
    }),
  })
})

test('an OR with no word on one side of it is refused with the shape to write', () => {
  // Arrange
  const lines = [
    'OR link',
    'button OR',
    'OR',
    'button OR OR link',
    'button OR -modal',
    'from:@ana OR link',
    '"focus ring" OR link',
    '#a11y OR link',
    'a OR b c OR',
  ]

  // Act
  const messages = lines.map((line) => parseQueryLine(line))

  // Assert
  expect(messages).toEqual(
    lines.map(() => ({
      ok: false,
      message: 'Write OR between two words, like button OR link.',
    })),
  )
})

test('a second group of OR words, bare or in brackets, is refused because the form has one place for them', () => {
  // Arrange
  const lines = ['a OR b c OR d', '(a OR b) c OR d', 'a OR b (c OR d)']

  // Act
  const messages = lines.map((line) => parseQueryLine(line))

  // Assert
  expect(messages).toEqual(
    lines.map(() => ({
      ok: false,
      message: 'Only one group of OR words fits the form.',
    })),
  )
})

test('a line with a bare OR, read and written again, gives the bracket and the same fields, beside every other kind of piece', () => {
  // Arrange
  const lines = [
    'button OR link',
    'a OR b OR c',
    'design button OR link -modal',
    'button OR link design',
    'button OR link from:@ana to:@bo since:2026-01-01 until:2026-06-30 min-likes:5',
  ]

  // Act
  const written = lines.map((line) =>
    buildQueryLine(readForm(formOfLine(line)).query),
  )
  const readAgain = written.map((line) => formOfLine(line))

  // Assert
  expect(written).toEqual([
    '(button OR link)',
    '(a OR b OR c)',
    'design (button OR link) -modal',
    'design (button OR link)',
    '(button OR link) from:@ana to:@bo min-likes:5 since:2026-01-01 until:2026-06-30',
  ])
  expect(readAgain).toEqual(lines.map((line) => formOfLine(line)))
})

test('while the end of the line is typed, an OR still being typed at the caret waits and the rest of the line is read', () => {
  // Arrange
  const typed: readonly (readonly [string, number])[] = [
    ['button O', 8],
    ['button OR', 9],
    ['button OR ', 10],
    ['button OR O', 11],
    ['O', 1],
    ['#a11y OR', 8],
    ['button OR l', 11],
  ]

  // Act
  const forms = typed.map(([text, caret]) => parseTypedLine(text, caret))

  // Assert
  expect(forms).toEqual([
    { ok: true, form: formWith({ all: 'button' }) },
    { ok: true, form: formWith({ all: 'button' }) },
    { ok: true, form: formWith({ all: 'button' }) },
    { ok: true, form: formWith({ all: 'button' }) },
    { ok: true, form: formWith({}) },
    { ok: true, form: formWith({ tags: '#a11y' }) },
    { ok: true, form: formWith({ any: 'button l' }) },
  ])
})

test('while the line is typed, a caret inside the line or moved away from the end reads the line whole, so no OR binds to the wrong word', () => {
  // Arrange
  const typed: readonly (readonly [string, number])[] = [
    ['button O from:@ana', 8],
    ['button OR O design', 11],
    ['a O b', 3],
    ['button O', 0],
  ]

  // Act
  const forms = typed.map(([text, caret]) => parseTypedLine(text, caret))

  // Assert
  expect(forms).toEqual([
    { ok: true, form: formWith({ all: 'button O', from: '@ana' }) },
    { ok: true, form: formWith({ all: 'design', any: 'button O' }) },
    { ok: true, form: formWith({ all: 'a O b' }) },
    { ok: true, form: formWith({ all: 'button O' }) },
  ])
})

test('while the line is typed, an OR with a space after it and no word before it says why at once, since no word can complete it', () => {
  // Arrange
  const text = '#a11y OR '

  // Act
  const parsed = parseTypedLine(text, text.length)

  // Assert
  expect(parsed).toEqual({
    ok: false,
    message: 'Write OR between two words, like button OR link.',
  })
})

test('while the line is typed, an O with a space after it, a longer word, an O inside quotes and an OR with a word after it are read at once', () => {
  // Arrange
  const typed: readonly (readonly [string, number])[] = [
    ['button O ', 9],
    ['button ORDER', 12],
    ['"focus O ring"', 8],
    ['button OR link', 9],
    ['button OR link', 14],
  ]

  // Act
  const forms = typed.map(([text, caret]) => parseTypedLine(text, caret))

  // Assert
  expect(forms).toEqual([
    { ok: true, form: formWith({ all: 'button O' }) },
    { ok: true, form: formWith({ all: 'button ORDER' }) },
    { ok: true, form: formWith({ phrase: 'focus O ring' }) },
    { ok: true, form: formWith({ any: 'button link' }) },
    { ok: true, form: formWith({ any: 'button link' }) },
  ])
})

test('while the line is typed, a line that cannot be read for another reason still says why', () => {
  // Arrange
  const text = 'design "focus O'

  // Act
  const parsed = parseTypedLine(text, text.length)

  // Assert
  expect(parsed).toEqual({
    ok: false,
    message: 'A quote is never closed. Close it, or take it out.',
  })
})

test('a key that only an object prototype holds, such as constructor, is refused as a filter the form does not know', () => {
  // Arrange
  const lines = ['constructor:x', '__proto__:a', 'button OR link constructor:x']

  // Act
  const messages = lines.map((line) => parseQueryLine(line))

  // Assert
  expect(messages).toEqual([
    {
      ok: false,
      message:
        '"constructor:" is not a filter. Use from, to, since, until, lang, min-replies, min-likes, min-shares.',
    },
    {
      ok: false,
      message:
        '"__proto__:" is not a filter. Use from, to, since, until, lang, min-replies, min-likes, min-shares.',
    },
    {
      ok: false,
      message:
        '"constructor:" is not a filter. Use from, to, since, until, lang, min-replies, min-likes, min-shares.',
    },
  ])
})

test('a bracket that does not alternate words with OR, and a second bracket, are refused with the shape to write', () => {
  // Arrange
  const lines = ['(button link)', '(button OR)', '()', '(a OR b) (c OR d)']

  // Act
  const messages = lines.map((line) => parseQueryLine(line))

  // Assert
  expect(messages).toEqual([
    {
      ok: false,
      message:
        'Write words with OR between them inside the brackets, like (button OR link).',
    },
    {
      ok: false,
      message:
        'Write words with OR between them inside the brackets, like (button OR link).',
    },
    {
      ok: false,
      message:
        'Write words with OR between them inside the brackets, like (button OR link).',
    },
    { ok: false, message: 'Only one group of OR words fits the form.' },
  ])
})

test('a second phrase, an empty phrase and a minus before a quote are refused in words', () => {
  // Arrange
  const lines = ['"a b" "c d"', '""', '-"dark mode"']

  // Act
  const messages = lines.map((line) => parseQueryLine(line))

  // Assert
  expect(messages).toEqual([
    {
      ok: false,
      message:
        'Only one exact phrase fits the form. Write the other words outside quotes.',
    },
    { ok: false, message: 'Put the words of the phrase between the quotes.' },
    { ok: false, message: 'Write a minus right before one word, like -modal.' },
  ])
})

test('a filter the form has no field for, and a filter written twice, are refused and named', () => {
  // Arrange
  const lines = ['colour:red', 'from:@ana from:@bo']

  // Act
  const messages = lines.map((line) => parseQueryLine(line))

  // Assert
  expect(messages).toEqual([
    {
      ok: false,
      message:
        '"colour:" is not a filter. Use from, to, since, until, lang, min-replies, min-likes, min-shares.',
    },
    { ok: false, message: 'from: is written twice. Keep one.' },
  ])
})

test('a day that does not exist, a language the posts do not use and a count that is no number are refused', () => {
  // Arrange
  const lines = ['since:2026-02-30', 'until:soon', 'lang:fr', 'min-likes:many']

  // Act
  const messages = lines.map((line) => parseQueryLine(line))

  // Assert
  expect(messages).toEqual([
    {
      ok: false,
      message: 'Write a day that exists as year-month-day, like 2026-01-31.',
    },
    {
      ok: false,
      message: 'Write a day that exists as year-month-day, like 2026-01-31.',
    },
    {
      ok: false,
      message: 'The posts are written in en, ja, es. Write lang:en, for one.',
    },
    { ok: false, message: 'Write a count as a number, like min-likes:20.' },
  ])
})

test('an account that is no name, a tag with nothing after its hash and a second mention are refused', () => {
  // Arrange
  const lines = ['from:@', '#', '#a-b', '@', '@cy @dee']

  // Act
  const messages = lines.map((line) => parseQueryLine(line))

  // Assert
  expect(messages).toEqual([
    {
      ok: false,
      message: 'Write an account as @name, like from:@ana.',
    },
    { ok: false, message: 'Write a tag as #name, like #a11y.' },
    { ok: false, message: 'Write a tag as #name, like #a11y.' },
    { ok: false, message: 'Write a mention as @name, like @cy.' },
    {
      ok: false,
      message: 'Only one mention fits the form. Keep one @name.',
    },
  ])
})

test('a count with a minus is read, so that the form can refuse it next to its field', () => {
  // Arrange
  const line = 'min-replies:-3'

  // Act
  const form = formOfLine(line)

  // Assert
  expect(form.minReplies).toBe('-3')
  expect(readForm(form).problems).toEqual([
    {
      field: 'minReplies',
      message: 'A count cannot be negative. Use 0 or more.',
    },
  ])
})

test('a piece that is no word is refused with the marks a word may hold', () => {
  // Arrange
  const line = 'design $$'

  // Act
  const parsed = parseQueryLine(line)

  // Assert
  expect(parsed).toEqual({
    ok: false,
    message: '"$$" is not a word. Use letters, digits and the marks _ \' . -',
  })
})
