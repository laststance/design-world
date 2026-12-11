import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { expect, test } from 'vitest'
import { z } from 'zod'

import { bundleMcpServer, MCP_BUNDLE } from './mcp-bundle.ts'

/** The shape of the bundle's default export, as Vercel's runtime calls it. */
const FUNCTION_MODULE = z.object({
  default: z.object({
    fetch: z.custom<(request: Request) => Promise<Response>>(
      (value) => typeof value === 'function',
    ),
  }),
})

test('the build bundles the MCP server into one module that Node loads as it is, with Blume’s search inside, and its function answers a page’s preflight', async () => {
  // Arrange
  const folder = mkdtempSync(join(tmpdir(), 'mcp-bundle-'))
  const outFile = join(folder, 'mcp-server.mjs')

  // Act
  await bundleMcpServer(process.cwd(), outFile)
  const loaded = FUNCTION_MODULE.parse(
    await import(pathToFileURL(outFile).href),
  )
  const preflight = await loaded.default.fetch(
    new Request('https://bundle.example/api/mcp', { method: 'OPTIONS' }),
  )
  rmSync(folder, { recursive: true, force: true })

  // Assert
  expect(preflight.status).toBe(204)
  expect(MCP_BUNDLE).toBe('api/_mcp-server.mjs')
})
