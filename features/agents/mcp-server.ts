import { gunzipSync } from 'node:zlib'

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { z } from 'zod'

import { searchIndexOf, searchOf } from '../../lib/blume-search.ts'
import { variantDataAddress, VARIANTS_DATA_ADDRESS } from '../../lib/catalog.ts'
import { parseMeaning } from '../../lib/search-meaning.ts'
import type { MeaningData } from '../../lib/search-meaning.ts'
import { registryItemAddress } from '../registry/registry-addresses.ts'

/**
 * Reads a file the deployment serves, by its address on the site: the MCP server answers from the very files a reader's
 * browser and an agent's plain GET read, and keeps no copy of the catalog of its own.
 */
export type SiteFileReader = (address: `/${string}`) => Promise<Response>

/** How many pages a search gives when the call names no number, and the most it gives. */
const SEARCH_LIMIT = { usual: 8, most: 20 } as const

/** The largest request the server reads: a call to these tools is a few hundred bytes. */
const BODY_LIMIT_BYTES = 65_536

/** The first two bytes of a gzip file, which a host that sends the file as it is leaves in the body. */
const GZIP_MAGIC = [0x1f, 0x8b] as const

/** Who may call the server from a page: anyone, as anyone may GET the files it reads. */
const CORS_HEADERS = {
  'Access-Control-Allow-Headers':
    'Content-Type, Mcp-Session-Id, Mcp-Protocol-Version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Origin': '*',
} as const

/** What the server says of itself to an agent that connects. */
const INSTRUCTIONS =
  'Design World names the parts of an interface. search finds an entry by its name or by what it looks like or does, get_page reads an entry (its definition, what it is used for, its variants, its sources and its checks), and get_variant gives one variant whole: why it was kept, its checks, the line that installs it and its code.'

/** A page of the site as `/api/docs/pages.json` lists it. */
const PAGE = z.object({
  route: z.string(),
  title: z.string(),
  description: z.string().optional(),
  contentType: z.string(),
  markdownUrl: z.string(),
})

/** The list of every page the deployment answers at `/api/docs/pages.json`. */
const PAGES_FILE = z.object({ pages: z.array(PAGE) })

/** The index of every shown variant ({@link VARIANTS_DATA_ADDRESS}). */
const VARIANTS_FILE = z.object({
  variants: z.array(z.object({ id: z.string() })),
})

/** A variant's record ({@link variantDataAddress}), as far as `get_variant` hands it on. */
const VARIANT_FILE = z.object({
  id: z.string(),
  entry: z.string(),
  title: z.string(),
  origin: z.string(),
  credit: z.string(),
  keptBecause: z.string(),
  choice: z.string().nullable(),
  usedFor: z.string(),
  platform: z.string(),
  checks: z.array(z.string()),
  address: z.string(),
  specimenAddress: z.string(),
})

/** A variant's registry item ({@link registryItemAddress}), as far as `get_variant` hands it on. */
const ITEM_FILE = z.object({
  title: z.string(),
  dependencies: z.array(z.string()),
  docs: z.string(),
  files: z.array(z.object({ target: z.string(), content: z.string() })),
})

/** A page as the tools answer with it. */
type Page = z.output<typeof PAGE>

/** What the server reads once from a deployment and keeps for the next calls: the files never change under one. */
interface SiteData {
  /** Every page, as `/api/docs/pages.json` lists them. */
  readonly pages: () => Promise<readonly Page[]>
  /** The ids of the shown variants, as `/variants.json` lists them. */
  readonly variantIds: () => Promise<ReadonlySet<string>>
  /** The site's own search, built once over its index and its meaning layer. */
  readonly search: () => Promise<(query: string) => Promise<string[]>>
}

/** What each deployment's files gave, by the deployment's origin. */
const dataBySite = new Map<string, SiteData>()

/**
 * Reads a file of the deployment, failing with what failed and where, so that a tool's answer says it.
 *
 * @param read - The reader of the deployment's files.
 * @param address - The file's address.
 * @returns The answer, when it is 200.
 * @throws When the deployment answers another status.
 */
async function okFile(
  read: SiteFileReader,
  address: `/${string}`,
): Promise<Response> {
  const response = await read(address)
  // A file the build did not write, or a deployment that is not reachable, is no answer to hand on
  if (!response.ok) {
    throw new Error(
      `The site answered ${String(response.status)} for ${address}, which the server reads.`,
    )
  }
  return response
}

