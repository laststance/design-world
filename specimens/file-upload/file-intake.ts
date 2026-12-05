import type { FileFacts } from './upload-model.ts'

/** The name a pasted file gets when the browser gives it none. */
const UNNAMED_FILE = 'pasted-file'

/**
 * Tells whether a drag carries files, as opposed to text or a link: the zone lights up for files only.
 *
 * The zone's drag handlers and the window's guard against a drop that opens the file call it on every drag event. A
 * browser lists `Files` among the types of a drag that carries files from the desktop, and no drag event can read the
 * files themselves before the drop.
 *
 * @param data - The drag event's `dataTransfer`, or `null` for an event that has none.
 * @returns Whether the drag carries files.
 *
 * @example
 * ```ts
 * isFileDrag(event.dataTransfer) // => true while a file from the desktop is over the page
 * ```
 */
export function isFileDrag(data: DataTransfer | null): boolean {
  return data !== null && Array.from(data.types).includes('Files')
}

/**
 * Takes the files out of a drop or a paste.
 *
 * The browser's `files` list holds every file of a drop and of a paste of files; a pasted image may come as an item
 * only, so the items are read when the list is empty.
 *
 * The zone's drop handler and the paste listener call it.
 *
 * @param data - The event's `dataTransfer` (a drop) or `clipboardData` (a paste), or `null` for an event with none.
 * @returns The files, none when the event holds text only.
 *
 * @example
 * ```ts
 * filesOf(event.clipboardData).map((file) => file.name) // => ['image.png'] after a screenshot is pasted
 * ```
 */
export function filesOf(data: DataTransfer | null): File[] {
  // An event without a data carrier holds no file
  if (data === null) {
    return []
  }
  // The list is the browser's own order, and holds each file once
  if (data.files.length > 0) {
    return Array.from(data.files)
  }
  return Array.from(data.items).flatMap((item) => {
    // Text and links are items too: only a file is wanted
    if (item.kind !== 'file') {
      return []
    }
    const file = item.getAsFile()
    return file === null ? [] : [file]
  })
}

/**
 * Reduces a file to the three facts the list keeps. The specimen sends nothing, so it keeps no file.
 *
 * @param file - A file from the picker, a drop or a paste.
 * @returns Its name (a stand-in when the browser gives none), its size in bytes and its MIME type.
 *
 * @example
 * ```ts
 * factsOf(new File(['abc'], 'notes.txt', { type: 'text/plain' })) // => { name: 'notes.txt', size: 3, type: 'text/plain' }
 * ```
 */
export function factsOf(file: File): FileFacts {
  return {
    name: file.name === '' ? UNNAMED_FILE : file.name,
    size: file.size,
    type: file.type,
  }
}
