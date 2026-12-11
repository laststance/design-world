import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { expect, test, vi } from 'vitest'

import mcpFunction from './mcp-function.ts'
import { handleMcpRequest } from './mcp-server.ts'
import type { SiteFileReader } from './mcp-server.ts'

/** The pages of a small site, as `/api/docs/pages.json` lists them. */
const PAGES = {
  count: 3,
  pages: [
    {
      route: '/',
      title: 'Design World',
      description: 'Interface patterns for developers.',
      contentType: 'doc',
      markdownUrl: '/index.md',
    },
    {
      route: '/atlas/components/drawer',
      title: 'Drawer',
      description:
        'A drawer is a panel anchored to an edge of the screen that slides in over the page.',
      contentType: 'term',
      markdownUrl: '/atlas/components/drawer.md',
    },
    {
      route: '/atlas/components/modal',
      title: 'Modal',
      description: 'A modal holds the page until the person answers it.',
      contentType: 'term',
      markdownUrl: '/atlas/components/modal.md',
    },
  ],
}

/** The search index of the same pages, as `/blume-search.json` holds it. */
const SEARCH_INDEX = [
  {
    route: '/atlas/components/drawer',
    title: 'Drawer',
    description: PAGES.pages[1]?.description,
    content:
      'A panel slides in from the edge of the screen and the page stays in view.',
  },
  {
    route: '/atlas/components/modal',
    title: 'Modal',
    description: PAGES.pages[2]?.description,
    content: 'A dialog covers the page and holds it until the person answers.',
  },
]

/** The Markdown copy of Drawer, as `/atlas/components/drawer.md` holds it. */
const DRAWER_MARKDOWN =
  '---\ntitle: Drawer\n---\n\nA drawer is a panel anchored to an edge of the screen.\n'

/** The record of the Overlay drawer, as `/variants/drawer--overlay.json` holds it. */
const OVERLAY_RECORD = {
  version: 1,
  id: 'drawer--overlay',
  entry: 'drawer',
  title: 'Overlay',
  origin: 'made',
  credit: 'Made for this site, November 2026',
  keptBecause: 'It covers part of the page and dims the rest.',
  choice: null,
  usedFor: 'A list of orders opens a panel from the screen edge.',
  platform: 'web',
  checks: ['Escape closes the drawer.'],
  address:
    'https://site.example/atlas/components/drawer?variant=drawer--overlay',
  specimenAddress: 'https://site.example/specimens/drawer--overlay',
}

/** The registry item of the Overlay drawer, as `/r/drawer--overlay.json` holds it. */
const OVERLAY_ITEM = {
  $schema: 'https://ui.shadcn.com/schema/registry-item.json',
  name: 'drawer--overlay',
  type: 'registry:item',
  title: 'Drawer: Overlay',
  description: 'A drawer is a panel anchored to an edge of the screen.',
  dependencies: ['react@^19.3.1', '@base-ui/react@^1.9.0'],
  docs: 'Render the default export of components/design-world/specimens/drawer/Overlay.',
  files: [
    {
      path: 'specimens/drawer/Overlay.tsx',
      type: 'registry:file',
      target: '~/components/design-world/specimens/drawer/Overlay.tsx',
      content: 'export default function Overlay() { return null }\n',
    },
  ],
}

/**
 * Serves a small site's files from memory, as a deployment answers them, and 404 for any other address.
 *
 * @param files - Each file's text by its address.
 * @returns The reader the MCP server is handed.
 */
function siteOf(files: Readonly<Record<string, string>>): SiteFileReader {
  return async (address) => {
    const text = files[address]
    return Promise.resolve(
      text === undefined
        ? new Response('Not found', { status: 404 })
        : new Response(text, { status: 200 }),
    )
  }
}

/** Every file of the small site. */
const SITE_FILES: Readonly<Record<string, string>> = {
  '/api/docs/pages.json': JSON.stringify(PAGES),
  '/blume-search.json': JSON.stringify(SEARCH_INDEX),
  '/atlas/components/drawer.md': DRAWER_MARKDOWN,
  '/variants.json': JSON.stringify({
    version: 1,
    variants: [{ id: 'drawer--overlay' }],
  }),
  '/variants/drawer--overlay.json': JSON.stringify(OVERLAY_RECORD),
  '/r/drawer--overlay.json': JSON.stringify(OVERLAY_ITEM),
}

