import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

/**
 * Looks through every file of a build for texts that must not be in it. The bundler names its chunks by hash, so the
 * build's files are read from disk rather than asked for by address.
 *
 * The production tests call it with what belongs to drafts.
 *
 * @param output - The build's folder.
 * @param texts - The texts that must not be in any file.
 * @returns How many files the build holds, and each finding as the file's path with the text it carries.
 *
 * @example
 * ```ts
 * findInBuild('/project/dist', ['drawer--push']) // => { fileCount: 73, found: [] }
 * ```
 */
export function findInBuild(
  output: string,
  texts: readonly string[],
): { readonly fileCount: number; readonly found: readonly string[] } {
  const files = readdirSync(output, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
  const found = files.flatMap((file) => {
    const bytes = readFileSync(file)
    return texts
      .filter((text) => bytes.includes(text))
      .map((text) => `${relative(output, file)}: ${text}`)
  })
  return { fileCount: files.length, found }
}
