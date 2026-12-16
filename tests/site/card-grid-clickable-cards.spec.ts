import { expect, test } from '@playwright/test'
import type { Locator } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/**
 * The clickable cards' cell "Focus and press" names the cards it draws (the design review of the pull request of #1038,
 * #1039, #1041 and #1045, #1054): its note sent the reader to a second and a third card, and the cell holds two.
 */

/** The specimen page of the clickable cards. */
const CLICKABLE_CARDS = '/specimens/card-grid--clickable-cards'

/** The ordinal words a note may name a card by, in the order of the cards. */
const ORDINALS = ['first', 'second', 'third', 'fourth'] as const

/** A card that a note names, or that the cell holds: its place and the state it holds on. */
interface HeldCard {
  /** Its place among the cell's cards, as a note says it. */
  readonly ordinal: string
  /** The state it holds on: `focus` or `press`. */
  readonly state: string
}

/**
 * Reads the cards a note names and the state it says each holds on, from sentences such as "The first card here holds
 * focus on, the second holds the press on".
 *
 * @param note - The note's words.
 * @returns Each named card, in the note's order.
 */
function cardsNamedIn(note: string): HeldCard[] {
  const named =
    /\b(first|second|third|fourth)\b(?: card)?(?: here)? holds (focus|the press) on/gu
  return [...note.matchAll(named)].map((match) => ({
    ordinal: match[1] ?? '',
    state: (match[2] ?? '').replace('the ', ''),
  }))
}

/**
 * Reads the cards the cell holds and the state each holds on, by the class that holds it.
 *
 * @param cards - The cell's cards.
 * @returns Each card with its ordinal and its held state.
 */
async function cardsHeldIn(cards: Locator): Promise<HeldCard[]> {
  const classes = await cards.evaluateAll((items) =>
    items.map((item) => item.className),
  )
  return classes.map((className, index) => ({
    ordinal: ORDINALS[index] ?? String(index + 1),
    // A card that holds no state on reads as none, so a live card beside the held ones fails the match
    state: /\bis-(focus|press)\b/u.exec(className)?.[1] ?? 'none',
  }))
}

// A phone's stage, a phone, a tablet and a laptop
for (const width of [342, 390, 768, 1280]) {
  test(`the clickable cards' Focus and press note names the cards its cell draws, the first holding focus on and the second the press, at ${String(width)}px (#1054)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, CLICKABLE_CARDS)
    const cell = page
      .locator('section.cell')
      .filter({ has: page.getByRole('heading', { name: 'Focus and press' }) })

    // Act
    const note = (await cell.locator('.note').innerText()).replace(/\s+/gu, ' ')
    const named = cardsNamedIn(note)
    const held = await cardsHeldIn(cell.locator('li.card'))

    // Assert
    await expect(cell.locator('li.card')).toHaveCount(2)
    expect(named).toEqual([
      { ordinal: 'first', state: 'focus' },
      { ordinal: 'second', state: 'press' },
    ])
    expect(held).toEqual(named)
  })
}