/**
 * Connects an MCP client of the SDK to the server, its requests handed straight to {@link handleMcpRequest}: each test
 * takes an origin of its own, since the server keeps what it read of each deployment.
 *
 * @param origin - The deployment's origin for this test.
 * @param read - The reader of the deployment's files.
 * @returns The connected client.
 */
async function clientOf(origin: string, read: SiteFileReader): Promise<Client> {
  const client = new Client({ name: 'test', version: '1.0.0' })
  await client.connect(
    new StreamableHTTPClientTransport(new URL('/api/mcp', origin), {
      fetch: async (url, init) =>
        handleMcpRequest(new Request(url, init), read),
    }),
  )
  return client
}

/**
 * Reads the text of a tool's answer.
 *
 * @param result - What `callTool` gave.
 * @returns The answer's first text.
 */
function textOf(result: Awaited<ReturnType<Client['callTool']>>): string {
  const [first] = Array.isArray(result.content) ? result.content : []
  return typeof first === 'object' && first !== null && 'text' in first
    ? String(first.text)
    : ''
}

test('an agent that connects finds the four tools, search, list_pages, get_page and get_variant, each described', async () => {
  // Arrange
  const client = await clientOf('https://list.example', siteOf(SITE_FILES))

  // Act
  const { tools } = await client.listTools()

  // Assert
  expect(tools.map((tool) => tool.name)).toEqual([
    'search',
    'list_pages',
    'get_page',
    'get_variant',
  ])
  expect(tools.every((tool) => (tool.description ?? '').length > 40)).toBe(true)
  expect(client.getInstructions()).toContain('Design World names the parts')
})

test('search finds an entry by a description of what it does, as the site’s search ranks it from the index and the meaning layer the dialog reads, and answers its route, title and definition', async () => {
  // Arrange
  const read = vi.fn(siteOf(SITE_FILES))
  const client = await clientOf('https://search.example', read)

  // Act
  const result = await client.callTool({
    name: 'search',
    arguments: { query: 'panel that slides in from the edge' },
  })

  // Assert
  expect(read.mock.calls.map(([address]) => address).toSorted()).toEqual([
    '/api/docs/pages.json',
    '/blume-search.json',
    '/search-meaning-ja.bin.gz',
    '/search-meaning.bin.gz',
  ])
  expect(JSON.parse(textOf(result))[0]).toEqual({
    route: '/atlas/components/drawer',
    title: 'Drawer',
    description:
      'A drawer is a panel anchored to an edge of the screen that slides in over the page.',
    type: 'term',
  })
})

test('search says what to try when no page matches, rather than answering an empty list', async () => {
  // Arrange
  const client = await clientOf('https://miss.example', siteOf(SITE_FILES))

  // Act
  const result = await client.callTool({
    name: 'search',
    arguments: { query: 'zebra' },
  })

  // Assert
  expect(textOf(result)).toBe(
    'No page matches "zebra". Try other words, a shorter description, or list_pages to browse.',
  )
})

test('get_page reads an entry’s Markdown copy by its route, its full address or its .md address', async () => {
  // Arrange
  const client = await clientOf('https://page.example', siteOf(SITE_FILES))

  // Act
  const answers = await Promise.all(
    [
      '/atlas/components/drawer',
      'https://page.example/atlas/components/drawer',
      'atlas/components/drawer.md',
    ].map(async (route) =>
      textOf(await client.callTool({ name: 'get_page', arguments: { route } })),
    ),
  )

  // Assert
  expect(answers).toEqual([DRAWER_MARKDOWN, DRAWER_MARKDOWN, DRAWER_MARKDOWN])
})

test('get_page answers a route the site has no page at with an error that says where the routes are', async () => {
  // Arrange
  const client = await clientOf('https://nopage.example', siteOf(SITE_FILES))

  // Act
  const result = await client.callTool({
    name: 'get_page',
    arguments: { route: '/atlas/components/nothing' },
  })

  // Assert
  expect(result.isError).toBe(true)
  expect(textOf(result)).toBe(
    'No page has the route "/atlas/components/nothing". Use search or list_pages to find a page\'s route.',
  )
})

