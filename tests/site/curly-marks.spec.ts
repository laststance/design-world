import { expect, test } from '@playwright/test'

import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'
import { curlyMarksOn, curlyMarksOutsideCode } from './curly-marks.ts'

/**
 * The straight marks of quotation, `'` and `"`, on the pages a reader opens (`DESIGN.md`, "The site's words"). The
 * catalog holds every source to them (`DW3102`); these tests hold the build to them, since a Markdown renderer that
 * curls what its author wrote (smart punctuation) leaves every source straight and the page curly. Each test of the
 * rule takes its pages and copies from the review build's own files, so a page is under it from the build that first
 * writes it.
 */
test.use({ viewport: { width: 1280, height: 720 } })

/** The time a test that opens a part of the build's pages allows for each page: its load, its islands and its read. */
const MS_PER_PAGE = 5_000

/** The time a test that asks for every file of a kind allows for each file: the request and the read of its text. */
const MS_PER_FILE = 1_000

/** Every page of the build, the specimens' pages too (their titles and descriptions are the site's words). */
const PAGES = withOpenStates(builtAddresses('.html'))

// One test for each part of the build's pages, so that the parts run side by side
for (const part of pagesInParts(PAGES)) {
  test(`no page of the build shows a curly mark of quotation outside code and specimens (${part.name})`, async ({
    page,
  }) => {
    // Arrange
    // The test opens each page of its part once, so the time it has grows with the part
    test.setTimeout(MS_PER_PAGE * part.addresses.length)
    const found: string[] = []

    // Act
    // Each page, once its islands have hydrated: the text that an island writes is part of what a reader sees
    for (const address of part.addresses) {
      await page.goto(address)
      await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
      // An exhibition's pieces load once their islands have hydrated
      await expect(
        page.locator('[data-exhibition-piece]:not(:has([data-piece]))'),
      ).toHaveCount(0)
      const marks = await curlyMarksOn(page)
      found.push(...marks.map((mark) => `${address} ${mark}`))
    }

    // Assert
    expect(PAGES).toEqual(
      expect.arrayContaining([
        '/',
        '/about',
        '/atlas/components/drawer',
        '/specimens/drawer--overlay',
      ]),
    )
    expect(found).toEqual([])
  })
}

test('no Markdown copy of a page holds a curly mark of quotation outside its code', async ({
  request,
}) => {
  // Arrange
  const copies = builtAddresses('.md')
  // The test asks for every copy, so the time it has grows with the build
  test.setTimeout(MS_PER_FILE * copies.length)
  const found: string[] = []

  // Act
  // Each Markdown copy: a line outside a fence and a code span
  for (const address of copies) {
    const copy = await request.get(address)
    const marks = curlyMarksOutsideCode(await copy.text())
    found.push(...marks.map((mark) => `${address} line ${mark}`))
  }

  // Assert
  expect(copies).toEqual(
    expect.arrayContaining([
      '/index.md',
      '/about.md',
      '/atlas/components/drawer.md',
    ]),
  )
  expect(found).toEqual([])
})

// The scan that the tests above run on the build must itself report a page that holds a curly mark, and must not report
// one that is left to hold it: each page below is built to be wrong, or right, in one way. A finding quotes the words
// around the mark, twelve characters to each side.

test('the scan reports a curly apostrophe in a sentence, with the words around it', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <title>Rules</title>
    <p>The reader’s page</p>`)

  // Act
  const marks = await curlyMarksOn(page)

  // Assert
  expect(marks).toEqual(['text: "The reader’s page"'])
})

test('the scan reports each curly double quote of a heading, the opening and the closing one', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <title>Rules</title>
    <h2>Report “a problem”</h2>`)

  // Act
  const marks = await curlyMarksOn(page)

  // Assert
  expect(marks).toEqual(['text: "Report “a problem”"', 'text: "t “a problem”"'])
})

