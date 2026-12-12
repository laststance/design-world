// @vitest-environment happy-dom
import { act } from 'react'
import type { ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import type { SpecimenProps } from '../specimen-state.ts'

import BottomBarManage from './BottomBarManage.tsx'
import CornerAcceptReject from './CornerAcceptReject.tsx'
import CornerSwitchPanel from './CornerSwitchPanel.tsx'
import IllustratedThreeChoice from './IllustratedThreeChoice.tsx'
import ModalDeclineAccept from './ModalDeclineAccept.tsx'
import OkOnlyNotice from './OkOnlyNotice.tsx'
import PreferenceLayer from './PreferenceLayer.tsx'
import ThreeButtonCard from './ThreeButtonCard.tsx'
import ThreeColumnBar from './ThreeColumnBar.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  window.sessionStorage.clear()
  // These tests read what the page holds once a notice has gone: a reader who asked for less motion has no exit to wait for
  // (`NoticeMotion.test.tsx` holds the exit of a reader who allows motion)
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)',
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

/**
 * Draws a variant in a state and waits until it is on the page.
 *
 * @param Specimen - The variant's component.
 * @param initialState - The state it starts in.
 */
async function draw(
  Specimen: ComponentType<SpecimenProps>,
  initialState: 'open' | 'closed' = 'open',
): Promise<void> {
  await act(async () => {
    root.render(<Specimen initialState={initialState} />)
  })
}

/**
 * Presses an element the way a mouse does: one click.
 *
 * @param element - The element to press.
 */
async function press(element: Element): Promise<void> {
  await act(async () => {
    // happy-dom has no pointer model: one click is what a press comes to there
    if (element instanceof HTMLElement) {
      element.click()
    }
  })
}

/**
 * Finds a button by the words it shows or by its name.
 *
 * @param name - The words or the accessible name.
 * @returns The button.
 * @throws When no button has the name.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const button = Array.from(document.querySelectorAll('button')).find(
    (candidate) =>
      candidate.textContent.trim() === name ||
      candidate.getAttribute('aria-label') === name,
  )
  // A name the specimen does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The specimen has no button named ${name}.`)
  }
  return button
}

/**
 * Finds the notice of the first layer: a labelled region.
 *
 * @returns The region, or `null` while the first layer is away.
 */
function noticeRegion(): HTMLElement | null {
  return document.querySelector('[aria-label="Cookie notice"]')
}

/**
 * Finds the open dialog.
 *
 * @returns The dialog, or `null` while none is open.
 */
function openDialog(): HTMLElement | null {
  return document.querySelector('[role="dialog"]')
}

/**
 * Reads what the bar above the shop says of the answer.
 *
 * @returns The live line's text.
 */
