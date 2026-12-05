import { expect, test } from 'vitest'

import {
  EMPTY_ANSWERS,
  FINE_PRINT_TEXT,
  SCREENS,
  TASK_TEXT,
  applyAnswer,
  checkAnswers,
  countScreen,
  countWords,
  largestScreen,
  reviewLines,
  screenAt,
  totalCounts,
} from './parcel-desk.ts'
import type { Answers } from './parcel-desk.ts'

/** A finished order that meets all four requirements and fills the extras, for the tests of the review list. */
const FILLED_ANSWERS: Answers = {
  size: 'small',
  speed: 'standard',
  signature: true,
  updates: ['text', 'email'],
  insurance: false,
  giftWrap: true,
  promo: 'SPRING5',
  note: 'Leave it by the gate',
  newsletter: false,
}

test('the task card says the four requirements in the words of the task', () => {
  // Arrange
  const expected =
    'Send one small parcel. It has to arrive by Friday, and you want the cheapest option that does that. Ask for a signature on delivery. Ask for updates by text message.'

  // Act
  const text = TASK_TEXT

  // Assert
  expect(text).toBe(expected)
})

test('the crowded form counts 9 fields, 16 choices, 146 words and all 4 requirements on its one screen', () => {
  // Arrange
  const crowded = SCREENS.crowded[0]

  // Act
  const counts = crowded ? countScreen(crowded, EMPTY_ANSWERS) : null

  // Assert
  expect(SCREENS.crowded).toHaveLength(1)
  expect(counts).toEqual({
    fields: 9,
    choices: 16,
    words: 146,
    requirementsNeeded: 4,
  })
})

test('the parcel size screen counts 1 field, 4 choices and the one requirement it answers', () => {
  // Arrange
  const screen = screenAt('staged', 0)

  // Act
  const counts = countScreen(screen, EMPTY_ANSWERS)

  // Assert
  expect(screen.title).toBe('Parcel size')
  expect(counts).toEqual({
    fields: 1,
    choices: 4,
    words: 34,
    requirementsNeeded: 1,
  })
})

test('the delivery speed screen counts 1 field and 5 choices', () => {
  // Arrange
  const screen = screenAt('staged', 1)

  // Act
  const counts = countScreen(screen, EMPTY_ANSWERS)

  // Assert
  expect(screen.title).toBe('Delivery speed')
  expect(counts).toEqual({
    fields: 1,
    choices: 5,
    words: 40,
    requirementsNeeded: 1,
  })
})

test('the updates and signature screen counts 2 fields, 4 choices and both requirements it answers', () => {
  // Arrange
  const screen = screenAt('staged', 2)

  // Act
  const counts = countScreen(screen, EMPTY_ANSWERS)

  // Assert
  expect(screen.title).toBe('Updates and signature')
  expect(counts).toEqual({
    fields: 2,
    choices: 4,
    words: 20,
    requirementsNeeded: 2,
  })
})

test('the extras screen counts 5 fields and 3 choices, and no requirement needs an answer there', () => {
  // Arrange
  const screen = screenAt('staged', 3)

  // Act
  const counts = countScreen(screen, EMPTY_ANSWERS)

  // Assert
  expect(screen.title).toBe('Extras')
  expect(counts).toEqual({
    fields: 5,
    choices: 3,
    words: 39,
    requirementsNeeded: 0,
  })
})

test('the review screen counts no field and no choice, and its words grow with what the reader answered', () => {
  // Arrange
  const screen = screenAt('staged', 4)

  // Act
  const withNothing = countScreen(screen, EMPTY_ANSWERS)
  const withAnswers = countScreen(screen, FILLED_ANSWERS)

  // Assert
  expect(screen.title).toBe('Review')
  expect(withNothing).toEqual({
    fields: 0,
    choices: 0,
    words: 82,
    requirementsNeeded: 0,
  })
  expect(withAnswers.words).toBe(93)
})

test('both versions hold the same 9 fields and 16 choices, and each of the four requirements is asked once', () => {
  // Arrange
  const crowded = totalCounts('crowded')

  // Act
  const staged = totalCounts('staged')

  // Assert
  expect(crowded.fields).toBe(9)
  expect(crowded.choices).toBe(16)
  expect(staged.fields).toBe(9)
  expect(staged.choices).toBe(16)
  expect(staged.requirementsNeeded).toBe(4)
})

test('the staged flow has five screens, each with its step line, which the comparison sentence says in words', () => {
  // Arrange
  const screens = SCREENS.staged

  // Act
  const stepLines = screens.map((screen) => screen.stepLine)

  // Assert
  expect(stepLines).toEqual([
    'Step 1 of 5',
    'Step 2 of 5',
    'Step 3 of 5',
    'Step 4 of 5',
    'Step 5 of 5',
  ])
})

