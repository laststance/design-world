import { renderToString } from 'react-dom/server'
import { expect, test } from 'vitest'

import type { FirstScreenView } from './first-screen-view.ts'
import { SidePanel } from './SidePanel.tsx'

/** Drawer's first screen with six checks. */
const VIEW: FirstScreenView = {
  subjectId: 'drawer',
  subjectTitle: 'Drawer',
  variants: [],
  usedFor:
    'Drawers hold the details of one item while the list stays in reach. The reader opens one, reads or edits, and closes it to go on.',
  checks: ['One.', 'Two.', 'Three.', 'Four.', 'Five.', 'Six.'],
  checkCount: '6 checks',
  allVariantsAddress: '/variants',
}

test('lists every check, six of six, as a numbered list with no link to more', () => {
  // Arrange
  const view = VIEW

  // Act
  const html = renderToString(<SidePanel view={view} />)

  // Assert
  expect([
    (html.match(/<li>/gu) ?? []).length,
    html.includes('<ol class="first-screen-checks">'),
    html.includes('first-screen-more'),
  ]).toEqual([6, true, false])
})

test('shows what the entry is used for under its own label, before the checks', () => {
  // Arrange
  const view = VIEW

  // Act
  const html = renderToString(<SidePanel view={view} />)

  // Assert
  expect(html).toContain(
    '<div class="first-screen-part"><p class="first-screen-label">Used for</p><p class="entry-used-for">Drawers hold the details of one item while the list stays in reach. The reader opens one, reads or edits, and closes it to go on.</p></div>',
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
  ]).toEqual([false, 6])
})

test("is the stage skip link's target: it takes focus by id", () => {
  // Arrange
  const view = VIEW

  // Act
  const html = renderToString(<SidePanel view={view} />)

  // Assert
  expect(html).toContain('id="drawer-first-screen-side" tabindex="-1"')
})

test('wraps each check sentence and its inline code spans in one grid-item element so inline code never drops into the numeral column', () => {
  // Arrange
  const view: FirstScreenView = {
    ...VIEW,
    checks: [
      'Sortable headers carry `aria-sort`, and `aria-expanded` toggles.',
    ],
    checkCount: '1 check',
    allVariantsAddress: '/variants',
  }

  // Act
  const html = renderToString(<SidePanel view={view} />)

  // Assert
  expect(html).toContain(
    '<li><span class="first-screen-check-text">Sortable headers carry <span class="code-punct"><code>aria-sort</code>,</span> and <code>aria-expanded</code> toggles.</span></li>',
  )
})
