/**
 * The site's MCP server, at `/api/mcp`: a function of Vercel's Node.js runtime beside the static build, with four
 * read-only tools over the catalog (`search`, `list_pages`, `get_page`, `get_variant`; `features/agents/mcp-server.ts`).
 *
 * The build writes the server as one bundle beside this file (`_mcp-server.mjs`, `features/agents/mcp-bundle.ts`), and
 * this file hands it to Vercel with the function's settings. A call answers in a fraction of a second once the instance
 * has read the deployment's files, so a request is cut off at 30 seconds and none runs on.
 */
export const config = { maxDuration: 30 }

export { default } from './_mcp-server.mjs'