test('the staged flow puts the same banner and the same fine print on its screens as the crowded form shows', () => {
  // Arrange
  const crowdedItems = screenAt('crowded', 0).items.map((item) => item.kind)

  // Act
  const stagedItems = SCREENS.staged.flatMap((screen) =>
    screen.items.map((item) => item.kind),
  )

  // Assert
  expect(crowdedItems.filter((kind) => kind === 'banner')).toHaveLength(1)
  expect(crowdedItems.filter((kind) => kind === 'finePrint')).toHaveLength(1)
  expect(stagedItems.filter((kind) => kind === 'banner')).toHaveLength(1)
  expect(stagedItems.filter((kind) => kind === 'finePrint')).toHaveLength(1)
})

test('Back stands dashed on the first screen only, Skip belongs to the extras, and the review ends with Place order', () => {
  // Arrange
  const staged = SCREENS.staged

  // Act
  const buttons = staged.map((screen) =>
    screen.actions.map(
      (action) =>
        `${action.label}${action.available ? '' : ' (not available)'}`,
    ),
  )

  // Assert
  expect(buttons).toEqual([
    ['Back (not available)', 'Next'],
    ['Back', 'Next'],
    ['Back', 'Next'],
    ['Back', 'Skip', 'Next'],
    ['Back', 'Place order'],
  ])
  expect(SCREENS.crowded[0]?.actions.map((action) => action.label)).toEqual([
    'Place order',
  ])
})

test('a screen place outside the version gives the crowded form, so a drawn screen is never missing', () => {
  // Arrange
  const place = 9

  // Act
  const screen = screenAt('staged', place)

  // Assert
  expect(screen.title).toBe('Send a parcel')
})

test('the fine print is 41 words of delivery windows and refunds', () => {
  // Arrange
  const text = FINE_PRINT_TEXT

  // Act
  const words = countWords(text)

  // Assert
  expect(words).toBe(41)
})

test('words are counted between spaces, and a blank string holds none', () => {
  // Arrange
  const blank = '   '
  const spaced = '  Spring   sale: free\tbubble wrap  '

  // Act
  const counts = [countWords(blank), countWords(spaced)]

  // Assert
  expect(counts).toEqual([0, 5])
})

test('the busiest screen of the crowded form is its one screen, and of the staged flow it is the extras', () => {
  // Arrange
  const crowded = largestScreen('crowded')

  // Act
  const staged = largestScreen('staged')

  // Assert
  expect(crowded.counts).toEqual({
    fields: 9,
    choices: 16,
    words: 146,
    requirementsNeeded: 4,
  })
  expect(staged.screen.title).toBe('Extras')
  expect(staged.counts).toEqual({
    fields: 5,
    choices: 3,
    words: 39,
    requirementsNeeded: 0,
  })
})

test('Small, Standard, a signature and text updates meet all four requirements', () => {
  // Arrange
  const answers = FILLED_ANSWERS

  // Act
  const missed = checkAnswers(answers)

  // Assert
  expect(missed).toEqual([])
})

test('an empty order misses all four requirements, in the task card order', () => {
  // Arrange
  const answers = EMPTY_ANSWERS

  // Act
  const missed = checkAnswers(answers)

  // Assert
  expect(missed).toEqual(['size', 'speed', 'signature', 'textUpdates'])
})

test('a Large parcel misses the size requirement and nothing else', () => {
  // Arrange
  const answers: Answers = { ...FILLED_ANSWERS, size: 'large' }

  // Act
  const missed = checkAnswers(answers)

  // Assert
  expect(missed).toEqual(['size'])
})

test('Economy is cheaper but arrives the Monday after, so it misses the speed requirement', () => {
  // Arrange
  const answers: Answers = { ...FILLED_ANSWERS, speed: 'economy' }

  // Act
  const missed = checkAnswers(answers)

  // Assert
  expect(missed).toEqual(['speed'])
})

test('Two days arrives in time but costs more than Standard, so it misses the speed requirement', () => {
  // Arrange
  const answers: Answers = { ...FILLED_ANSWERS, speed: 'twoDays' }

  // Act
  const missed = checkAnswers(answers)

  // Assert
  expect(missed).toEqual(['speed'])
})

test('no signature misses the signature requirement and nothing else', () => {
  // Arrange
  const answers: Answers = { ...FILLED_ANSWERS, signature: false }

  // Act
  const missed = checkAnswers(answers)

  // Assert
  expect(missed).toEqual(['signature'])
})