/**
 * Reads one of the meaning layer's files, which a host may send as the gzip file it is or as its contents. A build
 * without the layer leaves the words alone to rank, as the search dialog ranks until the layer has arrived.
 *
 * @param read - The reader of the deployment's files.
 * @param address - The file's address.
 * @returns The layer's data; none when the deployment has no such file.
 * @throws When the deployment answers another failure than 404.
 */
async function meaningFile(
  read: SiteFileReader,
  address: `/${string}`,
): Promise<MeaningData | undefined> {
  const response = await read(address)
  // A deployment without the layer is searched by the words alone
  if (response.status === 404) {
    return undefined
  }
  // Any other failure is no layer to rank with, and the answer says so
  if (!response.ok) {
    throw new Error(
      `The site answered ${String(response.status)} for ${address}, which the server reads.`,
    )
  }
  const bytes = new Uint8Array(await response.arrayBuffer())
  const isGzip = bytes[0] === GZIP_MAGIC[0] && bytes[1] === GZIP_MAGIC[1]
  return parseMeaning(isGzip ? gunzipSync(bytes) : bytes)
}

/**
 * Makes a load run once and keep its result for the calls after it; a load that failed is tried again by the next
 * call, so that one failed read does not fail every later call of the same instance.
 *
 * @param load - The load.
 * @returns A function that gives the load's result.
 */
function once<T>(load: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | undefined
  return async () => {
    pending ??= load().catch((error: unknown) => {
      pending = undefined
      throw error
    })
    return pending
  }
}

/**
 * Gives what the server keeps of a deployment, reading each part the first time a tool needs it.
 *
 * @param origin - The deployment's origin, which keys what is kept.
 * @param read - The reader of its files.
 * @returns The parts, each read once.
 */
function siteDataOf(origin: string, read: SiteFileReader): SiteData {
  const known = dataBySite.get(origin)
  // A deployment's files never change, so what was read stays good
  if (known !== undefined) {
    return known
  }
  const data: SiteData = {
    pages: once(
      async () =>
        PAGES_FILE.parse(
          await (await okFile(read, '/api/docs/pages.json')).json(),
        ).pages,
    ),
    variantIds: once(
      async () =>
        new Set(
          VARIANTS_FILE.parse(
            await (await okFile(read, VARIANTS_DATA_ADDRESS)).json(),
          ).variants.map(({ id }) => id),
        ),
    ),
    // The dialog's own order: the words and the meaning, and the Japanese table for a question in Japanese
    search: once(async () => {
      const [index, meaning, japanese] = await Promise.all([
        okFile(read, '/blume-search.json').then(async (response) =>
          response.text(),
        ),
        meaningFile(read, '/search-meaning.bin.gz'),
        meaningFile(read, '/search-meaning-ja.bin.gz'),
      ])
      return searchOf(searchIndexOf(index), meaning, japanese)
    }),
  }
  dataBySite.set(origin, data)
  return data
}

/**
 * Turns what a reader or an agent writes for a page into the page's route: a full address, a route with or without its
 * first or last slash, or the address of its Markdown copy.
 *
 * @param written - The page as the call names it.
 * @returns The route, such as `/atlas/components/drawer`.
 */
function routeOf(written: string): string {
  const path = /^https?:\/\//u.test(written)
    ? new URL(written).pathname
    : written
  const route = `/${path.replace(/^\/+|\/+$/gu, '').replace(/\.md$/u, '')}`
  return route === '/index' ? '/' : route
}

/**
 * Writes a tool's answer as one text, as MCP's tools answer.
 *
 * @param text - The answer.
 * @param isError - Whether the call failed: the text says what failed and what to do next.
 * @returns The tool result.
 */
function answer(
  text: string,
  isError = false,
): {
  content: { type: 'text'; text: string }[]
  isError?: boolean
} {
  return isError
    ? { content: [{ type: 'text', text }], isError }
    : { content: [{ type: 'text', text }] }
}

/**
 * Writes a list of pages as the tools answer with it: one object for each page, with its route, its title, its
 * one-line definition and its kind.
 *
 * @param pages - The pages.
 * @returns The list as indented JSON.
 */