test('the scan reports each curly single quote of a phrase, the opening and the closing one', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <title>Rules</title>
    <p>Says ‘not run’</p>`)

  // Act
  const marks = await curlyMarksOn(page)

  // Assert
  expect(marks).toEqual(['text: "Says ‘not run’"', 'text: "ays ‘not run’"'])
})

test('the scan reports a curly mark in each place that carries words beside the text: the title, a description, a tooltip, a name for assistive technology, a picture’s text and a field’s hint', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <title>The reader’s page</title>
    <meta name="description" content="The site’s words">
    <button title="Copy reader’s page" aria-label="Copy reader’s page">Copy</button>
    <img alt="The reader’s still" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">
    <input placeholder="Find reader’s notes" aria-label="Search">`)

  // Act
  const marks = await curlyMarksOn(page)

  // Assert
  expect(marks).toEqual([
    'text: "The reader’s page"',
    'attribute title: "Copy reader’s page"',
    'attribute aria-label: "Copy reader’s page"',
    'attribute alt: "The reader’s still"',
    'attribute placeholder: "Find reader’s notes"',
    'meta: "The site’s words"',
  ])
})

test('the scan reports nothing on a page that holds the straight marks only', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <title>The reader's page</title>
    <h2>Report "a problem"</h2>
    <p>Every entry's name is a word that a source holds.</p>`)

  // Act
  const marks = await curlyMarksOn(page)

  // Assert
  expect(marks).toEqual([])
})

test('the scan does not report a curly mark inside code, a preformatted block, a key or a sample of output: code is shown as written', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <title>Code</title>
    <p>Write <code>say(“hello”)</code> in a file.</p>
    <pre>const word = ‘it’</pre>
    <p>Press <kbd>’</kbd> and read <samp>“done”</samp>.</p>`)

  // Act
  const marks = await curlyMarksOn(page)

  // Assert
  expect(marks).toEqual([])
})

test('the scan does not report a curly mark in the body of a specimen’s page, and reports one in its title', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <title>The reader’s variant</title>
    <body class="specimen-body">
      <blockquote>“A good chair does not announce itself.”</blockquote>
      <button aria-label="Close “quote”">Close</button>
    </body>`)

  // Act
  const marks = await curlyMarksOn(page)

  // Assert
  expect(marks).toEqual(['text: "The reader’s variant"'])
})

test('the scan does not report a curly mark inside the running piece of an exhibition, and reports one in the caption beside it', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <title>Exhibition</title>
    <figure data-exhibition-piece="quotes--one">
      <div data-piece><p>“A piece about quotation marks”</p></div>
      <figcaption>The piece’s quote</figcaption>
    </figure>`)

  // Act
  const marks = await curlyMarksOn(page)

  // Assert
  expect(marks).toEqual(['text: "The piece’s quote"'])
})

test('the scan does not report a curly mark in a script, a style or a template: they are no text of the page', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <title>Parts</title>
    <script>const word = '’'</script>
    <style>q::before { content: '“' }</style>
    <template><p>The reader’s part</p></template>`)

  // Act
  const marks = await curlyMarksOn(page)

  // Assert
  expect(marks).toEqual([])
})

// The scan of the Markdown copies is tried the same way, on a text built wrong in one way each

test('the copy scan reports a curly mark in a heading and in a sentence, each with its line number', () => {
  // Arrange
  const markdown = '# The reader’s page\n\nPress “Copy page”.'

  // Act
  const marks = curlyMarksOutsideCode(markdown)

  // Assert
  expect(marks).toEqual([
    '1: "# The reader’s page"',
    '3: "Press “Copy page”."',
    '3: "s “Copy page”."',
  ])
})

test('the copy scan does not report a curly mark inside a code fence or a code span, and reports the one after the fences close', () => {
  // Arrange
  const markdown = [
    'Write `say(“hello”)` here.',
    '',
    '```ts',
    "const word = '’'",
    '```',
    '',
    '~~~~',
    '“inside a tilde fence”',
    '```',
    '“still inside: a backtick fence does not close a tilde one”',
    '~~~~',
    '',
    'The reader’s page.',
  ].join('\n')

  // Act
  const marks = curlyMarksOutsideCode(markdown)

  // Assert
  expect(marks).toEqual(['13: "The reader’s page."'])
})
