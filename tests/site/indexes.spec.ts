import { expect, test } from '@playwright/test'

import { AREA_IDS, AREA_LABELS } from '../../lib/schemas.ts'

import { entryStates } from './content-state.ts'
import { pageHasAnswered } from './page-clock.ts'
import { swappedIn } from './page-swap.ts'

/** The entries as their files describe them, by area: the build shows every one. */
const ENTRIES_BY_AREA = Map.groupBy(entryStates(), ({ area }) => area)

/** The names of the areas that hold an entry, in the order of the areas: the home page lists each of them. */
const AREA_NAMES_WITH_ENTRIES = AREA_IDS.filter((area) =>
  ENTRIES_BY_AREA.has(area),
).map((area) => AREA_LABELS[area])

/**
 * Writes the number of an area's entries as the indexes do.
 *
 * @param area - The area's id.
 * @returns The number with its word.
 */
function entryCount(area: string): string {
  const count = ENTRIES_BY_AREA.get(area)?.length ?? 0
  return count === 1 ? '1 entry' : `${count} entries`
}

// Every area that holds an entry, whatever the content holds by now
for (const [area, entries] of ENTRIES_BY_AREA) {
  test(`the index of the area "${area}" lists its ${entries.length} entries by title, each with its definition`, async ({
    page,
  }) => {
    // Arrange
    const byTitle = entries.toSorted((first, second) =>
      first.title.localeCompare(second.title, 'en'),
    )

    // Act
    await page.goto(`/atlas/${area}`)
    const list = page.locator('#blume-content article').getByRole('list')

    // Assert
    await expect(list.getByRole('link')).toHaveText(
      byTitle.map(({ title }) => title),
    )
    // Each definition is looked for on its own, so that the one an index lacks is the one the failure names
    for (const { definition } of byTitle) {
      await expect(list.getByText(definition)).toBeVisible()
    }
  })
}

test('the Components index lists Drawer and Modal, with the definition of a modal', async ({
  page,
}) => {
  // Arrange
  const componentsPath = '/atlas/components'

  // Act
  await page.goto(componentsPath)
  const list = page.locator('#blume-content article').getByRole('list')

  // Assert
  await expect(list.getByRole('link', { name: 'Drawer' })).toBeVisible()
  await expect(list.getByRole('link', { name: 'Modal' })).toBeVisible()
  await expect(
    list.getByText(
      'A modal is a dialog that takes over the screen and blocks the page behind it until the reader answers or closes it.',
    ),
  ).toBeVisible()
})

test('a link on the Components index opens the entry', async ({ page }) => {
  // Arrange
  await page.goto('/atlas/components')

  // Act
  await page
    .locator('#blume-content article')
    .getByRole('link', { name: 'Drawer' })
    .click()

  // Assert
  // The router's swap of an index of many rows ends before the address is read: Astro changes it in the same step (#1101)
  await swappedIn(page, '/atlas/components/drawer')
  await expect(page).toHaveURL('/atlas/components/drawer')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Drawer' }),
  ).toBeVisible()
})

// protects=a reader of the Atlas index meets one tile for each live area with a picture, its name as the link, its number
// of entries and the area's own sentence, and after them one tile for Systems, which leads to the systems' index (#482);
// fails_when=an area is a name and a count alone, a tile has no picture or no link, or Systems has no tile or a tile that
// leads anywhere but /systems; no_claim=which still stands for an area is not judged
test('the Atlas index shows one tile for each live area and one for Systems: a still, its name as the link, its count and its sentence', async ({
  page,
}) => {
  // Arrange
  const atlasPath = '/atlas'

  // Act
  await page.goto(atlasPath)
  const tiles = page.locator('[data-atlas-page] .atlas-tile')
  const components = tiles.filter({
    has: page.getByRole('link', { name: 'Components' }),
  })

  const systems = tiles.filter({
    has: page.getByRole('link', { name: 'Systems' }),
  })

  // Assert
  // One tile for each area that holds an entry, and the Systems tile after them
  await expect(tiles).toHaveCount(ENTRIES_BY_AREA.size + 1)
  await expect(tiles.last()).toHaveAttribute('data-area-id', 'systems')
  await expect(systems.getByRole('link')).toHaveAttribute('href', '/systems')
  await expect(systems.getByText('8 systems', { exact: true })).toBeVisible()
  await expect(systems.locator('img')).toBeVisible()
  await expect(components.getByRole('link')).toHaveAttribute(
    'href',
    '/atlas/components',
  )
  await expect(
    components.getByText(entryCount('components'), { exact: true }),
  ).toBeVisible()
  await expect(
    components.getByText(
      'The parts an interface is built from, such as buttons, menus, dialogs and tables.',
      { exact: true },
    ),
  ).toBeVisible()
  await expect(components.locator('img')).toBeVisible()
})

