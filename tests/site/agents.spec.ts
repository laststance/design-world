import { expect, test } from '@playwright/test'

import { mediaTypeOf } from './built-files.ts'

test('the page For agents lists each address an agent can read, every one of them answers with the kind of file it names, and a request needs no key', async ({
  page,
  request,
}) => {
  // Arrange
  await page.goto('/agents')
  const addresses = await page
    .locator('#blume-content a[data-astro-reload]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')))
  const answers: string[] = []

  // Act
  // Each row's address is asked for with no cookie and no key
  for (const address of addresses) {
    const answer = await request.get(address ?? '', { maxRedirects: 0 })
    answers.push(
      `${address} ${answer.status()} ${mediaTypeOf(answer.headers()['content-type'])}`,
    )
  }

  // Assert
  // Each section that has pages adds its own file to the list, so the examples are looked for and every row must answer
  expect(answers.filter((answer) => !answer.includes(' 200 '))).toEqual([])
  expect(answers).toEqual(
    expect.arrayContaining([
      '/llms.txt 200 text/plain',
      '/llms-full.txt 200 text/plain',
      '/atlas/llms-full.txt 200 text/plain',
      '/atlas/components/drawer.md 200 text/markdown',
      '/api/docs/pages.json 200 application/json',
      '/api/docs/pages/atlas/components/drawer.json 200 application/json',
      '/api/docs/navigation.json 200 application/json',
      '/openapi.json 200 application/json',
      '/agent-readability.json 200 application/json',
      '/variants.json 200 application/json',
      '/variants/drawer--overlay.json 200 application/json',
      '/specimens/drawer--overlay 200 text/html',
      '/stills/drawer--overlay.png 200 image/png',
      '/r/drawer--overlay.json 200 application/json',
      '/r/registry.json 200 application/json',
    ]),
  )
})

test('the files the quickstart names answer: the index, the file of the Atlas and the file of the whole site', async ({
  page,
  request,
}) => {
  // Arrange
  await page.goto('/agents')
  const named = (await page.locator('#blume-content ol code').allInnerTexts())
    .map((text) => text.trim())
    .filter((text) => /^\/[\w./-]+\.txt$/u.test(text))
  const statuses: string[] = []

  // Act
  // Each file the steps name is asked for
  for (const address of named) {
    statuses.push(`${address} ${(await request.get(address)).status()}`)
  }

  // Assert
  expect(statuses).toEqual([
    '/llms.txt 200',
    '/atlas/llms-full.txt 200',
    '/llms-full.txt 200',
  ])
})

test('the page For agents gives agents its Markdown copy with the list of addresses as links and no component tag', async ({
  request,
}) => {
  // Arrange
  const markdownPath = '/agents.md'

  // Act
  const markdown = await (await request.get(markdownPath)).text()

  // Assert
  expect(markdown).toContain(
    '- [/llms.txt](/llms.txt): Every page of the site with its one-line definition, section by section\n',
  )
  expect(markdown).toContain(
    '- [/variants/drawer--overlay.json](/variants/drawer--overlay.json): One variant as JSON',
  )
  expect(markdown).not.toContain('<AgentAddresses')
})

test('a row of the list leads to its file with the browser’s own navigation: the client router is told to leave it alone', async ({
  page,
}) => {
  // Arrange
  await page.goto('/agents')
  const row = page.getByRole('link', { name: '/llms.txt', exact: true })

  // Act
  await row.click()

  // Assert
  await expect(page).toHaveURL(/\/llms\.txt$/u)
  await expect(page.locator('body')).toContainText('# Design World')
})

test('the page says where the MCP server stands, how to add it and what each of its four tools does', async ({
  page,
}) => {
  // Arrange
  await page.goto('/agents')
  const content = page.locator('#blume-content')

  // Act
  const toolNames = await content
    .locator('h2:has-text("Connect your agent") ~ ul')
    .first()
    .locator('li > code:first-child')
    .allInnerTexts()

  // Assert
  await expect(
    content.getByRole('heading', { name: 'Connect your agent' }),
  ).toBeVisible()
  await expect(
    content.getByText(
      'claude mcp add --transport http design-world https://design-world-two.vercel.app/api/mcp',
    ),
  ).toBeVisible()
  expect(toolNames).toEqual(['search', 'list_pages', 'get_page', 'get_variant'])
})

test('the page gives the one line that installs a variant, and the registry item it names answers with the variant’s code', async ({
  page,
  request,
}) => {
  // Arrange
  await page.goto('/agents')

  // Act
  const item = await (await request.get('/r/drawer--overlay.json')).json()

  // Assert
  await expect(
    page
      .locator('#blume-content')
      .getByText(
        'npx shadcn@latest add https://design-world-two.vercel.app/r/drawer--overlay.json',
      ),
  ).toBeVisible()
  expect(item).toMatchObject({
    name: 'drawer--overlay',
    type: 'registry:item',
    title: 'Drawer: Overlay',
  })
  expect(item.files[0]).toMatchObject({
    path: 'specimens/drawer/Overlay.tsx',
    type: 'registry:file',
    target: '~/components/design-world/specimens/drawer/Overlay.tsx',
  })
})

