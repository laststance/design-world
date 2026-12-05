import { renderToString } from 'react-dom/server'
import { expect, test } from 'vitest'

import type { FirstScreenView } from './first-screen-view.ts'
import { SidePanel } from './SidePanel.tsx'

/** Drawer's first screen with six checks, of which five show. */
const VIEW: FirstScreenView = {
  subjectId: 'drawer',
  subjectTitle: 'Drawer',
  variants: [],
  usedFor:
    'Drawers hold the details of one item while the list stays in reach. The reader opens one, reads or edits, and closes it to go on.',
  checks: ['One.', 'Two.', 'Three.', 'Four.', 'Five.'],
  checkCount: '6 checks',
  moreChecks: '1 more',
  checksAddress: '#check',
}

test('lists the first five checks and links the rest in the Check section', () => {
  // Arrange
  const view = VIEW

  // Act
  const html = renderToString(<SidePanel view={view} />)

  // Assert
  expect([
    (html.match(/<li>/gu) ?? []).length,
    html.includes('<a class="first-screen-more" href="#check">1 more</a>'),
  ]).toEqual([5, true])
})

test('shows no link to more checks when every check is listed', () => {
  // Arrange
  const view = { ...VIEW, moreChecks: null }

  // Act
  const html = renderToString(<SidePanel view={view} />)

  // Assert
  expect(html.includes('first-screen-more')).toBe(false)
})

test('shows what the entry is used for under its own label, before the checks', () => {
  // Arrange
  const view = VIEW

  // Act
  const html = renderToString(<SidePanel view={view} />)

  // Assert
  expect(html).toContain(
    '<p class="first-screen-label">Used for</p><p class="entry-used-for">Drawers hold the details of one item while the list stays in reach. The reader opens one, reads or edits, and closes it to go on.</p>',
  )
})

test('shows no Used for for a decision, which has none of its own, and still lists its checks', () => {
  // Arrange
  const view = { ...VIEW, usedFor: null }

  // Act
  const html = renderToString(<SidePanel view={view} />)

  // Assert
  expect([
    html.includes('Used for'),
    (html.match(/<li>/gu) ?? []).length,
  ]).toEqual([false, 5])
})

test("is the stage skip link's target: it takes focus by id", () => {
  // Arrange
  const view = VIEW

  // Act
  const html = renderToString(<SidePanel view={view} />)

  // Assert
  expect(html).toContain('id="drawer-first-screen-side" tabindex="-1"')
})