// protects=a reader of the home page meets every live area as a row with the area's sentence and its number of entries;
// fails_when=a row is a name and a count alone, or says "Atlas ·" before the count; no_claim=the order of the areas is the
// Atlas's and is held by the unit tests
test('the home page lists what is live, each area with its sentence and its number of entries, with a link to the Components area', async ({
  page,
}) => {
  // Arrange
  const homePath = '/'

  // Act
  await page.goto(homePath)
  const rows = page.locator('[data-index-library] li')
  const components = rows.filter({
    has: page.getByRole('link', { name: 'Components' }),
  })

  // Assert
  await expect(rows).toHaveCount(ENTRIES_BY_AREA.size)
  await expect(components.getByRole('link')).toHaveAttribute(
    'href',
    '/atlas/components',
  )
  await expect(
    components.getByText(entryCount('components'), { exact: true }),
  ).toBeVisible()
  await expect(
    components.getByText(
      'The parts an interface is built from, such as buttons, menus, dialogs and tables.',
      { exact: true },
    ),
  ).toBeVisible()
  await expect(page.getByText(/Atlas · /u)).toHaveCount(0)
})

test('the "Page not found" page gives a way on that reaches an area in two steps: its pill for the Atlas opens the Atlas, whose list has the Components area, and the page itself lists no area', async ({
  page,
}) => {
  // Arrange
  const notFoundPath = '/404'
  await page.goto(notFoundPath)
  const pills = page
    .getByRole('list', { name: 'Start from a section.' })
    .getByRole('link')

  // Act
  const areaLinksOnThePage = await page
    .locator('#blume-content article')
    .getByRole('link', { name: 'Components' })
    .count()
  await pills.filter({ hasText: 'Atlas' }).click()

  // Assert
  expect(areaLinksOnThePage).toBe(0)
  await expect(page).toHaveURL(/\/atlas$/u)
  await expect(
    page
      .locator('#blume-content article')
      .getByRole('link', { name: 'Components' })
      .first(),
  ).toHaveAttribute('href', '/atlas/components')
})

test('the home page sends the reader to an area, the step its list leads to, in the first words of the paragraph right above that list', async ({
  page,
}) => {
  // Arrange
  const homePath = '/'

  // Act
  await page.goto(homePath)
  const article = page.locator('#blume-content article')
  const words = article.getByText('Choose an area to find a pattern.')

  // Assert
  await expect(words).toBeVisible()
  // Under the list's heading, and right above its rows, which open areas
  await expect(words.locator('xpath=preceding::h2[1]')).toHaveText('Atlas')
  await expect(
    words.locator('xpath=following-sibling::*[1]').getByRole('link'),
  ).toHaveText(AREA_NAMES_WITH_ENTRIES)
  await expect(article.getByText('Open a pattern below')).toHaveCount(0)
})

test('the home page gives directions about an entry page while its list links an area, beginning "On an entry page", in the one paragraph under the heading of that list, and its Markdown copy gives the same', async ({
  page,
  request,
}) => {
  // Arrange
  const directions =
    'On an entry page, read what the thing is used for and its checks.'
  const paragraph = `Choose an area to find a pattern. ${directions}`

  // Act
  await page.goto('/')
  const words = page
    .locator('#blume-content article')
    .getByText(paragraph, { exact: true })
  const markdown = await (await request.get('/index.md')).text()

  // Assert
  await expect(words).toBeVisible()
  // Under the heading of the list, whose rows open the areas that hold entry pages
  await expect(words.locator('xpath=preceding::h2[1]')).toHaveText('Atlas')
  expect(markdown).toContain(`## Atlas\n\n${paragraph}\n\n- [Components]`)
})

// Test coverage audit of the ship workflow, pass 1.
// Value: protects=no page offers Blume's "Open in chat", which hands the page's address to other products: the home
// page and the indexes (ai.openInChat: false) and an entry page (its own openInChat={[]}); fails_when=the setting is
// dropped or renamed in a Blume upgrade, or EntryPage.astro stops passing an empty list, and the chat links come back;
// why_new=no spec looks for "Open in chat"; seam=none; no_claim=it looks for Blume's chat links (data-open-in) and the
// words "Open in chat" in the page actions; a chat entry point under another name and markup would pass unseen
test('no page offers "Open in chat": the home page, the indexes and an entry page keep their address to themselves', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  const paths = ['/', '/atlas', '/atlas/components', '/atlas/components/drawer']
  // The home page and the Atlas index stand at the whole width and carry no page actions of their own
  const pathsWithPageActions = new Set([
    '/atlas/components',
    '/atlas/components/drawer',
  ])

  // Act
  const chatOffers: string[] = []
  // Open each page once, and read what its page actions offer
  for (const path of paths) {
    await page.goto(path)
    const pageActions = page.locator('[data-blume-page-actions]')
    // A page that has page actions has the copy action at least
    if (pathsWithPageActions.has(path)) {
      await expect(pageActions.locator('[data-blume-copy-page]')).toBeAttached()
    }
    const chatLinks = await page.locator('[data-open-in]').count()
    const chatMenus = await pageActions.getByText('Open in chat').count()
    chatOffers.push(`${path}: ${chatLinks} chat links, ${chatMenus} chat menus`)
  }

  // Assert
  expect(chatOffers).toEqual([
    '/: 0 chat links, 0 chat menus',
    '/atlas: 0 chat links, 0 chat menus',
    '/atlas/components: 0 chat links, 0 chat menus',
    '/atlas/components/drawer: 0 chat links, 0 chat menus',
  ])
})

