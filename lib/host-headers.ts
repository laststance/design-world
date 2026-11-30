import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** One header rule of a Vercel configuration: the addresses it covers and the headers it sends. */
interface VercelHeaderRule {
  readonly source: string
  readonly headers: readonly { readonly key: string; readonly value: string }[]
}

/**
 * The rule that lets only the site itself frame a specimen page: the stage frames them, and nothing else may (a page
 * of another site would have the reader press inside a specimen it hides).
 */
const SPECIMEN_FRAME_RULE: VercelHeaderRule = {
  source: '/specimens/(.*)',
  headers: [
    { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
  ],
}

/** The same rule as `_headers` writes it, the file Netlify and Cloudflare read. */
const SPECIMEN_FRAME_LINES =
  "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n"

/**
 * Adds {@link SPECIMEN_FRAME_RULE} to the text of a Vercel configuration, after the rules it has.
 *
 * {@link addSpecimenFrameRule} calls it for the `vercel.json` Blume writes into a build, which a deploy of the build's
 * folder reads.
 *
 * @param config - The configuration's text.
 * @returns The configuration with the rule, as it was when it had it already.
 *
 * @example
 * ```ts
 * withSpecimenFrameRule('{"headers":[]}') // => '{\n  "headers": [\n    {\n      "source": "/specimens/(.*)", …'
 * ```
 */
export function withSpecimenFrameRule(config: string): string {
  const parsed: { readonly headers?: readonly VercelHeaderRule[] } =
    JSON.parse(config)
  const rules = parsed.headers ?? []
  // A configuration that has the rule keeps it once
  if (rules.some((rule) => rule.source === SPECIMEN_FRAME_RULE.source)) {
    return config
  }
  return `${JSON.stringify({ ...parsed, headers: [...rules, SPECIMEN_FRAME_RULE] }, null, 2)}\n`
}

/**
 * Adds {@link SPECIMEN_FRAME_RULE}, as `_headers` writes it, to the end of such a file.
 *
 * {@link addSpecimenFrameRule} calls it for the `_headers` Blume writes into a build.
 *
 * @param headersFile - The file's text.
 * @returns The file with the rule, as it was when it had it already.
 *
 * @example
 * ```ts
 * headersFileWithSpecimenFrameRule('/*\n  X-Powered-By: Blume\n')
 * // => "/*\n  X-Powered-By: Blume\n/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n"
 * ```
 */
export function headersFileWithSpecimenFrameRule(headersFile: string): string {
  // A file that has the rule keeps it once
  if (headersFile.includes(SPECIMEN_FRAME_LINES)) {
    return headersFile
  }
  return `${headersFile.trimEnd()}\n${SPECIMEN_FRAME_LINES}`
}

/**
 * Puts {@link SPECIMEN_FRAME_RULE} into the host files Blume writes into a build: `vercel.json`, which a deploy of the
 * build's folder with Vercel's command line reads, and `_headers`, which Netlify and Cloudflare read. Blume has no
 * setting for a header of the site's own, and a Git-connected Vercel project reads the root `vercel.json` instead,
 * which carries the rule beside Blume's own.
 *
 * The site's integration in `blume.config.ts` calls it once Astro and Blume are done with a build (its hook runs after
 * Blume's, which writes those files).
 *
 * @param outputFolder - The build's folder (`dist/`).
 *
 * @example
 * ```ts
 * addSpecimenFrameRule('/project/dist') // dist/vercel.json and dist/_headers now frame specimen pages from the site only
 * ```
 */
export function addSpecimenFrameRule(outputFolder: string): void {
  const vercelConfig = join(outputFolder, 'vercel.json')
  // A build for a host that reads no vercel.json has none
  if (existsSync(vercelConfig)) {
    writeFileSync(
      vercelConfig,
      withSpecimenFrameRule(readFileSync(vercelConfig, 'utf8')),
    )
  }
  const headersFile = join(outputFolder, '_headers')
  // Nor a _headers, for a host that reads none
  if (existsSync(headersFile)) {
    writeFileSync(
      headersFile,
      headersFileWithSpecimenFrameRule(readFileSync(headersFile, 'utf8')),
    )
  }
}
