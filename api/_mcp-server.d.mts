/**
 * The MCP server's function as the build bundles it (`features/agents/mcp-bundle.ts`): the `fetch` export of Vercel's
 * Node.js runtime. The bundle is written by every build and ignored by git; this file gives its type to `api/mcp.ts`.
 */
declare const mcpFunction: {
  readonly fetch: (request: Request) => Promise<Response>
}

export default mcpFunction
