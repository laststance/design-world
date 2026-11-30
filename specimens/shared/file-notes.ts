import { useState } from 'react'

import type { SampleFile } from './sample-files.ts'

/** What the reader has written about the sample files, and how to write it. */
export interface FileNotes {
  /** Gives the note on a file, empty until the reader writes one. */
  readonly noteOn: (file: Pick<SampleFile, 'id'>) => string
  /** Replaces the note on a file. */
  readonly writeNote: (file: Pick<SampleFile, 'id'>, note: string) => void
}

/**
 * Holds the reader's notes, one per file, so that a note stays with the file it was written on: the panel that shows
 * it stays mounted while the reader goes from file to file, and is taken down and built again when they close it.
 *
 * The Overlay, Push and Inline specimens call it when they render.
 *
 * @returns The notes.
 *
 * @example
 * ```tsx
 * const notes = useFileNotes()
 * <textarea onChange={(event) => notes.writeNote(file, event.target.value)} value={notes.noteOn(file)} />
 * ```
 */
export function useFileNotes(): FileNotes {
  const [notes, setNotes] = useState<ReadonlyMap<string, string>>(new Map())
  return {
    noteOn: ({ id }) => notes.get(id) ?? '',
    writeNote: ({ id }, note): void => {
      setNotes((current) => new Map(current).set(id, note))
    },
  }
}
