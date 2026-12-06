import { expect, test } from 'vitest'

import {
  PERIODS,
  billingReducer,
  equivalentLine,
  formatMoney,
  initialBilling,
  payWords,
  periodOf,
  savingPercent,
} from './billing-model.ts'

test('the yearly card is first and chosen, and the sheet starts with nothing paid', () => {
  // Arrange
  const state = initialBilling()

  // Act
  const first = PERIODS[0]

  // Assert
  expect(state).toEqual({ period: 'yearly', phase: 'idle' })
  expect(first?.id).toBe('yearly')
})

test('whole dollars are written without cents and other amounts with two digits', () => {
  // Arrange
  const amounts = [8400, 950, 700, 11400]

  // Act
  const words = amounts.map((cents) => formatMoney(cents))

  // Assert
  expect(words).toEqual(['$84', '$9.50', '$7', '$114'])
})

test('the saving badge is computed from the two prices: a year of months costs $114 and the year $84, so 26 percent', () => {
  // Arrange
  const monthly = periodOf('monthly').cents
  const yearly = periodOf('yearly').cents

  // Act
  const percent = savingPercent()

  // Assert
  expect(monthly * 12).toBe(11400)
  expect(yearly).toBe(8400)
  expect(percent).toBe(26)
})

test('each card states what the other way of paying amounts to, so that no arithmetic is needed', () => {
  // Arrange
  const yearly = equivalentLine('yearly')

  // Act
  const monthly = equivalentLine('monthly')

  // Assert
  expect(yearly).toBe('$7 a month, billed yearly')
  expect(monthly).toBe('$114 a year, billed monthly')
})

test('the pay button states the amount of the chosen card, then says Processing, then Upgraded', () => {
  // Arrange
  const yearly = initialBilling()
  const monthly = billingReducer(yearly, { type: 'choose', period: 'monthly' })

  // Act
  const idle = payWords(yearly)
  const idleMonthly = payWords(monthly)
  const paying = payWords(billingReducer(monthly, { type: 'pay' }))
  const paid = payWords(
    billingReducer(billingReducer(monthly, { type: 'pay' }), {
      type: 'finish',
    }),
  )

  // Assert
  expect(idle).toBe('Upgrade and pay $84')
  expect(idleMonthly).toBe('Upgrade and pay $9.50')
  expect(paying).toBe('Processing')
  expect(paid).toBe('Upgraded')
})

test('a press on the pay button while a payment runs starts nothing new, and the card cannot change under it', () => {
  // Arrange
  const paying = billingReducer(initialBilling(), { type: 'pay' })

  // Act
  const pressedAgain = billingReducer(paying, { type: 'pay' })
  const cardChanged = billingReducer(paying, {
    type: 'choose',
    period: 'monthly',
  })

  // Assert
  expect(pressedAgain).toBe(paying)
  expect(cardChanged).toBe(paying)
})

test('choosing a card after a finished payment starts a new one with that card', () => {
  // Arrange
  const paid = billingReducer(
    billingReducer(initialBilling(), { type: 'pay' }),
    { type: 'finish' },
  )

  // Act
  const after = billingReducer(paid, { type: 'choose', period: 'monthly' })

  // Assert
  expect(after).toEqual({ period: 'monthly', phase: 'idle' })
})
