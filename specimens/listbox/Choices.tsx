import { useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { KeyList } from '../shared/KeyList.tsx'
import type { ListboxState } from '../shared/listbox-model.ts'
import { ListboxView } from '../shared/ListboxView.tsx'
import { OptionMark } from '../shared/OptionMark.tsx'
import {
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/popup-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'

import {
  FIRST_MESSAGE,
  INITIAL_SOUND_STATE,
  INITIAL_TOPIC_STATE,
  KEY_ROWS,
  SOUND_OPTIONS,
  soundMessage,
  TOPIC_OPTIONS,
  topicMessage,
} from './choices-model.ts'
import type { ChoiceOption } from './choices-model.ts'
import {
  GROUP_CLASS,
  GROUP_LABEL_CLASS,
  LIST_HEADING_CLASS,
  LISTBOX_CLASS,
  LISTS_ROW_CLASS,
  OPTION_CLASS,
  OPTION_DETAIL_CLASS,
} from './class-names.ts'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'

/**
 * Listbox, Choices: two always-open lists of options in the settings of a made-up app. Reminder sound is a list of one
 * choice where moving the focus chooses; Notify me about is a list of several choices in two groups, where the focus
 * and the choice are apart. Both have one Tab stop, the arrows, Home, End and typed letters move the focus, a disabled
 * option takes the focus but not a choice, and the second list takes Space, Shift, Control+Shift and Control+A for
 * ranges. Nothing is saved: the status line says what changed.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `listbox--choices`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the two lists, the status line, the list of keys and the key of states.
 *
 * @example
 * ```tsx
 * <Choices />
 * ```
 */
export default function Choices(): ReactElement {
  const [sound, setSound] = useState<ListboxState>(INITIAL_SOUND_STATE)
  const [topics, setTopics] = useState<ListboxState>(INITIAL_TOPIC_STATE)
  const [message, setMessage] = useState(FIRST_MESSAGE)

  return (
    <AppScreen>
      <PopupDemoPage
        lead="Tab into a list, then use the arrow keys, Home, End or a letter. Nothing is saved: the line under the lists says what changed."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Settings: Plinthwren"
      >
        <div className={LISTS_ROW_CLASS}>
          <section>
            <h2 className={LIST_HEADING_CLASS}>Reminder sound</h2>
            <ListboxView<ChoiceOption>
              groupClassName={GROUP_CLASS}
              groupLabelClassName={GROUP_LABEL_CLASS}
              label="Reminder sound"
              listClassName={LISTBOX_CLASS}
              mode="follows-focus"
              onStateChange={(next) => {
                setSound(next)
                // Only a change of the choice is news: a move of the focus alone says nothing new
                if (next.selectedIds !== sound.selectedIds) {
                  setMessage(soundMessage(next))
                }
              }}
              optionClassName={OPTION_CLASS}
              options={SOUND_OPTIONS}
              renderOption={(option, flags) => (
                <>
                  <OptionMark isSelected={flags.isSelected} kind="check" />
                  {option.label}
                  {option.detail === undefined ? null : (
                    <span className={OPTION_DETAIL_CLASS}>{option.detail}</span>
                  )}
                </>
              )}
              state={sound}
            />
          </section>
          <section>
            <h2 className={LIST_HEADING_CLASS}>Notify me about</h2>
            <ListboxView<ChoiceOption>
              groupClassName={GROUP_CLASS}
              groupLabelClassName={GROUP_LABEL_CLASS}
              label="Notify me about"
              listClassName={LISTBOX_CLASS}
              mode="multiple"
              onStateChange={(next) => {
                setTopics(next)
                // Only a change of the choice is news: a move of the focus alone says nothing new
                if (next.selectedIds !== topics.selectedIds) {
                  setMessage(topicMessage(next))
                }
              }}
              optionClassName={OPTION_CLASS}
              options={TOPIC_OPTIONS}
              renderOption={(option, flags) => (
                <>
                  <OptionMark isSelected={flags.isSelected} kind="box" />
                  {option.label}
                  {option.detail === undefined ? null : (
                    <span className={OPTION_DETAIL_CLASS}>{option.detail}</span>
                  )}
                </>
              )}
              state={topics}
            />
          </section>
        </div>
        <p className={STATUS_LINE_CLASS} role="status">
          <span className={STATUS_LABEL_CLASS}>Last change: </span>
          {message}
        </p>
        <KeyList heading="Keys" rows={KEY_ROWS} />
      </PopupDemoPage>
    </AppScreen>
  )
}
