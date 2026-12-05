import { Dialog } from '@base-ui/react/dialog'
import { useId, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { PANEL_TITLE_CLASS } from '../shared/class-names.ts'
import { RadioRow } from '../shared/RadioRow.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  BUTTON_CLASS,
  FIELD_CLASS,
  LABEL_CLASS,
  PANEL_BASE_CLASS,
  PANEL_EDGE_CLASS,
  SAVE_BUTTON_CLASS,
  SCRIM_CLASS,
  SIDE_FORM_CLASS,
} from './edges-class-names.ts'
import type { PanelEdge } from './edges-class-names.ts'
import { EdgesStateKey } from './EdgesStateKey.tsx'

/** How the details form is offered: in a panel that slides in, or kept open beside the page. */
type FormMode = 'drawer' | 'pinned'

/** The choices of the mode row. */
const MODE_CHOICES = [
  { value: 'drawer', label: 'Drawer' },
  { value: 'pinned', label: 'Persistent form' },
] as const satisfies readonly { value: FormMode; label: string }[]

/** The choices of the edge row. */
const EDGE_CHOICES = [
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
  { value: 'bottom', label: 'Bottom' },
] as const satisfies readonly { value: PanelEdge; label: string }[]

/** What {@link DetailsForm} draws. */
interface DetailsFormProps {
  /** The heading above the fields: the dialog's own title, or a plain heading beside the page. */
  readonly heading: ReactNode
  /** A control that closes the form's panel, or none for the persistent form. */
  readonly closeControl?: ReactNode
  /** The button that saves; a panel's one also closes the panel. */
  readonly saveButton: ReactNode
}

/**
 * The form both forms of the panel hold: a project's name and a note, with its heading, an optional Close and its Save.
 * The same fields stand in the drawer and beside the page, so the two modes differ only in how the panel is offered.
 *
 * Drawn by {@link Edges} for the drawer's popup and for the persistent column.
 *
 * @param props - The heading, the close control and the save button.
 * @returns The form's contents.
 *
 * @example
 * ```tsx
 * <DetailsForm heading={<h2>Project details</h2>} saveButton={<button type="button">Save</button>} />
 * ```
 */
function DetailsForm({
  heading,
  closeControl,
  saveButton,
}: DetailsFormProps): ReactElement {
  const fieldId = useId()
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        {heading}
        {closeControl}
      </div>
      <div>
        <label className={LABEL_CLASS} htmlFor={`${fieldId}-name`}>
          Project name
        </label>
        <input
          className={FIELD_CLASS}
          defaultValue="Harbour redesign"
          id={`${fieldId}-name`}
          type="text"
        />
      </div>
      <div>
        <label className={LABEL_CLASS} htmlFor={`${fieldId}-note`}>
          Note for the team
        </label>
        <textarea
          className={FIELD_CLASS}
          defaultValue="Keep the quiet palette."
          id={`${fieldId}-note`}
          rows={3}
        />
      </div>
      {saveButton}
    </>
  )
}

/**
 * Off canvas, Edges: a made-up studio page whose details form is offered in one of two ways. As a drawer it stays off
 * the canvas until Open the panel slides it in from the left, the right or the bottom over a scrim, with the page behind
 * it inert, focus inside, Escape, Close and the scrim closing it, and focus returning to the button that opened it. As
 * a persistent form it stands open beside the page, with no button and no scrim. A key under the page names each look.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `off-canvas--edges`.
 *
 * @param props - The state the specimen starts in: `open` draws the drawer open, `closed` draws it away.
 * @returns The fake application with its page, its two switches and its key.
 *
 * @example
 * ```tsx
 * <Edges initialState="closed" />
 * ```
 */
export default function Edges({ initialState }: SpecimenProps): ReactElement {
  const [mode, setMode] = useState<FormMode>('drawer')
  const [edge, setEdge] = useState<PanelEdge>('right')
  const isPinned = mode === 'pinned'
  return (
    <Dialog.Root defaultOpen={initialState === 'open'}>
      <AppScreen
        aside={
          isPinned ? (
            <aside aria-label="Project details" className={SIDE_FORM_CLASS}>
              <DetailsForm
                heading={<h2 className={PANEL_TITLE_CLASS}>Project details</h2>}
                saveButton={
                  <button className={SAVE_BUTTON_CLASS} type="button">
                    Save details
                  </button>
                }
              />
            </aside>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
          <h1 className="text-xl font-semibold text-neutral-50">
            Studio board
          </h1>
          <RadioRow
            choices={MODE_CHOICES}
            label="Mode"
            onChange={setMode}
            value={mode}
          />
          {isPinned ? null : (
            <>
              <RadioRow
                choices={EDGE_CHOICES}
                label="Edge"
                onChange={setEdge}
                value={edge}
              />
              <Dialog.Trigger
                className={`${BUTTON_CLASS} self-start`}
                data-specimen-start=""
              >
                Open the panel
              </Dialog.Trigger>
            </>
          )}
          <EdgesStateKey />
        </div>
      </AppScreen>
      <Dialog.Portal>
        <Dialog.Backdrop className={SCRIM_CLASS} />
        <Dialog.Popup
          className={`${PANEL_BASE_CLASS} ${PANEL_EDGE_CLASS[edge]}`}
          data-specimen-overlay=""
        >
          <DetailsForm
            closeControl={
              <Dialog.Close className={BUTTON_CLASS} data-specimen-start="">
                Close
              </Dialog.Close>
            }
            heading={
              <Dialog.Title className={PANEL_TITLE_CLASS}>
                Project details
              </Dialog.Title>
            }
            saveButton={
              <Dialog.Close className={SAVE_BUTTON_CLASS}>
                Save details
              </Dialog.Close>
            }
          />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
