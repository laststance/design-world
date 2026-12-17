import { expect, test } from 'vitest'

import {
  FIRST_WALLET,
  OTHER_WALLETS,
  checkoutReducer,
  emailErrorOf,
  initialCheckoutState,
  methodName,
  payLabelOf,
  receiptOf,
} from './checkout-model.ts'

test('starts with nothing paid, the saved card chosen and the other wallets folded away', () => {
  // Arrange (nothing to build: the model gives its own first state)
  // Act
  const state = initialCheckoutState()

  // Assert
  expect(state).toEqual({
    phase: 'choosing',
    isMoreOpen: false,
    email: '',
    emailError: '',
    method: 'card',
    paidWith: '',
  })
})

test('asks for an address when the field is empty and for a mended one when it is wrong', () => {
  // Arrange
  const empty = ''
  const unfinished = 'ines@'
  const fine = ' ines@example.com '

  // Act
  const results = [empty, unfinished, fine].map(emailErrorOf)

  // Assert
  expect(results).toEqual([
    'Enter your email address.',
    'Enter an address like name@example.com.',
    '',
  ])
})

test('pressing Pay with no email keeps the sheet on the fault and pays nothing', () => {
  // Arrange
  const first = initialCheckoutState()

  // Act
  const state = checkoutReducer(first, { type: 'pay' })

  // Assert
  expect(state.phase).toBe('choosing')
  expect(state.emailError).toBe('Enter your email address.')
})

test('pressing Pay with an address starts the payment with the chosen saved method', () => {
  // Arrange
  const typed = checkoutReducer(initialCheckoutState(), {
    type: 'email',
    email: 'ines@example.com',
  })
  const bank = checkoutReducer(typed, { type: 'method', method: 'bank' })

  // Act
  const state = checkoutReducer(bank, { type: 'pay' })

  // Assert
  expect(state.phase).toBe('paying')
  expect(state.paidWith).toBe('Bank transfer')
})

test('a wallet button pays at once with no email, since the wallet already holds the address and the card', () => {
  // Arrange
  const first = initialCheckoutState()

  // Act
  const state = checkoutReducer(first, { type: 'wallet', wallet: FIRST_WALLET })

  // Assert
  expect(state.phase).toBe('paying')
  expect(state.paidWith).toBe('Quillmere Wallet')
  expect(state.emailError).toBe('')
})

test('writing in the email field takes the complaint away, so that the reader is not told off while mending it', () => {
  // Arrange
  const faulty = checkoutReducer(initialCheckoutState(), { type: 'pay' })

  // Act
  const state = checkoutReducer(faulty, { type: 'email', email: 'i' })

  // Assert
  expect(faulty.emailError).toBe('Enter your email address.')
  expect(state.emailError).toBe('')
})

test('a payment that is on its way takes no second press, so that nothing is paid twice', () => {
  // Arrange
  const paying = checkoutReducer(initialCheckoutState(), {
    type: 'wallet',
    wallet: FIRST_WALLET,
  })

  // Act
  const again = checkoutReducer(paying, {
    type: 'wallet',
    wallet: OTHER_WALLETS[0] ?? FIRST_WALLET,
  })

  // Assert
  expect(again).toBe(paying)
})

test('a payment ends in the thank-you, and the receipt says how it was paid', () => {
  // Arrange
  const paying = checkoutReducer(initialCheckoutState(), {
    type: 'wallet',
    wallet: OTHER_WALLETS[0] ?? FIRST_WALLET,
  })

  // Act
  const paid = checkoutReducer(paying, { type: 'finish' })

  // Assert
  expect(paid.phase).toBe('paid')
  expect(receiptOf(paid)).toBe('£5.00 paid with Ploverpip Pay.')
})

test('the other wallets open and fold, and opening the sheet again starts it from the first state', () => {
  // Arrange
  const opened = checkoutReducer(initialCheckoutState(), {
    type: 'toggle-more',
  })

  // Act
  const folded = checkoutReducer(opened, { type: 'toggle-more' })
  const reset = checkoutReducer(opened, { type: 'reset' })

  // Assert
  expect(opened.isMoreOpen).toBe(true)
  expect(folded.isMoreOpen).toBe(false)
  expect(reset).toEqual({
    phase: 'choosing',
    isMoreOpen: false,
    email: '',
    emailError: '',
    method: 'card',
    paidWith: '',
  })
})

test('names the Pay button for each phase, so that the button says where the payment is', () => {
  // Arrange (the phases are the model's own)
  // Act
  const labels = (['choosing', 'paying', 'paid'] as const).map(payLabelOf)

  // Assert
  expect(labels).toEqual(['Pay £5.00', 'Paying…', 'Paid'])
  expect(methodName('card')).toBe('Saved card ending 0000')
})
