import { readdirSync } from 'node:fs'

import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { decisionStates, entryStates } from './content-state.ts'
import { hitAreaOf } from './hit-area.ts'
import { pressTab } from './tab-key.ts'
import { filmOfTransitionsWhile } from './transition-film.ts'

// The Decisions section of an entry page: a reader of an entry finds the decision that compares its variants (review
// round 1, finding C4). Each test says what it protects (what the reader sees) and what it rejects (the wrong result).

/** The three widths of the site's reading: a phone, a tablet and a laptop. */
const WIDTHS = [
  { name: 'a phone', width: 390, height: 844 },
  { name: 'a tablet', width: 768, height: 1024 },
  { name: 'a laptop', width: 1280, height: 800 },
]

/** The window of a phone with a touch screen. */
const PHONE = { width: 390, height: 844 }

/** The one decision of the build, as the Drawer page names it: its title. */
const DECISION_TITLE = 'A drawer over the page or beside it?'

/** The decision's one sentence, as its file writes it. */
const DECISION_SENTENCE =
  'An overlay drawer takes the page away while it is open and a push drawer leaves it in use, so the choice follows what the reader does with the list meanwhile.'

/** The folder of the variants, one folder for each entry, named by the entry's id. */
const VARIANTS_ROOT = new URL('../../variants/', import.meta.url)

/** What a page says of the entries and the decisions that compare their variants, read from the files of the build. */
interface EntryWithDecisions {
  /** The address of the entry's page. */
  readonly address: string
  /** The addresses of the decisions that compare a variant of the entry. */
  readonly decisionAddresses: readonly string[]
}

/**
 * Reads each entry that has variants, with the decisions that compare them, from the files of the build: the variants
 * folder, the entries and the decisions. A spec asks it, so that its sweep stays right when an entry or a decision is
 * added.
 *
 * @returns The entries that have at least one variant, by address.
 */
function entriesWithVariants(): EntryWithDecisions[] {
  const decisions = decisionStates()
  const variantIdsByEntryId = new Map(
    readdirSync(VARIANTS_ROOT, { withFileTypes: true })
      .filter((folder) => folder.isDirectory())
      .map((folder) => [
        folder.name,
        readdirSync(new URL(`${folder.name}/`, VARIANTS_ROOT))
          .filter((file) => file.endsWith('.json'))
          .map((file) => file.replace(/\.json$/u, '')),
      ]),
  )
  return entryStates().flatMap(({ address }) => {
    const variantIds = variantIdsByEntryId.get(address.split('/').at(-1) ?? '')
    // An entry without a variant is compared by no decision
    if (variantIds === undefined) {
      return []
    }
    return [
      {
        address,
        decisionAddresses: decisions
          .filter((decision) =>
            decision.variantIds.some((id) => variantIds.includes(id)),
          )
          .map((decision) => decision.address),
      },
    ]
  })
}

/** The first entry with variants that no decision compares, as the files of the build say. */
const [ENTRY_NO_DECISION_COMPARES] = entriesWithVariants().filter(
  ({ decisionAddresses }) => decisionAddresses.length === 0,
)