function answerLine(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Finds a switch by the name of its purpose.
 *
 * @param name - The purpose's name.
 * @returns The switch.
 * @throws When no switch has the name.
 */
function switchNamed(name: string): HTMLElement {
  const control = Array.from(
    document.querySelectorAll<HTMLElement>('[role="switch"]'),
  ).find((candidate) => {
    const labelId = candidate.getAttribute('aria-labelledby') ?? ''
    return document.getElementById(labelId)?.textContent.trim() === name
  })
  // A purpose the specimen does not list is a mistake of the test
  if (control === undefined) {
    throw new Error(`The specimen has no switch named ${name}.`)
  }
  return control
}

test('the corner card shows its notice before an answer, and the bar says only necessary storage runs', async () => {
  // Arrange
  await draw(CornerAcceptReject)

  // Act
  const line = answerLine()

  // Assert
  expect(noticeRegion()).not.toBeNull()
  expect(line).toBe('Cookie answer: none yet. Only necessary storage runs.')
})

test('pressing Accept on the corner card ends the notice and keeps all cookies in the tab', async () => {
  // Arrange
  await draw(CornerAcceptReject)

  // Act
  await press(buttonNamed('Accept'))

  // Assert
  expect(noticeRegion()).toBeNull()
  expect(answerLine()).toBe(
    'Cookie answer: all cookies. Kept in this tab, as a real shop keeps it for months.',
  )
  expect(
    window.sessionStorage.getItem(
      'dw-cookie-consent:cookie-consent-banner--corner-accept-reject',
    ),
  ).toBe('{"preferences":true,"analytics":true,"marketing":true}')
})

test('pressing Reject on the corner card ends the notice and allows nothing optional', async () => {
  // Arrange
  await draw(CornerAcceptReject)

  // Act
  await press(buttonNamed('Reject'))

  // Assert
  expect(noticeRegion()).toBeNull()
  expect(answerLine()).toContain('necessary only')
})

test('the close icon of the corner card refuses, and never accepts', async () => {
  // Arrange
  await draw(CornerAcceptReject)

  // Act
  await press(buttonNamed('Close and refuse optional cookies'))

  // Assert
  expect(noticeRegion()).toBeNull()
  expect(answerLine()).toContain('necessary only')
})

test('a reload in the same tab finds the answer and the notice stays away', async () => {
  // Arrange
  await draw(CornerAcceptReject)
  await press(buttonNamed('Reject'))

  // Act
  await act(async () => {
    root.unmount()
  })
  root = createRoot(container)
  await draw(CornerAcceptReject)

  // Assert
  expect(noticeRegion()).toBeNull()
  expect(answerLine()).toContain('necessary only')
})

test('Cookie settings in the footer brings the notice back after an answer', async () => {
  // Arrange
  await draw(CornerAcceptReject)
  await press(buttonNamed('Reject'))

  // Act
  await press(buttonNamed('Cookie settings'))

  // Assert
  expect(noticeRegion()).not.toBeNull()
})

test('Cookie settings takes no press while the bottom bar shows, and takes one again once the bar is answered', async () => {
  // Arrange
  await draw(BottomBarManage)
  const settings = buttonNamed('Cookie settings')
  const idleWhileShown = settings.matches(':disabled')

  // Act
  await press(buttonNamed('Accept all cookies'))

  // Assert
  expect(idleWhileShown).toBe(true)
  expect(settings.matches(':disabled')).toBe(false)
})

test('a specimen opened closed shows no notice and still has Cookie settings', async () => {
  // Arrange
  await draw(CornerAcceptReject, 'closed')

  // Act
  const hasSettings = buttonNamed('Cookie settings')

  // Assert
  expect(noticeRegion()).toBeNull()
  expect(hasSettings.textContent).toBe('Cookie settings')
})

test('the three-button card refuses in one press with Reject all', async () => {
  // Arrange
  await draw(ThreeButtonCard)

  // Act
  await press(buttonNamed('Reject all'))

  // Assert
  expect(noticeRegion()).toBeNull()
  expect(answerLine()).toContain('necessary only')
})

test('Customise on the three-button card opens the preference dialog over the card, and closing it keeps the card', async () => {
  // Arrange
  await draw(ThreeButtonCard)

  // Act
  await press(buttonNamed('Customise'))
  const wasOpen = openDialog() !== null
  await press(buttonNamed('Close without changing the answer'))

  // Assert
  expect(wasOpen).toBe(true)
  expect(openDialog()).toBeNull()
  expect(noticeRegion()).not.toBeNull()
  expect(answerLine()).toContain('none yet')
})

test('a switch turned on in the preference dialog is stored by Save, with the other purposes off', async () => {
  // Arrange
  await draw(ThreeButtonCard)
  await press(buttonNamed('Customise'))

  // Act
  await press(switchNamed('Analytics cookies'))
  await press(buttonNamed('Save choices'))

  // Assert
  expect(openDialog()).toBeNull()
  expect(noticeRegion()).toBeNull()
  expect(answerLine()).toContain('necessary plus analytics')
})

test('the necessary switch is fixed on: a press on it changes nothing', async () => {
  // Arrange
  await draw(PreferenceLayer)
  const necessary = switchNamed('Necessary cookies')

  // Act
  await press(necessary)

  // Assert
  expect(necessary.getAttribute('aria-checked')).toBe('true')
  expect(necessary.getAttribute('aria-readonly')).toBe('true')
})

test('the optional switches of the preference dialog start off', async () => {
  // Arrange
  await draw(PreferenceLayer)

  // Act
  const states = [
    'Preference cookies',
    'Analytics cookies',
    'Marketing cookies',
  ].map((name) => switchNamed(name).getAttribute('aria-checked'))

  // Assert
  expect(states).toEqual(['false', 'false', 'false'])
})

test('Reject all at the top of the preference dialog refuses every optional purpose at once and closes it', async () => {
  // Arrange
  await draw(PreferenceLayer)

  // Act
  await press(buttonNamed('Reject all'))

  // Assert
  expect(openDialog()).toBeNull()
  expect(answerLine()).toContain('necessary only')
})

test('the preference dialog that is the notice itself leaves no answer when its close button is pressed', async () => {
  // Arrange
  await draw(PreferenceLayer)

  // Act
  await press(buttonNamed('Close without changing the answer'))

  // Assert
  expect(openDialog()).toBeNull()
  expect(answerLine()).toContain('none yet')
})

test('the list of cookies behind a disclosure opens and closes, and the button says which', async () => {
  // Arrange
  await draw(PreferenceLayer)
  const disclosure = buttonNamed('Show cookies, Analytics cookies')

  // Act
  await press(disclosure)

  // Assert
  expect(disclosure.getAttribute('aria-expanded')).toBe('true')
  expect(disclosure.textContent).toContain('Hide cookies')
})

test('the illustrated card refuses with Necessary cookies only and opens the choices with Customise settings', async () => {
  // Arrange
  await draw(IllustratedThreeChoice)

  // Act
  await press(buttonNamed('Customise settings'))
  const isOpen = openDialog() !== null
  await press(buttonNamed('Close without changing the answer'))
  await press(buttonNamed('Necessary cookies only'))

  // Assert
  expect(isOpen).toBe(true)
  expect(answerLine()).toContain('necessary only')
})

test('the modal holds the page behind it inert while it is open, and Decline lets the reader in', async () => {
  // Arrange
  await draw(ModalDeclineAccept)
  const screen = container.firstElementChild

  // Act
  const wasInert = screen?.hasAttribute('inert')
  await press(buttonNamed('Decline'))

  // Assert
  expect(wasInert).toBe(true)
  expect(openDialog()).toBeNull()
  expect(screen?.hasAttribute('inert')).toBe(false)
  expect(answerLine()).toContain('necessary only')
})

test('Accept on the modal allows all cookies', async () => {
  // Arrange
  await draw(ModalDeclineAccept)

  // Act
  await press(buttonNamed('Accept'))

  // Assert
  expect(answerLine()).toContain('all cookies')
})

test('Escape on the modal declines and never accepts', async () => {
  // Arrange
  await draw(ModalDeclineAccept)

  // Act
  await act(async () => {
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
  })

  // Assert
  expect(openDialog()).toBeNull()
  expect(answerLine()).toContain('necessary only')
})

test('Accept selection on the corner panel, with every switch left off, refuses everything optional', async () => {
  // Arrange
  await draw(CornerSwitchPanel)

  // Act
  await press(buttonNamed('Accept selection'))

  // Assert
  expect(noticeRegion()).toBeNull()
  expect(answerLine()).toContain('necessary only')
})

test('Accept selection on the corner panel stores the switch the reader turned on', async () => {
  // Arrange
  await draw(CornerSwitchPanel)

  // Act
  await press(switchNamed('Marketing cookies'))
  await press(buttonNamed('Accept selection'))

  // Assert
  expect(answerLine()).toContain('necessary plus marketing')
})

test('Accept all on the corner panel allows every optional purpose', async () => {
  // Arrange
  await draw(CornerSwitchPanel)

  // Act
  await press(buttonNamed('Accept all'))

  // Assert
  expect(answerLine()).toContain('all cookies')
})

test('the wide bar has no refusal on its first layer: More options opens it and Reject all there refuses', async () => {
  // Arrange
  await draw(ThreeColumnBar)
  const firstLayerButtons = Array.from(
    noticeRegion()?.querySelectorAll('button') ?? [],
  ).map((button) => button.textContent.trim())

  // Act
  await press(buttonNamed('More options'))
  await press(buttonNamed('Reject all'))

  // Assert
  expect(firstLayerButtons).toEqual(['Accept all', 'More options'])
  expect(answerLine()).toContain('necessary only')
})

test('the bottom bar has no refusal on its first layer: Manage cookies opens it and Reject all there refuses', async () => {
  // Arrange
  await draw(BottomBarManage)
  const firstLayerButtons = Array.from(
    noticeRegion()?.querySelectorAll('button') ?? [],
  ).map((button) => button.textContent.trim())

  // Act
  await press(buttonNamed('Manage cookies'))
  await press(buttonNamed('Reject all'))

  // Assert
  expect(firstLayerButtons).toEqual(['Accept all cookies', 'Manage cookies'])
  expect(answerLine()).toContain('necessary only')
})

test('the notice with one OK says only necessary cookies are stored, and OK ends it with nothing optional allowed', async () => {
  // Arrange
  await draw(OkOnlyNotice)
  const words = noticeRegion()?.textContent ?? ''

  // Act
  await press(buttonNamed('OK'))

  // Assert
  expect(words).toContain('only the cookies the shop needs')
  expect(noticeRegion()).toBeNull()
  expect(answerLine()).toContain('necessary only')
})

test('every notice puts its link to the policy on a row of its own, a link and not a part of a sentence', async () => {
  // Arrange
  await draw(CornerAcceptReject)

  // Act
  const link = noticeRegion()?.querySelector('a')
  const paragraphs = Array.from(noticeRegion()?.querySelectorAll('p') ?? [])

  // Assert
  expect(link?.getAttribute('href')).toBe('#cookie-policy')
  expect(paragraphs.some((paragraph) => paragraph.contains(link ?? null))).toBe(
    false,
  )
})