test('get_variant gives a variant whole: why it was kept, its checks, the line that installs it from this deployment and the code of each file it installs', async () => {
  // Arrange
  const client = await clientOf('https://variant.example', siteOf(SITE_FILES))

  // Act
  const result = await client.callTool({
    name: 'get_variant',
    arguments: { id: 'drawer--overlay' },
  })
  const variant = JSON.parse(textOf(result))

  // Assert
  expect(variant).toMatchObject({
    id: 'drawer--overlay',
    title: 'Drawer: Overlay',
    keptBecause: 'It covers part of the page and dims the rest.',
    checks: ['Escape closes the drawer.'],
    install:
      'npx shadcn@latest add https://variant.example/r/drawer--overlay.json',
    dependencies: ['react@^19.3.1', '@base-ui/react@^1.9.0'],
    files: [
      {
        path: 'components/design-world/specimens/drawer/Overlay.tsx',
        content: 'export default function Overlay() { return null }\n',
      },
    ],
  })
})

test('get_variant looks an id up among the shown variants and never reads a path made of it: an unknown id and a path both answer where the ids are', async () => {
  // Arrange
  const read = vi.fn(siteOf(SITE_FILES))
  const client = await clientOf('https://unknown.example', read)

  // Act
  const answers = await Promise.all(
    ['modal--nothing', '../api/docs/pages'].map(async (id) =>
      client.callTool({ name: 'get_variant', arguments: { id } }),
    ),
  )

  // Assert
  expect(answers.map((result) => result.isError)).toEqual([true, true])
  expect(textOf(answers[0] ?? { content: [] })).toBe(
    'No variant has the id "modal--nothing". An entry\'s page (get_page) lists its variants with their ids, and /variants.json lists every one.',
  )
  expect(read.mock.calls.map(([address]) => address)).toEqual([
    '/variants.json',
  ])
})

test('list_pages lists the pages under a part of the site, and says so when a part holds none', async () => {
  // Arrange
  const client = await clientOf('https://pages.example', siteOf(SITE_FILES))

  // Act
  const listed = await client.callTool({
    name: 'list_pages',
    arguments: { under: '/atlas/components' },
  })
  const nowhere = await client.callTool({
    name: 'list_pages',
    arguments: { under: '/systems' },
  })

  // Assert
  expect(
    JSON.parse(textOf(listed)).map((page: { route: string }) => page.route),
  ).toEqual(['/atlas/components/drawer', '/atlas/components/modal'])
  expect(nowhere.isError).toBe(true)
})

test('a file the deployment failed to answer fails the call that needed it, and the next call reads it again', async () => {
  // Arrange
  let isPagesFileBroken = true
  const files = siteOf(SITE_FILES)
  const read: SiteFileReader = async (address) =>
    address === '/api/docs/pages.json' && isPagesFileBroken
      ? Promise.resolve(new Response('', { status: 500 }))
      : files(address)
  const client = await clientOf('https://flaky.example', read)

  // Act
  const failed = await client.callTool({ name: 'list_pages', arguments: {} })
  isPagesFileBroken = false
  const mended = await client.callTool({ name: 'list_pages', arguments: {} })

  // Assert
  expect(failed.isError).toBe(true)
  expect(textOf(failed)).toContain(
    'The site answered 500 for /api/docs/pages.json',
  )
  expect(mended.isError).toBeFalsy()
})

test('the server takes a POST alone: a GET is refused with what it takes, a page’s preflight is let through, and a body over 64 KB is refused unread', async () => {
  // Arrange
  const read = siteOf(SITE_FILES)
  const address = 'https://http.example/api/mcp'

  // Act
  const get = await handleMcpRequest(new Request(address), read)
  const preflight = await handleMcpRequest(
    new Request(address, { method: 'OPTIONS' }),
    read,
  )
  const large = await handleMcpRequest(
    new Request(address, { method: 'POST', body: 'x'.repeat(70_000) }),
    read,
  )

  // Assert
  expect([get.status, get.headers.get('Allow')]).toEqual([405, 'POST, OPTIONS'])
  expect([
    preflight.status,
    preflight.headers.get('Access-Control-Allow-Origin'),
  ]).toEqual([204, '*'])
  expect(large.status).toBe(413)
})

test('the function Vercel runs reads the files of the deployment it is asked at', async () => {
  // Arrange
  const fetched: string[] = []
  vi.stubGlobal('fetch', async (url: URL) => {
    fetched.push(String(url))
    return Promise.resolve(new Response('', { status: 404 }))
  })
  const request = new Request('https://function.example/api/mcp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'list_pages', arguments: {} },
    }),
  })

  // Act
  const response = await mcpFunction.fetch(request)
  vi.unstubAllGlobals()

  // Assert
  expect(response.status).toBe(200)
  expect(fetched).toEqual(['https://function.example/api/docs/pages.json'])
})