// The same reading at each of the three widths, a group of tests for each
for (const screen of WIDTHS) {
  test.describe(`on ${screen.name} ${String(screen.width)} px wide`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({
        width: screen.width,
        height: screen.height,
      })
    })

    // protects=the Drawer page lists, under its Variants and above Read, the decision that compares its variants, with its count, its title as a link and its sentence; fails_when=the section is missing, stands elsewhere, shows another count or has no sentence; no_claim=other entries and the look of the rows
    test('the Drawer page lists the decision that compares its variants, under its Variants and above Read, with its title as a link and its sentence', async ({
      page,
    }) => {
      // Arrange
      await page.goto('/atlas/components/drawer')
      const section = page.getByRole('region', {
        name: 'Decisions',
        exact: true,
      })

      // Act
      const headings = await page
        .locator('[data-entry-page] .entry-section-head h2')
        .allTextContents()

      // Assert
      expect(headings).toEqual(['Variants', 'Decisions', 'Read'])
      await expect(
        section.getByRole('heading', { level: 2, name: 'Decisions' }),
      ).toBeVisible()
      await expect(section.locator('.entry-count')).toHaveText('1 decision')
      const link = section.getByRole('link', {
        name: DECISION_TITLE,
        exact: true,
      })
      await expect(link).toBeVisible()
      await expect(link).toHaveAttribute(
        'href',
        '/decisions/drawer-over-or-beside',
      )
      await expect(section.getByText(DECISION_SENTENCE)).toBeVisible()
    })

    // protects=the link to the decision stands in the page's own text, which a reader and a crawler read, and not only in the sidebar's or the menu's copy; fails_when=the link is only in the page tree or the menu; no_claim=where the link is drawn
    test('the link to the decision stands in the main content of the Drawer page, not only in the page tree or the menu', async ({
      page,
    }) => {
      // Arrange
      await page.goto('/atlas/components/drawer')

      // Act
      const links = page
        .locator('main')
        .getByRole('link', { name: DECISION_TITLE, exact: true })

      // Assert
      await expect(links).toHaveCount(1)
      await expect(links).toBeVisible()
    })

    // protects=a click on the decision's title opens the decision page; fails_when=the link leads elsewhere or nowhere; no_claim=the decision page's own content
    test('a click on the decision in the Drawer page opens the decision page', async ({
      page,
    }) => {
      // Arrange
      await page.goto('/atlas/components/drawer')

      // Act
      await page
        .getByRole('region', { name: 'Decisions', exact: true })
        .getByRole('link', { name: DECISION_TITLE, exact: true })
        .click()

      // Assert
      await expect(page).toHaveURL('/decisions/drawer-over-or-beside')
      await expect(
        page.getByRole('heading', { level: 1, name: DECISION_TITLE }),
      ).toBeVisible()
    })

    // protects=the whole row is the target, so a press on the sentence under the title opens the decision too; fails_when=only the words of the title take the press; no_claim=a touch screen's fingers
    test('a click on the sentence under the title opens the decision page: the whole row is the link', async ({
      page,
    }) => {
      // Arrange
      await page.goto('/atlas/components/drawer')
      const sentence = page
        .getByRole('region', { name: 'Decisions', exact: true })
        .getByText(DECISION_SENTENCE)
      await sentence.scrollIntoViewIfNeeded()
      const box = await sentence.boundingBox()
      // The sentence is drawn
      if (box === null) {
        throw new Error('The decision row has no sentence on the page.')
      }

      // Act
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)

      // Assert
      await expect(page).toHaveURL('/decisions/drawer-over-or-beside')
    })

    // protects=the Drawer page with its Decisions section has no accessibility violation that axe finds; fails_when=the section's heading, region or link breaks a rule axe holds; no_claim=what axe cannot see: the order a screen reader reads, the words' meaning
    test('the Drawer page with its Decisions section has no accessibility violations that axe finds', async ({
      page,
    }) => {
      // Arrange
      await page.goto('/atlas/components/drawer')
      await expect(page.locator('.stage-view')).toHaveAttribute(
        'data-phase',
        'ready',
      )
      // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
      await page.evaluate(async () => {
        await Promise.allSettled(
          document
            .getAnimations()
            // Only what is drawn is waited for: on an iPhone, WebKit never settles `finished` of a transition on an
            // element that is not shown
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

      // Act
      const results = await axeResultsOf(page)

      // Assert
      expect(results.violations).toEqual([])
    })
  })
}

// protects=a finger that lands anywhere on the row opens the decision, and the row is 44 by 44 px or more; fails_when=the stretched link is lost and only the words of the title take the finger; no_claim=a laptop's pointer
test('on a phone with a touch screen the decision row of the Drawer page is a 44 by 44 px target, and a tap on its sentence opens the decision', async ({
  browser,
}) => {
  // Arrange
  const context = await browser.newContext({ viewport: PHONE, hasTouch: true })
  const page = await context.newPage()
  await page.goto('/atlas/components/drawer')
  const section = page.getByRole('region', { name: 'Decisions', exact: true })
  const link = section.getByRole('link', { name: DECISION_TITLE, exact: true })
  const sentence = section.getByText(DECISION_SENTENCE)
  await sentence.scrollIntoViewIfNeeded()
  const area = await hitAreaOf(link)
  const box = await sentence.boundingBox()
  // The sentence is drawn
  if (box === null) {
    throw new Error('The decision row has no sentence on the page.')
  }

  // Act
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)

  // Assert
  expect(area?.isEnough).toBe(true)
  await expect(page).toHaveURL('/decisions/drawer-over-or-beside')
  await context.close()
})

