import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { pressTab } from './tab-key.ts'

/** The pages that hold a section track, with the words of its pills in their order. */
const TRACKS = [
  {
    address: '/systems/primer',
    pills: ['Overview', 'Principles', 'Tokens', 'Atlas', 'Read'],
  },
  {
    address: '/exhibitions/five-ways-to-wait',
    pills: [
      'Five ways',
      'What each one promises',
      'Choosing',
      'Less motion',
      'In the Atlas',
      'Read',
    ],
  },
]

/** A phone, a tablet and a laptop: at 390px both tracks scroll inside themselves, which is where Firefox stopped on them. */
const SCREENS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]

/**
 * Puts the focus on the last Tab stop of the page before the section track, as a reader who tabs down the page has it
 * just before they reach the track.
 *
 * @param page - The page that holds the track.
 */
async function focusTheStopBeforeTheTrack(page: Page): Promise<void> {
  await page.locator('.section-nav').evaluate((nav) => {
    const stops = [
      ...document.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea, summary, [tabindex]',
      ),
    ].filter(
      (stop) =>
        stop.tabIndex >= 0 &&
        stop.closest('[inert]') === null &&
        stop.checkVisibility({ visibilityProperty: true }) &&
        // Only what stands before the track in the page's order
        (stop.compareDocumentPosition(nav) &
          Node.DOCUMENT_POSITION_FOLLOWING) !==
          0,
    )
    stops.at(-1)?.focus()
  })
}

/**
 * Presses Tab from the stop before the track until the focus leaves the track, and says where each press inside it put
 * the focus: a pill's words, or `the list` when the focus rested on the track itself. A first press that does not
 * reach the track at all says `a stop outside the track`.
 *
 * @param page - The page, with the focus on the stop before the track.
 * @param stopsAtMost - A bound on the presses: one more than the pills, and one for a stop on the list.
 * @returns The stops inside the track, in the order the Tab key reached them.
 */
async function stopsInTheTrack(
  page: Page,
  stopsAtMost: number,
): Promise<string[]> {
  const stops: string[] = []
  // Each press, until the focus has left the track or the bound is reached
  for (let press = 0; press < stopsAtMost; press += 1) {
    await pressTab(page)
    const stop = await page.evaluate(() => {
      const focused = document.activeElement
      const track = focused?.closest('.section-track') ?? null
      // A stop outside the track is no stop of it
      if (focused === null || track === null) {
        return null
      }
      return focused === track ? 'the list' : focused.textContent.trim()
    })
    // The focus is past the track, or never reached it
    if (stop === null) {
      // A first press that lands outside the track is a stop between it and the stop before it
      if (stops.length === 0) {
        stops.push('a stop outside the track')
      }
      break
    }
    stops.push(stop)
  }
  return stops
}

// Each screen, and in it each page with a track, a test of its own so that the one that fails names itself
for (const screen of SCREENS) {
  // Each page with a track, at this screen
  for (const { address, pills } of TRACKS) {
    test(`at ${String(screen.width)} px on ${address} the Tab key goes from the stop before the section track to its first pill and through every pill, never stopping on the list itself`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize(screen)
      await page.goto(address)
      await focusTheStopBeforeTheTrack(page)

      // Act
      const stops = await stopsInTheTrack(page, pills.length + 2)

      // Assert
      expect(stops).toEqual(pills)
    })
  }
}
