import { expect, test } from 'vitest'

import { FIELDS } from './filter-fields.ts'
import { EMPTY_QUERY } from './filter-form.ts'
import {
  announcementOf,
  initialSearchState,
  keyOf,
  searchReducer,
  viewOf,
} from './search-state.ts'
import type { SearchAction, SearchState } from './search-state.ts'

/**
 * Applies actions to a state in order.
 *
 * @param state - The state to start from.
 * @param actions - What happens, first to last.
 * @returns The state after the last action.
 */
function run(state: SearchState, ...actions: SearchAction[]): SearchState {
  return actions.reduce(searchReducer, state)
}

/**
 * Lets the search that the state asks for settle, as the timer does once the form has held still.
 *
 * @param state - The state.
 * @returns The state after the search settled.
 */
function settle(state: SearchState): SearchState {
  return searchReducer(state, { type: 'settled', key: keyOf(state.form) })
}

test('the specimen starts with the example in the form and the query line, its three results already settled and said', () => {
  // Arrange
  const state = initialSearchState()

  // Act
  const view = viewOf(state)

  // Assert
  expect(state.line).toBe(
    'design system "focus ring" (button OR link) -modal from:@ana since:2026-01-01',
  )
  expect(state.form).toEqual({
    all: 'design system',
    phrase: 'focus ring',
    any: 'button link',
    none: 'modal',
    tags: '',
    language: '',
    from: '@ana',
    to: '',
    mentioning: '',
    minReplies: '',
    minLikes: '',
    minShares: '',
    since: '2026-01-01',
    until: '',
  })
  expect(view.message).toBe('3 results.')
  expect(view.phase).toBe('results')
  expect(view.posts.map((post) => post.id)).toEqual(['p03', 'p13', 'p24'])
  expect(view.chips.map((chip) => chip.label)).toEqual([
    'design',
    'system',
    '"focus ring"',
    'button OR link',
    'not modal',
    'from @ana',
    'since 2026-01-01',
  ])
  expect(state.open).toEqual(['words'])
})