test("a press on a row's definition opens the entry: the whole row is the link's target", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components')
  const definition = page.getByText(
    'A drawer is a panel anchored to an edge of the screen; it slides in over or beside the page while the page behind it stays in view.',
  )
  // The row may lie below the first screen: bring it to the middle, at once, before its place is read
  await definition.evaluate((element) => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' })
  })
  const box = await definition.boundingBox()

  // Act
  await page.mouse.click(
    (box?.x ?? 0) + (box?.width ?? 0) / 2,
    (box?.y ?? 0) + (box?.height ?? 0) / 2,
  )

  // Assert
  // The router's swap of an index of many rows ends before the address is read: Astro changes it in the same step (#1101)
  await swappedIn(page, '/atlas/components/drawer')
  await expect(page).toHaveURL('/atlas/components/drawer')
})

test("a press on the arrow a row shows under the pointer opens the row's page", async ({
  page,
}) => {
  // Arrange
  // Without motion the arrow stands in its place as soon as the pointer is on the row
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components')
  const row = page
    .getByRole('main')
    .getByRole('listitem')
    .filter({ hasText: 'A drawer is a panel anchored to an edge' })
  // The row may lie below the first screen: bring it to the middle, at once, before its place is read
  await row.evaluate((element) => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' })
  })
  const box = await row.boundingBox()
  // The arrow stands 16px from the row's right edge, on the line of the row's title
  const arrowX = (box?.x ?? 0) + (box?.width ?? 0) - 22
  const arrowY = (box?.y ?? 0) + 30
  await page.mouse.move(arrowX, arrowY)

  // Act
  await page.mouse.click(arrowX, arrowY)

  // Assert
  // The router's swap of an index of many rows ends before the address is read: Astro changes it in the same step (#1101)
  await swappedIn(page, '/atlas/components/drawer')
  await expect(page).toHaveURL('/atlas/components/drawer')
})

test('a row that rises under the pointer stays under it: a press on its lower edge opens its page', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components')
  // The page has arrived: its rows rise in over their first second
  await page.evaluate(async () => {
    await Promise.allSettled(
      document
        .getAnimations()
        // Only what is drawn is waited for: on an iPhone, WebKit never settles `finished` of a
        // transition on an element that is not shown, and the test ran out of time
        .filter(
          (animation) =>
            animation.effect instanceof KeyframeEffect &&
            animation.effect.target?.checkVisibility() === true &&
            // An animation that a scroll drives (a row of the page tree under its names) never ends on a clock
            !(animation.timeline && 'source' in animation.timeline),
        )
        .map(async (animation) => animation.finished),
    )
  })
  const row = page
    .getByRole('main')
    .getByRole('listitem')
    .filter({ hasText: 'A drawer is a panel anchored to an edge' })
  // The row may lie below the first screen: bring it to the middle, at once, before its place is read
  await row.evaluate((element) => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' })
  })
  const box = await row.boundingBox()
  const { x = 0, y = 0, width = 0, height = 0 } = box ?? {}

  // Act
  await page.mouse.move(x + width / 2, y + height - 1)
  // The film starts once the page has answered the move: the row under the pointer as it rises (#1081)
  await pageHasAnswered(page)
  const rowsUnderPointer: (string | undefined)[] = []
  // While the row rises, and after it has
  for (let look = 0; look < 12; look += 1) {
    await page.waitForTimeout(40)
    rowsUnderPointer.push(
      await page.evaluate(
        ([left = 0, top = 0]) =>
          document
            .elementFromPoint(left, top)
            ?.closest('li')
            ?.querySelector('a')
            ?.textContent.trim(),
        [x + width / 2, y + height - 1],
      ),
    )
  }
  await page.mouse.down()
  await page.waitForTimeout(80)
  await page.mouse.up()

  // Assert
  // The router's swap of an index of many rows ends before the address is read: Astro changes it in the same step (#1101)
  await swappedIn(page, '/atlas/components/drawer')
  await expect(page).toHaveURL('/atlas/components/drawer')
  expect([...new Set(rowsUnderPointer)]).toEqual(['Drawer'])
})