function pagesText(pages: readonly Page[]): string {
  return JSON.stringify(
    pages.map((page) => ({
      route: page.route,
      title: page.title,
      description: page.description ?? '',
      type: page.contentType,
    })),
    null,
    2,
  )
}

/**
 * Builds the MCP server of one request with its four tools over a deployment's files. The SDK's stateless mode wants
 * a server and a transport for each request.
 *
 * @param site - What the server keeps of the deployment.
 * @param read - The reader of its files.
 * @param origin - The deployment's origin, which the install line names.
 * @returns The server.
 */
function serverOf(
  site: SiteData,
  read: SiteFileReader,
  origin: string,
): McpServer {
  const server = new McpServer(
    { name: 'design-world', version: '1.0.0' },
    { instructions: INSTRUCTIONS },
  )
  server.registerTool(
    'search',
    {
      title: 'Search the entries',
      description:
        'Finds pages of Design World by a name or by a description of what a thing looks like or does, in English or Japanese, ranked as the site\'s own search box ranks them. Ask with the thing, not the whole request: "settings screen" or "settings", not "build me a settings screen". Answers each page\'s route, title, one-line definition and type: "term" is an entry of the Atlas (the kind with variants), "decision" a decision, "pick" a gallery pick, "doc" another page. Read one with get_page.',
      inputSchema: {
        query: z
          .string()
          .min(1)
          .describe(
            'A name or a description, such as "panel that slides in from the edge".',
          ),
        limit: z
          .number()
          .int()
          .min(1)
          .max(SEARCH_LIMIT.most)
          .optional()
          .describe(
            `How many pages to answer, at most ${String(SEARCH_LIMIT.most)}; ${String(SEARCH_LIMIT.usual)} when left out.`,
          ),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ query, limit }) => {
      const [ask, pages] = await Promise.all([site.search(), site.pages()])
      const byRoute = new Map(pages.map((page) => [page.route, page]))
      const found = (await ask(query))
        .flatMap((route) => byRoute.get(route) ?? [])
        .slice(0, limit ?? SEARCH_LIMIT.usual)
      // A question no word of the site meets finds nothing, which the answer says with what to try instead
      if (found.length === 0) {
        return answer(
          `No page matches "${query}". Try other words, a shorter description, or list_pages to browse.`,
        )
      }
      return answer(pagesText(found))
    },
  )
  server.registerTool(
    'list_pages',
    {
      title: 'List the pages',
      description:
        'Lists the pages of Design World with their route, title, one-line definition and kind ("term" is an entry of the Atlas). Pass under to list one part, such as "/atlas/components".',
      inputSchema: {
        under: z
          .string()
          .optional()
          .describe(
            'A route the pages stand under, such as "/atlas/components" or "/decisions"; every page when left out.',
          ),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ under }) => {
      const pages = await site.pages()
      const prefix = under === undefined ? '/' : routeOf(under)
      const listed = pages.filter(
        (page) =>
          prefix === '/' ||
          page.route === prefix ||
          page.route.startsWith(`${prefix}/`),
      )
      // A part of the site with no page is a route to correct, which the answer says
      if (listed.length === 0) {
        return answer(
          `No page stands under "${prefix}". Call list_pages with no argument to see every route.`,
          true,
        )
      }
      return answer(pagesText(listed))
    },
  )
  server.registerTool(
    'get_page',
    {
      title: 'Read a page',
      description:
        "Reads one page of Design World as Markdown, the text of its .md copy: for an entry its definition, what it is used for, its variants (each with its address, whose ?variant= names the variant's id for get_variant, and for a variant tried in a product whether the product chose it), its sources and its checks. Give the route that search or list_pages answered.",
      inputSchema: {
        route: z
          .string()
          .min(1)
          .describe(
            'The page\'s route, such as "/atlas/components/drawer"; its full address or its .md address work too.',
          ),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ route }) => {
      const wanted = routeOf(route)
      const page = (await site.pages()).find((each) => each.route === wanted)
      // A route the site has no page at is answered with where the routes are listed
      if (page === undefined) {
        return answer(
          `No page has the route "${wanted}". Use search or list_pages to find a page's route.`,
          true,
        )
      }
      // The list names each page's Markdown copy, root-relative or in full on a build with a base address
      const { pathname } = new URL(page.markdownUrl, 'https://site.invalid')
      return answer(await (await okFile(read, `/${pathname.slice(1)}`)).text())
    },
  )
  server.registerTool(
    'get_variant',
    {
      title: 'Take a variant',
      description:
        'Gives one variant of an entry whole, enough to build it: its title, why the site kept it (and whether the product it was tried in chose it), what its entry is used for, its checks, the one line that installs it with the shadcn command line, the packages it needs, how to use it and the code of every file it installs. Give a variant id from an entry\'s page (get_page), such as "drawer--overlay".',
      inputSchema: {
        id: z
          .string()
          .min(1)
          .describe('The variant\'s id, such as "drawer--overlay".'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ id }) => {
      // The id is looked up among the shown variants, never used as a path as it is
      if (!(await site.variantIds()).has(id)) {
        return answer(
          `No variant has the id "${id}". An entry's page (get_page) lists its variants with their ids, and ${VARIANTS_DATA_ADDRESS} lists every one.`,
          true,
        )
      }
      const [variant, item] = await Promise.all([
        okFile(read, variantDataAddress(id))
          .then(async (response) => response.json())
          .then((json) => VARIANT_FILE.parse(json)),
        okFile(read, registryItemAddress(id))
          .then(async (response) => response.json())
          .then((json) => ITEM_FILE.parse(json)),
      ])
      return answer(
        JSON.stringify(
          {
            ...variant,
            title: item.title,
            install: `npx shadcn@latest add ${new URL(registryItemAddress(id), origin).href}`,
            dependencies: item.dependencies,
            use: item.docs,
            files: item.files.map(({ target, content }) => ({
              path: target.replace(/^~\//u, ''),
              content,
            })),
          },
          null,
          2,
        ),
      )
    },
  )
  return server
}

/**
 * Answers a request to the MCP server: a call of one of its tools over MCP's Streamable HTTP, statelessly, each answer
 * a JSON body (no stream). A GET is refused (no stream to open), an OPTIONS is answered for a page's own fetch, and a
 * body over 64 KB is refused before it is read whole.
 *
 * `features/agents/mcp-function.ts` hands it every request of the function at `/api/mcp`, with a reader of the
 * deployment's own files; the tests hand it the files of a build.
 *
 * @param request - The request.
 * @param read - The reader of the deployment's files.
 * @returns The MCP answer, with headers that let a page call it.
 *
 * @example
 * ```ts
 * await handleMcpRequest(new Request('https://site/api/mcp', { method: 'POST', body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}', headers }), read)
 * // => a Response whose JSON names the four tools
 * ```
 */
export async function handleMcpRequest(
  request: Request,
  read: SiteFileReader,
): Promise<Response> {
  // A page's own fetch asks first whether it may
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS })
  }
  // The tools answer each call in its own response: there is no stream to open
  if (request.method !== 'POST') {
    return new Response('The MCP server takes a POST of a JSON-RPC call.', {
      status: 405,
      headers: { ...CORS_HEADERS, Allow: 'POST, OPTIONS' },
    })
  }
  const declaredLength = Number(request.headers.get('content-length') ?? 0)
  const body = declaredLength > BODY_LIMIT_BYTES ? '' : await request.text()
  // A call to these tools is a few hundred bytes; a larger body is refused rather than handled
  if (
    declaredLength > BODY_LIMIT_BYTES ||
    new TextEncoder().encode(body).byteLength > BODY_LIMIT_BYTES
  ) {
    return Response.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32_600,
          message: 'The request is over 64 KB: send one call of a tool.',
        },
      },
      { status: 413, headers: CORS_HEADERS },
    )
  }
  const { origin } = new URL(request.url)
  const server = serverOf(siteDataOf(origin, read), read, origin)
  const transport = new WebStandardStreamableHTTPServerTransport({
    enableJsonResponse: true,
    sessionIdGenerator: undefined,
  })
  await server.connect(transport)
  const response = await transport.handleRequest(
    new Request(request.url, {
      method: 'POST',
      headers: request.headers,
      body,
    }),
  )
  const headers = new Headers(response.headers)
  // Each answer carries the headers that let a page's fetch read it
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    headers.set(key, value)
  }
  return new Response(response.body, { status: response.status, headers })
}
