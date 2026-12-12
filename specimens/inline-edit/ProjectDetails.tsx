import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { GROUP_HEADING_CLASS } from '../shared/form-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'

import { ROWS_CLASS } from './class-names.ts'
import { InlineEditRow } from './InlineEditRow.tsx'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'

/** The rules of the project name: it cannot be empty, and it stays short enough for a title bar. */
const NAME_RULES = { isRequired: true, maxLength: 40, noun: 'project name' }

/** The rules of the note: it may be empty, and it stays to a line or two. */
const NOTE_RULES = { isRequired: false, maxLength: 80, noun: 'note' }

/**
 * Inline edit, Project details: a made-up regatta project with two values shown as text that each turn into an input
 * where they stand. The project name cannot be empty; the note can, and starts empty. A click, Enter or F2 opens the
 * input, Enter or Save keeps the change, Escape or Cancel throws it away, and leaving the input keeps it. A kept change
 * takes a moment to save, then shows a Saved mark. A line under each row says each step in words. Nothing is stored.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `inline-edit--project-details`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the two rows and the key of states.
 *
 * @example
 * ```tsx
 * <ProjectDetails />
 * ```
 */
export default function ProjectDetails(): ReactElement {
  return (
    <AppScreen>
      <PopupDemoPage
        lead="Click a value, or Tab to it and press Enter or F2. Try an empty name, Escape, and leaving the box. Nothing is stored."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Project details"
      >
        <h2 className={GROUP_HEADING_CLASS}>Harbour Cup regatta</h2>
        <div className={ROWS_CLASS}>
          <InlineEditRow
            emptyText="Add a project name"
            initialValue="Harbour Cup regatta"
            isStart
            label="Project name"
            rules={NAME_RULES}
          />
          <InlineEditRow
            emptyText="Add a note"
            initialValue=""
            label="Note"
            rules={NOTE_RULES}
          />
        </div>
      </PopupDemoPage>
    </AppScreen>
  )
}