test('every empty field shows a hint after "e.g." that holds no word of the example the form starts with, so a field the query line empties never reads as the old query', () => {
  // Arrange
  const exampleWords = new Set(
    initialSearchState()
      .line.toLowerCase()
      .split(/[\s"():-]+/u)
      .filter((word) => word !== ''),
  )

  // Act
  const hints = FIELDS.flatMap((field) =>
    'example' in field ? [field.example] : [],
  )
  const wordsOfTheExample = hints.flatMap((hint) =>
    hint
      .replace(/^e\.g\. /u, '')
      .toLowerCase()
      .split(/[\s#]+/u)
      .filter((word) => exampleWords.has(word)),
  )

  // Assert
  expect(hints).toEqual([
    'e.g. empty state',
    'e.g. tab order',
    'e.g. menu tooltip',
    'e.g. draft',
    'e.g. #motion',
    'e.g. @dee',
    'e.g. @eli',
    'e.g. @fay',
    'e.g. 5',
    'e.g. 20',
    'e.g. 3',
  ])
  expect(wordsOfTheExample).toEqual([])
})

test('typing in a field rewrites the query line, goes quiet, and shows the wait until the search settles', () => {
  // Arrange
  const start = initialSearchState()

  // Act
  const typed = run(start, { type: 'field', name: 'from', value: '@bo' })
  const view = viewOf(typed)

  // Assert
  expect(typed.line).toBe(
    'design system "focus ring" (button OR link) -modal from:@bo since:2026-01-01',
  )
  expect(view.message).toBe('')
  expect(view.phase).toBe('loading')
  expect(view.posts).toEqual([])
})

test('a search that settles says how many posts matched and shows them', () => {
  // Arrange
  const typed = run(initialSearchState(), {
    type: 'field',
    name: 'since',
    value: '2026-06-01',
  })

  // Act
  const settled = settle(typed)

  // Assert
  expect(viewOf(settled).message).toBe('1 result.')
  expect(viewOf(settled).posts.map((post) => post.id)).toEqual(['p03'])
})

test('a timer set for an older form changes nothing once the form has changed again', () => {
  // Arrange
  const first = run(initialSearchState(), {
    type: 'field',
    name: 'from',
    value: '@bo',
  })
  const staleKey = keyOf(first.form)
  const second = run(first, { type: 'field', name: 'from', value: '@cy' })

  // Act
  const after = searchReducer(second, { type: 'settled', key: staleKey })

  // Assert
  expect(after).toBe(second)
  expect(viewOf(after).message).toBe('')
})

test('a form that comes back to the settled search has its sentence again, with no new wait', () => {
  // Arrange
  const start = initialSearchState()

  // Act
  const away = run(start, { type: 'field', name: 'from', value: '@bo' })
  const back = run(away, { type: 'field', name: 'from', value: '@ana' })

  // Assert
  expect(viewOf(away).message).toBe('')
  expect(viewOf(back).message).toBe('3 results.')
  expect(viewOf(back).phase).toBe('results')
})

test('a search with no match says so and shows the empty-results phase', () => {
  // Arrange
  const typed = run(initialSearchState(), {
    type: 'field',
    name: 'all',
    value: 'unicorn',
  })

  // Act
  const settled = settle(typed)

  // Assert
  expect(viewOf(settled).message).toBe(
    'No results. Remove a filter to widen the search.',
  )
  expect(viewOf(settled).phase).toBe('none')
})

test('Clear all empties the form and the line at once, rests at once, and says no filters once it settles', () => {
  // Arrange
  const start = initialSearchState()

  // Act
  const cleared = run(start, { type: 'cleared' })
  const settled = settle(cleared)

  // Assert
  expect(cleared.form).toEqual({
    all: '',
    phrase: '',
    any: '',
    none: '',
    tags: '',
    language: '',
    from: '',
    to: '',
    mentioning: '',
    minReplies: '',
    minLikes: '',
    minShares: '',
    since: '',
    until: '',
  })
  expect(cleared.line).toBe('')
  expect(viewOf(cleared).phase).toBe('rest')
  expect(viewOf(cleared).message).toBe('')
  expect(viewOf(settled).message).toBe(
    'No filters are applied. Fill a field to search 40 posts.',
  )
})

test('Try an example fills the form with the example again', () => {
  // Arrange
  const cleared = run(initialSearchState(), { type: 'cleared' })

  // Act
  const filled = run(cleared, { type: 'example' })

  // Assert
  expect(filled.line).toBe(
    'design system "focus ring" (button OR link) -modal from:@ana since:2026-01-01',
  )
  expect(filled.form.all).toBe('design system')
})

test('a query line that can be read fills the form and stays as it was typed', () => {
  // Arrange
  const start = initialSearchState()

  // Act
  const edited = run(start, {
    type: 'line',
    text: '  "dark mode"   #dark  min-likes:5 ',
    caret: 35,
  })

  // Assert
  expect(edited.line).toBe('  "dark mode"   #dark  min-likes:5 ')
  expect(edited.lineError).toBeNull()
  expect(edited.form).toEqual({
    all: '',
    phrase: 'dark mode',
    any: '',
    none: '',
    tags: '#dark',
    language: '',
    from: '',
    to: '',
    mentioning: '',
    minReplies: '',
    minLikes: '5',
    minShares: '',
    since: '',
    until: '',
  })
})

test('a query line that cannot be read keeps the form as it was and says why', () => {
  // Arrange
  const start = initialSearchState()

  // Act
  const edited = run(start, {
    type: 'line',
    text: 'design "focus',
    caret: 13,
  })

  // Assert
  expect(edited.line).toBe('design "focus')
  expect(edited.lineError).toBe(
    'A quote is never closed. Close it, or take it out.',
  )
  expect(edited.form).toBe(start.form)
  expect(viewOf(edited).message).toBe('3 results.')
})

test('fixing the line clears its error, and leaving the line writes it in its canonical form', () => {
  // Arrange
  const broken = run(initialSearchState(), {
    type: 'line',
    text: 'design "focus',
    caret: 13,
  })

  // Act
  const fixed = run(broken, {
    type: 'line',
    text: 'design  "focus ring"',
    caret: 20,
  })
  const left = run(fixed, { type: 'line-left' })

  // Assert
  expect(fixed.lineError).toBeNull()
  expect(fixed.line).toBe('design  "focus ring"')
  expect(left.line).toBe('design "focus ring"')
})

test('leaving a line that cannot be read keeps the person’s text and the error, and its hint says why at once', () => {
  // Arrange
  const broken = run(initialSearchState(), {
    type: 'line',
    text: 'design "focus',
    caret: 13,
  })

  // Act
  const left = run(broken, { type: 'line-left' })

  // Assert
  expect(broken.lineErrorSaid).toBeNull()
  expect(left).toEqual({
    ...broken,
    lineErrorSaid: 'A quote is never closed. Close it, or take it out.',
  })
  expect(run(left, { type: 'line-left' })).toBe(left)
})

test('a line that cannot be read is said once it holds still, and a new reason waits for the line to hold still again', () => {
  // Arrange
  const broken = run(initialSearchState(), {
    type: 'line',
    text: 'design (focus',
    caret: 13,
  })

  // Act
  const still = run(broken, { type: 'line-still' })
  const typedOn = run(still, {
    type: 'line',
    text: 'design (focus) "ring',
    caret: 20,
  })
  const sameReason = run(still, {
    type: 'line',
    text: 'design (focus r',
    caret: 15,
  })

  // Assert
  expect(broken.lineErrorSaid).toBeNull()
  expect(still.lineErrorSaid).toBe(
    'A bracket is never closed. Close it, or take it out.',
  )
  expect(typedOn.lineErrorSaid).toBeNull()
  expect(sameReason.lineErrorSaid).toBe(
    'A bracket is never closed. Close it, or take it out.',
  )
})

test('typing button OR link key by key never puts the O of a half-typed OR into the form, and ends on any of the two words', () => {
  // Arrange
  const emptied = run(initialSearchState(), { type: 'cleared' })
  const line = 'button OR link'
  const keys = [...line].map((_key, index): SearchAction => ({
    type: 'line',
    text: line.slice(0, index + 1),
    caret: index + 1,
  }))

  // Act
  const states = keys.map((_key, index) =>
    run(emptied, ...keys.slice(0, index + 1)),
  )

  // Assert
  expect(states.map(({ form }) => [form.all, form.any])).toEqual([
    ['b', ''],
    ['bu', ''],
    ['but', ''],
    ['butt', ''],
    ['butto', ''],
    ['button', ''],
    ['button', ''],
    ['button', ''],
    ['button', ''],
    ['button', ''],
    ['', 'button l'],
    ['', 'button li'],
    ['', 'button lin'],
    ['', 'button link'],
  ])
  expect(states.map(({ lineError }) => lineError)).toEqual(keys.map(() => null))
  expect(states.at(-1)?.line).toBe('button OR link')
})

test('leaving the line with an OR that waits for its word says why and keeps the words before it; leaving it with a whole OR writes the bracket', () => {
  // Arrange
  const emptied = run(initialSearchState(), { type: 'cleared' })
  const waiting = run(emptied, { type: 'line', text: 'button OR', caret: 9 })
  const whole = run(emptied, {
    type: 'line',
    text: 'button OR link',
    caret: 14,
  })

  // Act
  const leftWaiting = run(waiting, { type: 'line-left' })
  const leftWhole = run(whole, { type: 'line-left' })

  // Assert
  expect(leftWaiting.line).toBe('button OR')
  expect(leftWaiting.lineError).toBe(
    'Write OR between two words, like button OR link.',
  )
  expect(leftWaiting.form.all).toBe('button')
  expect(leftWhole.line).toBe('(button OR link)')
  expect(leftWhole.lineError).toBeNull()
  expect(leftWhole.form.any).toBe('button link')
})

test('moving the caret away from an O that waits at the end of the line reads the O, and moving it in a line the form wrote changes nothing', () => {
  // Arrange
  const emptied = run(initialSearchState(), { type: 'cleared' })
  const typed = run(emptied, { type: 'line', text: 'button O', caret: 8 })
  const refused = run(initialSearchState(), {
    type: 'field',
    name: 'minLikes',
    value: '-1',
  })

  // Act
  const moved = run(typed, { type: 'caret', caret: 0 })
  const movedInWritten = run(refused, { type: 'caret', caret: 0 })

  // Assert
  expect(typed.form.all).toBe('button')
  expect(moved.form.all).toBe('button O')
  expect(moved.line).toBe('button O')
  expect(movedInWritten.form.minLikes).toBe('-1')
})

test('leaving the line with an O at its end reads the O as a word, since nothing more is typed', () => {
  // Arrange
  const emptied = run(initialSearchState(), { type: 'cleared' })
  const typed = run(emptied, { type: 'line', text: 'button O', caret: 8 })

  // Act
  const left = run(typed, { type: 'line-left' })

  // Assert
  expect(typed.form.all).toBe('button')
  expect(left.form.all).toBe('button O')
  expect(left.line).toBe('button O')
})

test('leaving a line the form wrote keeps a refused field as the person typed it', () => {
  // Arrange
  const refused = run(initialSearchState(), {
    type: 'field',
    name: 'minLikes',
    value: '-1',
  })

  // Act
  const left = run(refused, { type: 'line-left' })

  // Assert
  expect(left.form.minLikes).toBe('-1')
  expect(left.line).toBe(
    'design system "focus ring" (button OR link) -modal from:@ana since:2026-01-01',
  )
})

test('removing a chip takes its filter out of the form and the line', () => {
  // Arrange
  const state = initialSearchState()
  const chip = viewOf(state).chips.find(
    (candidate) => candidate.label === 'not modal',
  )
  // The example is written with this chip, so a missing one is a mistake the test must show
  if (chip === undefined) {
    throw new Error('The example has no "not modal" chip.')
  }

  // Act
  const after = run(state, { type: 'chip-removed', chip })

  // Assert
  expect(after.form.none).toBe('')
  expect(after.line).toBe(
    'design system "focus ring" (button OR link) from:@ana since:2026-01-01',
  )
  expect(viewOf(after).chips.map((candidate) => candidate.label)).not.toContain(
    'not modal',
  )
})

test('a negative count is left out of the search, said next to its field, and opens the group that holds it', () => {
  // Arrange
  const start = initialSearchState()

  // Act
  const typed = run(start, { type: 'field', name: 'minLikes', value: '-4' })
  const settled = settle(typed)
  const view = viewOf(settled)

  // Assert
  expect(view.problems).toEqual([
    {
      field: 'minLikes',
      message: 'A count cannot be negative. Use 0 or more.',
    },
  ])
  expect(typed.line).toBe(start.line)
  expect(typed.open).toEqual(['words', 'numbers'])
  expect(viewOf(settled).message).toBe(
    '3 results. 1 field was not applied because of a problem.',
  )
  expect(view.chips.map((chip) => chip.label)).not.toContain('-4+ likes')
})

test('two refused fields are counted in the sentence in the plural', () => {
  // Arrange
  const state = run(
    initialSearchState(),
    { type: 'field', name: 'minLikes', value: '-4' },
    { type: 'field', name: 'minShares', value: 'many' },
  )

  // Act
  const settled = settle(state)

  // Assert
  expect(viewOf(settled).message).toBe(
    '3 results. 2 fields were not applied because of a problem.',
  )
})

test('a group that is already open is not opened twice when a problem comes again', () => {
  // Arrange
  const once = run(initialSearchState(), {
    type: 'field',
    name: 'minLikes',
    value: '-4',
  })

  // Act
  const twice = run(once, { type: 'field', name: 'minShares', value: '-1' })

  // Assert
  expect(twice.open).toEqual(['words', 'numbers'])
})

test('opening and closing groups sets the groups open', () => {
  // Arrange
  const start = initialSearchState()

  // Act
  const opened = run(start, { type: 'sections', open: ['words', 'dates'] })

  // Assert
  expect(opened.open).toEqual(['words', 'dates'])
})

test('a form with only a refused field rests, since nothing is asked for', () => {
  // Arrange
  const state = run(
    initialSearchState(),
    { type: 'cleared' },
    { type: 'field', name: 'minLikes', value: '-1' },
  )

  // Act
  const view = viewOf(state)

  // Assert
  expect(view.phase).toBe('rest')
  expect(view.query).toEqual({
    all: [],
    phrase: '',
    any: [],
    none: [],
    tags: [],
    language: '',
    from: '',
    to: '',
    mentioning: '',
    minReplies: null,
    minLikes: null,
    minShares: null,
    since: '',
    until: '',
  })
  expect(view.problems).toHaveLength(1)
})

test('the sentence of a search says one result in the singular and the empty search in words', () => {
  // Arrange
  const query = { ...EMPTY_QUERY, all: ['design'] }

  // Act
  const one = announcementOf(query, [], 1)
  const many = announcementOf(query, [], 9)
  const none = announcementOf(query, [], 0)
  const rest = announcementOf(EMPTY_QUERY, [], 40)

  // Assert
  expect(one).toBe('1 result.')
  expect(many).toBe('9 results.')
  expect(none).toBe('No results. Remove a filter to widen the search.')
  expect(rest).toBe('No filters are applied. Fill a field to search 40 posts.')
})
