import { expect, test } from '@playwright/test'

/*
 * The spinner's "Inside a button" cell said "Left: ready. Right: busy" while, in a phone's stage of 342 px, the busy
 * button stood under the ready one (#1095). Words that tell a reader what a part draws are true at the reader's width
 * (`DESIGN.md`, "Words that tell a reader what to do, or what a part draws, are true at the reader's width"): the note
 * now names each button by its own words, which hold wherever the two stand.
 */

/**
 * Words that place a part by its side, which a width that stacks the parts makes false ("second" is no such word: "a
 * second press" counts presses).
 */
const SIDE_WORDS = /\b(?:left|right|above|below|under|beside)\b/iu

// A phone's stage, a phone, a tablet and a laptop
for (const width of [342, 390, 768, 1280]) {
  test(`at ${String(width)} px the "Inside a button" note names each of its two buttons by the words it shows, and no side that their places would make false (#1095)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/specimens/spinner--states')
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
    const cell = page.locator('section.cell', {
      has: page.getByRole('heading', { name: 'Inside a button', exact: true }),
    })

    // Act
    const note = (await cell.locator('.note').innerText()).replace(/\s+/gu, ' ')
    const buttons = await cell
      .locator('button')
      .evaluateAll((controls) =>
        controls.map((control) => control.textContent.trim()),
      )
    const tops = await cell
      .locator('button')
      .evaluateAll((controls) =>
        controls.map((control) =>
          Math.round(control.getBoundingClientRect().top),
        ),
      )

    // Assert
    expect(buttons).toEqual(['Save invoice', 'Saving…'])
    expect(note).toContain('Save invoice is ready')
    expect(note).toContain('Saving… is busy')
    expect(note).not.toMatch(SIDE_WORDS)
    // The words hold however the two stand: side by side from 390 px, one under the other in a phone's stage
    expect(new Set(tops).size).toBe(width === 342 ? 2 : 1)
  })
}
