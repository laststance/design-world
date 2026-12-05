import type { SampleDocument } from './documents.ts'

/**
 * Writes a size in kilobytes the way a result row shows it, with a thousands separator.
 *
 * {@link factsOf} calls it.
 *
 * @param sizeKb - The size in kilobytes.
 * @returns The size with its unit.
 *
 * @example
 * ```ts
 * sizeText(2400) // => '2,400 KB'
 * ```
 */
export function sizeText(sizeKb: number): string {
  return `${sizeKb.toLocaleString('en-US')} KB`
}

/**
 * Writes how long ago a file was edited in words: today, one day ago, or a number of days ago.
 *
 * {@link factsOf} calls it.
 *
 * @param days - The days since the edit.
 * @returns The words.
 *
 * @example
 * ```ts
 * editedText(1) // => 'edited 1 day ago'
 * ```
 */
export function editedText(days: number): string {
  // Zero days is the same day
  if (days === 0) {
    return 'edited today'
  }
  // One day reads in the singular
  if (days === 1) {
    return 'edited 1 day ago'
  }
  return `edited ${String(days)} days ago`
}

/**
 * Writes the facts line under a result's name: kind, status, size and last edit.
 *
 * The results panel shows it under each file's name.
 *
 * @param file - The file.
 * @returns The line.
 *
 * @example
 * ```ts
 * factsOf({ id: 'a', name: 'A', kind: 'Image', status: 'Draft', sizeKb: 640, daysSinceEdit: 3, tags: [] })
 * // => 'Image, Draft, 640 KB, edited 3 days ago'
 * ```
 */
export function factsOf(file: SampleDocument): string {
  return [
    file.kind,
    file.status,
    sizeText(file.sizeKb),
    editedText(file.daysSinceEdit),
  ].join(', ')
}
