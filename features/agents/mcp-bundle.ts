import { resolve } from 'node:path'

/** The module the bundle starts from: the function Vercel runs ({@link mcpFunction}). */
const ENTRY = 'features/agents/mcp-function.ts'

/**
 * Where the bundle lands, beside `api/mcp.ts`, which re-exports it: a file whose name starts with `_` is no function of
 * its own to Vercel, and git ignores it, since every build writes it anew.
 */
export const MCP_BUNDLE = 'api/_mcp-server.mjs'

/**
 * Bundles the MCP server, with everything it imports, into one ES module that Vercel's Node.js runtime loads as it is.
 *
 * Vercel compiles the TypeScript of a function's own files, but Blume ships its search as TypeScript in its package,
 * which Node does not run from `node_modules`; the bundle carries it compiled, with the MCP SDK and zod. Vercel runs
 * the build command before it gathers a function's files, so the bundle is there when it does.
 *
 * The integration in `blume.config.ts` calls it once a build is done; `features/agents/mcp-bundle.test.ts` calls it to
 * load what it writes.
 *
 * @param projectRoot - The project's folder.
 * @param outFile - Where to write the bundle, from the project's folder or as a full path: {@link MCP_BUNDLE} for a
 *   build.
 * @returns Once the file is written.
 * @throws When a module the server imports cannot be bundled.
 *
 * @example
 * ```ts
 * await bundleMcpServer(process.cwd(), MCP_BUNDLE)
 * ```
 */
export async function bundleMcpServer(
  projectRoot: string,
  outFile: string,
): Promise<void> {
  const { build } = await import('rolldown')
  await build({
    input: resolve(projectRoot, ENTRY),
    cwd: projectRoot,
    platform: 'node',
    logLevel: 'warn',
    // The server takes two names of addresses from the catalog's module, not the reader of the content behind it: a
    // module whose exports go unused brings nothing in
    treeshake: { moduleSideEffects: false },
    output: {
      file: resolve(projectRoot, outFile),
      format: 'esm',
    },
  })
}