test('an entry’s copy for an agent leaves out the search keywords and the lists of phrases, and keeps its name, its definition, what it is used for and its checks', async ({
  request,
}) => {
  // Arrange
  const markdownPath = '/atlas/components/drawer.md'

  // Act
  const markdown = await (await request.get(markdownPath)).text()
  const frontmatter = markdown.split('\n---\n')[0] ?? ''

  // Assert
  expect(frontmatter).not.toMatch(/^(?:search|describedAs|describedAsJa):/mu)
  expect(frontmatter).toContain('title: Drawer\n')
  expect(markdown).toContain(
    'A drawer is a panel anchored to an edge of the screen',
  )
  expect(markdown).toContain('Escape closes the drawer')
  expect(markdown.length).toBeLessThan(7000)
})

// A laptop's window (1280), the narrowest desktop window with the sections in the bar (1024) and the widest before GitHub
// comes back (1343): below 84rem the bar has no room for both pills, and GitHub gives way (#789). A mouse's layout: on a
// touch screen the pill is 44 px high (touch.spec.ts)
for (const width of [1024, 1280, 1343]) {
  test(
    `at ${String(width)} px the top bar shows "Connect your agent" whole and in the window, a dark grey pill 40 px high like GitHub's that leads to the page For agents, and GitHub gives way to it while the footer still links GitHub`,
    {
      tag: '@desktop',
    },
    async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width, height: 800 })
      await page.goto('/atlas/components/drawer')
      const bar = page.locator('[data-blume-header]')
      const pill = bar.getByRole('link', { name: 'Connect your agent' })

      // Act
      const { pillBox, pillGround, githubGround } = await bar.evaluate(
        (header) => {
          const pillLink = header.querySelector('.agent-link')
          const githubLink = header.querySelector('.github')
          const box = pillLink?.getBoundingClientRect()
          // To a tenth of a px: Firefox lays out in sixtieths, and reads 992 as 992.00003
          const toTenth = (length = Number.NaN): number =>
            Math.round(length * 10) / 10
          return {
            pillBox: {
              top: toTenth(box?.top),
              height: toTenth(box?.height),
              right: toTenth(box?.right),
            },
            pillGround:
              pillLink === null
                ? null
                : getComputedStyle(pillLink).backgroundColor,
            githubGround:
              githubLink === null
                ? null
                : getComputedStyle(githubLink).backgroundColor,
          }
        },
      )

      // Assert
      await expect(pill).toBeVisible()
      await expect(pill).toHaveAttribute('href', '/agents')
      await expect(pill).toHaveText('Connect your agent')
      await expect(bar.getByRole('link', { name: 'GitHub' })).toBeHidden()
      await expect(
        page
          .locator('[data-blume-footer]')
          .getByRole('link', { name: 'GitHub' }),
      ).toHaveAttribute('href', 'https://github.com/laststance/design-world')
      expect(pillGround).toBe(githubGround)
      expect(pillBox.height).toBe(40)
      expect(pillBox.top).toBe(12)
      // The bar's last control ends at the page's side, 32 px in from the window's edge, or nearer the middle where a
      // browser keeps room for its scrollbar
      expect(pillBox.right).toBeLessThanOrEqual(width - 32)
    },
  )
}

test(
  'from 84rem the top bar shows "Connect your agent" with GitHub after it, 10 px apart, as the bar has room for both',
  {
    tag: '@desktop',
  },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1344, height: 800 })
    await page.goto('/atlas/components/drawer')
    const bar = page.locator('[data-blume-header]')
    const pill = bar.getByRole('link', { name: 'Connect your agent' })
    const github = bar.getByRole('link', { name: 'GitHub' })

    // Act
    const pillRight = await pill.evaluate(
      (link) => link.getBoundingClientRect().right,
    )
    const githubLeft = await github.evaluate(
      (link) => link.getBoundingClientRect().left,
    )

    // Assert
    await expect(pill).toBeVisible()
    await expect(github).toBeVisible()
    expect(Math.round(githubLeft - pillRight)).toBe(10)
  },
)

test('below 64rem "Connect your agent" leaves the top bar, where Menu stands, for the menu', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1023, height: 800 })
  await page.goto('/atlas/components/drawer')
  const bar = page.locator('[data-blume-header]')

  // Act
  const pill = bar.getByRole('link', { name: 'Connect your agent' })

  // Assert
  await expect(pill).toBeHidden()
  await expect(bar.getByRole('button', { name: 'Menu' })).toBeVisible()
})

test('below 64rem the menu holds "Connect your agent" as a row under the sections, a finger’s target that leads to the page For agents', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  // Act
  await page.getByRole('button', { name: 'Menu' }).click()
  const row = page
    .locator('#blume-nav-drawer')
    .getByRole('link', { name: 'Connect your agent' })
  const box = await row.boundingBox()

  // Assert
  await expect(row).toBeVisible()
  await expect(row).toHaveAttribute('href', '/agents')
  expect(box?.height).toBeGreaterThanOrEqual(44)
})