// protects=an entry whose variants no decision compares shows no Decisions heading, no empty list and no count of zero; fails_when=the section is drawn with nothing in it; no_claim=entries that have no variant at all
test('an entry whose variants no decision compares has no Decisions section', async ({
  page,
}) => {
  // Arrange
  // The files of the build hold at least one such entry
  expect(ENTRY_NO_DECISION_COMPARES).toBeDefined()
  await page.goto(ENTRY_NO_DECISION_COMPARES?.address ?? '/')

  // Act
  const headings = await page
    .locator('[data-entry-page] .entry-section-head h2')
    .allTextContents()

  // Assert
  expect(headings).not.toContain('Decisions')
  await expect(page.locator('#decisions')).toHaveCount(0)
  await expect(page.getByText('0 decisions')).toHaveCount(0)
})

// protects=the Markdown copy of an entry page lists the same decision under Decisions, between Variants and Read, as the page does; fails_when=the copy lacks the block, puts it elsewhere or drops the link or the sentence; no_claim=the addresses' host, which the build without a domain leaves out
test('the Markdown copy of the Drawer page lists the decision between its Variants and its Read', async ({
  request,
}) => {
  // Arrange
  const response = await request.get('/atlas/components/drawer.md')

  // Act
  const markdown = await response.text()
  const lines = markdown
    .split('\n')
    .filter((line) => /^## |^- \[A drawer over the page/u.test(line))

  // Assert
  expect(lines).toEqual([
    '## Used for',
    '## Variants',
    '## Decisions',
    `- [${DECISION_TITLE}](/decisions/drawer-over-or-beside): ${DECISION_SENTENCE}`,
    '## Read',
    '## Check',
  ])
})

// protects=every entry that has a variant a decision compares has the section, in its page and in its copy, and no other entry has it; fails_when=a decision is not found from one of its entries, or an entry shows a section for a decision that does not compare it; no_claim=the rows' look, which the Drawer tests judge
test('every entry whose variants a decision compares has the Decisions section in its page and its Markdown copy, and no other entry has one', async ({
  request,
}) => {
  // Arrange
  test.setTimeout(120_000)
  const entries = entriesWithVariants()
  const wrong: string[] = []

  // Act
  // Each entry's page and copy, in turn
  for (const entry of entries) {
    const html = await (await request.get(entry.address)).text()
    const markdown = await (await request.get(`${entry.address}.md`)).text()
    // The page tree and the menu link every decision on every page, so the row's own markup is what is asked
    const linkedDecisions = entry.decisionAddresses.filter((address) =>
      html.includes(`<li class="entry-decision"><h3><a href="${address}">`),
    )
    const copiedDecisions = entry.decisionAddresses.filter((address) =>
      markdown.includes(`](${address})`),
    )
    // A page lists each decision that compares it and has the heading only then
    if (
      linkedDecisions.length !== entry.decisionAddresses.length ||
      copiedDecisions.length !== entry.decisionAddresses.length ||
      html.includes('<h2 id="decisions">') !==
        entry.decisionAddresses.length > 0 ||
      markdown.includes('## Decisions') !== entry.decisionAddresses.length > 0
    ) {
      wrong.push(entry.address)
    }
  }

  // Assert
  // A sweep over no entry would pass on nothing
  expect(entries.length).toBeGreaterThan(50)
  expect(wrong).toEqual([])
})

test.describe(
  'the Decisions row answers the reader as every row of links does',
  { tag: '@desktop' },
  () => {
    test.use({
      viewport: { width: 1280, height: 800 },
      hasTouch: false,
      isMobile: false,
    })

    /**
     * Reads what a Decisions row of the Drawer page looks like right now: its ground, its ring, the colour of its
     * sentence, the arrow's opacity and its press shade.
     *
     * @param page - The Drawer page.
     * @returns The row's computed look.
     */
    async function rowLookOf(page: Page): Promise<{
      ground: string
      ring: string
      sentence: string
      arrow: string
      shade: string
    }> {
      return page.locator('.entry-decision').evaluate((row) => {
        const style = getComputedStyle(row)
        const arrow = getComputedStyle(row, '::after')
        const sentence = row.querySelector('.entry-decision-summary')
        return {
          ground: style.backgroundColor,
          ring: style.boxShadow,
          sentence: sentence === null ? '' : getComputedStyle(sentence).color,
          arrow: arrow.opacity,
          shade: style.filter,
        }
      })
    }

    // protects=a hovering pointer lifts the Decisions row (the second surface, a 1px ring, a lit sentence and an arrow), as a row of the Atlas's list does; fails_when=only the sentence turns white and the row stays flat, as it did; no_claim=the length of the fade
    test('under a hovering pointer the row takes the second surface and a ring, its sentence turns white and an arrow shows', async ({
      page,
    }) => {
      // Arrange
      await page.goto('/atlas/components/drawer')
      const before = await rowLookOf(page)

      // Act
      await page.locator('.entry-decision').hover()

      // Assert
      expect(before.ground).toBe('rgba(0, 0, 0, 0)')
      expect(before.arrow).toBe('0')
      await expect
        .poll(async () => {
          const { ground, ring, sentence, arrow } = await rowLookOf(page)
          return { ground, ring, sentence, arrow }
        })
        .toEqual({
          ground: 'rgb(24, 24, 24)',
          ring: expect.stringContaining('rgb(58, 58, 58)'),
          sentence: 'rgb(255, 255, 255)',
          arrow: '1',
        })
    })

    // protects=the keyboard lifts the row the same way the pointer does, so that the two answers match; fails_when=Tab rings the title's words and leaves the row and its sentence as they were; no_claim=the focus mark of the link itself, which the page draws
    test('under the keyboard the row takes the same lift as under the pointer', async ({
      page,
    }) => {
      // Arrange
      await page.goto('/atlas/components/drawer')
      const link = page
        .getByRole('region', { name: 'Decisions', exact: true })
        .getByRole('link', { name: DECISION_TITLE, exact: true })

      // Act
      // The keyboard goes to the control before it and back, as the browser's own Tab does in every engine
      await link.focus()
      await pressTab(page, 'back')
      await pressTab(page)

      // Assert
      await expect(link).toBeFocused()
      await expect
        .poll(async () => {
          const { ground, sentence, arrow } = await rowLookOf(page)
          return { ground, sentence, arrow }
        })
        .toEqual({
          ground: 'rgb(24, 24, 24)',
          sentence: 'rgb(255, 255, 255)',
          arrow: '1',
        })
    })

    // protects=a press on the row darkens it as every control's press does, with and without a preference for reduced motion; fails_when=the row keeps `filter: none` under the mouse button; no_claim=the give of what is on a control, which a row does not have
    for (const reducedMotion of ['no-preference', 'reduce'] as const) {
      test(`a press on the row darkens it to a brightness of 0.82 (${reducedMotion})`, async ({
        page,
      }) => {
        // Arrange
        await page.emulateMedia({ reducedMotion })
        await page.goto('/atlas/components/drawer')
        const row = page.locator('.entry-decision')
        await row.scrollIntoViewIfNeeded()
        const box = await row.boundingBox()
        // The row is drawn
        if (box === null) {
          throw new Error('The Decisions row is not on the page.')
        }

        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)

        // Act
        // The press's own transition is held and read to its end: a wait on the wall's clock reads it part way on a slow machine
        const pictures = await filmOfTransitionsWhile(
          page,
          '.entry-decision',
          async () => {
            await page.mouse.down()
          },
        )
        await page.mouse.move(2, 2)
        await page.mouse.up()

        // Assert
        expect(pictures.at(-1)?.[0]?.filter).toBe('brightness(0.82)')
      })
    }
  },
)
