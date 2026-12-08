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

test('the page says there is no MCP server, and none answers at the addresses a server would take', async ({
  page,
  request,
}) => {
  // Arrange
  const addresses = ['/mcp', '/.well-known/mcp', '/api/mcp']

  // Act
  await page.goto('/agents')
  const statuses = []
  // Each address of the list is asked for in turn
  for (const address of addresses) {
    statuses.push((await request.get(address)).status())
  }

  // Assert
  await expect(
    page.getByText('There is no MCP server: an agent reads files.'),
  ).toBeVisible()
  expect(statuses).toEqual([404, 404, 404])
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