test('email and app updates without the text message miss the text updates requirement', () => {
  // Arrange
  const answers: Answers = { ...FILLED_ANSWERS, updates: ['email', 'app'] }

  // Act
  const missed = checkAnswers(answers)

  // Assert
  expect(missed).toEqual(['textUpdates'])
})

test('ticking other boxes beside the text message still meets the text updates requirement', () => {
  // Arrange
  const answers: Answers = {
    ...FILLED_ANSWERS,
    updates: ['email', 'text', 'app'],
  }

  // Act
  const missed = checkAnswers(answers)

  // Assert
  expect(missed).toEqual([])
})

test('a radio answer replaces the one before, and a box answer sets or clears its own box', () => {
  // Arrange
  const first = applyAnswer(EMPTY_ANSWERS, { field: 'size', value: 'small' })

  // Act
  const second = applyAnswer(first, { field: 'size', value: 'medium' })
  const ticked = applyAnswer(second, { field: 'giftWrap', value: true })
  const cleared = applyAnswer(ticked, { field: 'giftWrap', value: false })

  // Assert
  expect(first.size).toBe('small')
  expect(second.size).toBe('medium')
  expect(ticked.giftWrap).toBe(true)
  expect(cleared.giftWrap).toBe(false)
})

test('typed text is stored whole in the promo code and the note', () => {
  // Arrange
  const answers = EMPTY_ANSWERS

  // Act
  const withPromo = applyAnswer(answers, { field: 'promo', value: 'SPRING5' })
  const withNote = applyAnswer(withPromo, {
    field: 'note',
    value: 'Leave it by the gate',
  })

  // Assert
  expect(withNote.promo).toBe('SPRING5')
  expect(withNote.note).toBe('Leave it by the gate')
})

test('each box of the updates group is ticked once and cleared on its own', () => {
  // Arrange
  const withText = applyAnswer(EMPTY_ANSWERS, {
    field: 'updates',
    option: 'text',
    value: true,
  })

  // Act
  const withTextAgain = applyAnswer(withText, {
    field: 'updates',
    option: 'text',
    value: true,
  })
  const withEmailToo = applyAnswer(withTextAgain, {
    field: 'updates',
    option: 'email',
    value: true,
  })
  const withoutText = applyAnswer(withEmailToo, {
    field: 'updates',
    option: 'text',
    value: false,
  })

  // Assert
  expect(withTextAgain.updates).toEqual(['text'])
  expect(withEmailToo.updates).toEqual(['text', 'email'])
  expect(withoutText.updates).toEqual(['email'])
})

test('the review list has one line for each of the nine questions and says Not chosen, None or No for what is empty', () => {
  // Arrange
  const answers = EMPTY_ANSWERS

  // Act
  const lines = reviewLines(answers)

  // Assert
  expect(lines).toEqual([
    { label: 'Parcel size', answer: 'Not chosen' },
    { label: 'Delivery speed', answer: 'Not chosen' },
    { label: 'Signature on delivery', answer: 'No' },
    { label: 'Updates by', answer: 'None' },
    { label: 'Insure this parcel', answer: 'No' },
    { label: 'Gift wrap', answer: 'No' },
    { label: 'Promo code', answer: 'None' },
    { label: 'Note for the courier', answer: 'None' },
    { label: 'Parcel newsletter', answer: 'No' },
  ])
})

test('the review list writes each answer in words: the option with its detail, the ticked boxes in the page order, Yes and the typed text', () => {
  // Arrange
  const answers = FILLED_ANSWERS

  // Act
  const lines = reviewLines(answers)

  // Assert
  expect(lines).toEqual([
    { label: 'Parcel size', answer: 'Small, up to 1 kg' },
    { label: 'Delivery speed', answer: 'Standard, arrives Fri, $4.20' },
    { label: 'Signature on delivery', answer: 'Yes' },
    { label: 'Updates by', answer: 'Email, Text message' },
    { label: 'Insure this parcel', answer: 'No' },
    { label: 'Gift wrap', answer: 'Yes' },
    { label: 'Promo code', answer: 'SPRING5' },
    { label: 'Note for the courier', answer: 'Leave it by the gate' },
    { label: 'Parcel newsletter', answer: 'No' },
  ])
})

test('a note of spaces only reads None in the review list', () => {
  // Arrange
  const answers: Answers = { ...EMPTY_ANSWERS, note: '   ' }

  // Act
  const noteLine = reviewLines(answers).find(
    (line) => line.label === 'Note for the courier',
  )

  // Assert
  expect(noteLine?.answer).toBe('None')
})
