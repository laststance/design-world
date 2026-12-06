import { useEffect, useReducer, useRef } from 'react'
import type { ChangeEvent, ReactElement } from 'react'
import { flushSync } from 'react-dom'

import { AppScreen } from '../shared/AppScreen.tsx'

import { DropZone } from './DropZone.tsx'
import { factsOf } from './file-intake.ts'
import { StateKey } from './StateKey.tsx'
import { focusAfterRemoval } from './upload-dom.ts'
import {
  PHASE_NAMES,
  TICK_MS,
  initialUploadState,
  isFull,
  neighbourOf,
  phaseOf,
  uploadReducer,
} from './upload-model.ts'
import { UploadHeader } from './UploadHeader.tsx'
import { UploadList } from './UploadList.tsx'
import { useFileIntake } from './use-file-intake.ts'

/**
 * File upload, Drop and paste: a zone in a fake application that takes files three ways. The Choose files control is
 * a real file input with a label, so a keyboard and a screen reader reach it; the zone takes files dragged from the
 * desktop and lights up under them; and a paste (Ctrl+V or Command+V) anywhere on the page adds the files or the image
 * on the clipboard. Each file is listed with its name, size and type and a Remove button named after it, and a fake
 * upload runs in memory with progress, done and error states. A file that is too big, or of a type the form does not
 * take, is refused with the reason said in words. A live region says each add, refusal, removal and finished upload, and
 * a key under the list names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `file-upload--drop-and-paste`.
 * The state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its zone, its list and its key.
 *
 * @example
 * ```tsx
 * <DropAndPaste />
 * ```
 */
export default function DropAndPaste(): ReactElement {
  const [state, dispatch] = useReducer(
    uploadReducer,
    undefined,
    initialUploadState,
  )
  const rootRef = useRef<HTMLDivElement>(null)
  const zoneHandlers = useFileIntake(dispatch, isFull(state))
  const hasUploading = state.items.some((item) => item.status === 'uploading')

  // The fake uploads move on a tick while one is on its way, and the timer stops when none is
  useEffect(() => {
    // With no upload on its way there is no timer to start
    if (!hasUploading) {
      return undefined
    }
    const timer = setInterval(() => {
      dispatch({ type: 'tick' })
    }, TICK_MS)
    return (): void => {
      clearInterval(timer)
    }
  }, [hasUploading])

  const choose = (event: ChangeEvent<HTMLInputElement>): void => {
    // The facts are read before the input is emptied, because its list of files empties with it
    const files = Array.from(event.currentTarget.files ?? []).map(factsOf)
    // An input that forgets its choice lets the same file be chosen again
    event.currentTarget.value = ''
    dispatch({ type: 'add', source: 'choose', files })
  }

  const remove = (id: string): void => {
    const neighbourId = neighbourOf(state.items, id)
    // The row is gone from the page before focus goes to the row that took its place
    flushSync(() => {
      dispatch({ type: 'remove', id })
    })
    focusAfterRemoval(rootRef.current, neighbourId)
  }

  return (
    <AppScreen>
      {/* `relative`: the hidden words of the rows (`sr-only` is absolute) lie against this box inside the scrolling area, not against the page, whose height they would grow past the window */}
      <div
        className="relative flex flex-col gap-5 px-4 py-5 md:px-6"
        ref={rootRef}
      >
        <UploadHeader
          message={state.message}
          phaseName={PHASE_NAMES[phaseOf(state)]}
        />
        <DropZone
          handlers={zoneHandlers}
          onChoose={choose}
          phase={phaseOf(state)}
        />
        <UploadList items={state.items} onRemove={remove} />
        <StateKey />
      </div>
    </AppScreen>
  )
}
