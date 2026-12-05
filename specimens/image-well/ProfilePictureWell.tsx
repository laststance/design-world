import { useEffect, useId, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/popup-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'

import { WAY_HEADING_CLASS, WAY_LIST_CLASS } from './class-names.ts'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'
import { PictureWell } from './PictureWell.tsx'
import { makeSamplePicture } from './sample-picture.ts'
import { useWellIntake } from './use-well-intake.ts'
import { initialWellState, wellReducer } from './well-model.ts'
import { WellButtons } from './WellButtons.tsx'
import { WellNotes } from './WellNotes.tsx'

/** The number of the sample picture the well starts with: the sample button draws the ones after it. */
const FIRST_SAMPLE = 1

/**
 * Image well, Profile picture: a made-up account page whose picture is an image well, the square that shows the current
 * picture and is also the place the next one is put. A file dragged onto it, an image pasted with Ctrl or Cmd and V, or
 * a file chosen with the picker (Enter or Space on the well) replaces the picture; Delete takes it away. A file that is
 * no PNG, JPEG, WebP or GIF, or is over two megabytes, is turned away in words and the picture stays. Pictures are read
 * on this device and nothing is uploaded; the sample pictures are drawn by the page.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `image-well--profile-picture`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the well, its buttons, the status line and the key of states.
 *
 * @example
 * ```tsx
 * <ProfilePictureWell />
 * ```
 */
export default function ProfilePictureWell(): ReactElement {
  const [state, dispatch] = useReducer(wellReducer, FIRST_SAMPLE, (first) =>
    initialWellState(makeSamplePicture(first)),
  )
  const handlers = useWellIntake(dispatch)
  const inputRef = useRef<HTMLInputElement>(null)
  const nextSample = useRef(FIRST_SAMPLE + 1)
  const waysId = useId()
  const refusalId = useId()
  const { picture, intake } = state

  useEffect(() => {
    const url = picture?.url ?? ''
    // A picture read from a file lives at a blob address that is given back when the picture goes
    return (): void => {
      URL.revokeObjectURL(url)
    }
  }, [picture?.url])

  return (
    <AppScreen>
      <PopupDemoPage
        lead="Give the account a picture: drop an image on the well, paste one, or press Enter on the well to choose a file. Nothing is uploaded."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Profile picture"
      >
        <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-start">
          <div className="flex flex-col gap-3">
            <PictureWell
              describedBy={
                intake.kind === 'refused' ? `${waysId} ${refusalId}` : waysId
              }
              dispatch={dispatch}
              handlers={handlers}
              inputRef={inputRef}
              state={state}
            />
            <WellNotes
              intake={intake}
              picture={picture}
              refusalId={refusalId}
            />
          </div>
          <div className="flex flex-col gap-4">
            <WellButtons
              hasPicture={picture !== null}
              onChoose={() => {
                inputRef.current?.click()
              }}
              onRemove={() => {
                dispatch({ type: 'remove' })
              }}
              onSample={() => {
                dispatch({
                  type: 'loaded',
                  picture: makeSamplePicture(nextSample.current),
                })
                nextSample.current += 1
              }}
            />
            <h2 className={WAY_HEADING_CLASS}>
              Three ways to give the well a picture
            </h2>
            <ul className={WAY_LIST_CLASS} id={waysId}>
              <li>Drag an image from your files onto the well.</li>
              <li>Press Ctrl or Cmd with V to paste an image you copied.</li>
              <li>
                Press Enter or Space on the well to choose a file; Delete
                removes the picture.
              </li>
            </ul>
          </div>
        </div>
        <p className={STATUS_LINE_CLASS} role="status">
          <span className={STATUS_LABEL_CLASS}>Last action: </span>
          {state.message}
        </p>
      </PopupDemoPage>
    </AppScreen>
  )
}
