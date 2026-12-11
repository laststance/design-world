/**
 * The MCP server as Vercel runs it: a function with the `fetch` export of Vercel's Node.js runtime, at
 * `/api/mcp`. It reads the deployment's own files from the origin it is asked at, so that it answers from the
 * very build it stands beside.
 *
 * The build bundles this module, with everything it imports, into `api/_mcp-server.mjs` ({@link bundleMcpServer}),
 * which `api/mcp.ts` hands to Vercel: Vercel compiles a function's own TypeScript but not the TypeScript that Blume's
 * search ships in its package.
 */
import { handleMcpRequest } from './mcp-server.ts'

/** The function Vercel calls for each request, as its `fetch` export. */
const mcpFunction = {
  /**
   * Answers one request to the MCP server with the files of the deployment it is asked at.
   *
   * @param request - The request, at the function's address.
   * @returns The MCP answer.
   *
   * @example
   * ```ts
   * await mcpFunction.fetch(new Request('https://design-world-two.vercel.app/api/mcp', { method: 'POST', body }))
   * ```
   */
  async fetch(request: Request): Promise<Response> {
    const { origin } = new URL(request.url)
    return handleMcpRequest(request, async (address) =>
      fetch(new URL(address, origin)),
    )
  },
}

export default mcpFunction
