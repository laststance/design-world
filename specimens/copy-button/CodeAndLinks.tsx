import { Button } from '@base-ui/react/button'
import { Switch } from '@base-ui/react/switch'
import { useMemo, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'

import {
  CODE_BLOCK_CLASS,
  CODE_TEXT_CLASS,
  FIELD_ROW_CLASS,
  LINK_FIELD_CLASS,
  MAKE_CODE_CLASS,
  NOTE_CLASS,
  SECTION_HEADING_CLASS,
  SWITCH_CLASS,
  SWITCH_LABEL_CLASS,
  SWITCH_THUMB_CLASS,
  SWITCH_TRACK_CLASS,
} from './class-names.ts'
import { createClipboardWriter } from './clipboard.ts'
import type { ClipboardWriter } from './clipboard.ts'
import { CopyButton, CopyResultLine } from './CopyButton.tsx'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'
import { useCopyButton } from './use-copy-button.ts'

/** The made-up command the code block holds. */
const INSTALL_COMMAND = 'garden-cli grow --plot north-bed --seeds 12'

/** The made-up address the link field holds. `.example` is a name that no one can register. */
const INVITE_LINK = 'https://garden.example/join/k7d2-91fa'

/** The made-up code that "Make a code" puts in the field. */
const INVITE_CODE = 'SPR-4821'

/** What each section of the specimen takes: the writer of the clipboard, which the page may make refuse. */
interface SectionProps {
  /** Writes to the clipboard, or refuses while the page pretends the browser blocks it. */
  readonly write: ClipboardWriter
}

/**
 * The code block: a command in a quiet box with an icon-only copy button at its end. The button's name says what it
 * copies, its glyph turns into a tick, and the line under the box says the result in words.
 *
 * @param props - The writer of the clipboard.
 * @returns The section.
 */
function CommandSection({ write }: SectionProps): ReactElement {
  const codeRef = useRef<HTMLElement>(null)
  const { phase, press } = useCopyButton({
    text: INSTALL_COMMAND,
    write,
    selectTarget: codeRef,
  })
  return (
    <section aria-labelledby="command-heading" className="flex flex-col gap-2">
      <h2 className={SECTION_HEADING_CLASS} id="command-heading">
        Code block, icon-only button
      </h2>
      <div className={CODE_BLOCK_CLASS}>
        <code className={CODE_TEXT_CLASS} ref={codeRef}>
          {INSTALL_COMMAND}
        </code>
        <CopyButton
          isStart
          kind="icon"
          name="Copy install command"
          onPress={press}
          phase={phase}
        />
      </div>
      <CopyResultLine phase={phase} subject="install command" />
    </section>
  )
}

/**
 * The link field: a read-only field with a copy button that carries words beside it. The button keeps one width in
 * every phase, so that the field and the button do not move when the words change.
 *
 * @param props - The writer of the clipboard.
 * @returns The section.
 */
function LinkSection({ write }: SectionProps): ReactElement {
  const fieldRef = useRef<HTMLInputElement>(null)
  const { phase, press } = useCopyButton({
    text: INVITE_LINK,
    write,
    selectTarget: fieldRef,
  })
  return (
    <section aria-labelledby="link-heading" className="flex flex-col gap-2">
      <h2 className={SECTION_HEADING_CLASS} id="link-heading">
        Link field, button with words
      </h2>
      <div className={FIELD_ROW_CLASS}>
        <input
          aria-label="Invite link"
          className={LINK_FIELD_CLASS}
          readOnly
          ref={fieldRef}
          type="text"
          value={INVITE_LINK}
        />
        <CopyButton
          idleLabel="Copy invite link"
          kind="label"
          onPress={press}
          phase={phase}
        />
      </div>
      <CopyResultLine phase={phase} subject="invite link" />
    </section>
  )
}

/**
 * The code that does not exist yet: the field is empty and its copy button is disabled, with the words beside them
 * saying why. "Make a code" fills the field and turns the copy button on; pressing it again empties the field.
 *
 * @param props - The writer of the clipboard.
 * @returns The section.
 */
function CodeSection({ write }: SectionProps): ReactElement {
  const fieldRef = useRef<HTMLInputElement>(null)
  const [code, setCode] = useState('')
  const { phase, press } = useCopyButton({
    text: code,
    write,
    selectTarget: fieldRef,
  })
  return (
    <section aria-labelledby="code-heading" className="flex flex-col gap-2">
      <h2 className={SECTION_HEADING_CLASS} id="code-heading">
        Nothing to copy yet, disabled
      </h2>
      <div className={FIELD_ROW_CLASS}>
        <input
          aria-label="Invite code"
          className={LINK_FIELD_CLASS}
          placeholder="No invite code yet"
          readOnly
          ref={fieldRef}
          type="text"
          value={code}
        />
        <CopyButton
          idleLabel="Copy code"
          isDisabled={code === ''}
          kind="label"
          onPress={press}
          phase={phase}
        />
      </div>
      <div className={FIELD_ROW_CLASS}>
        <Button
          className={MAKE_CODE_CLASS}
          onClick={() => {
            // The same button makes the code and takes it away again
            setCode(code === '' ? INVITE_CODE : '')
          }}
        >
          {code === '' ? 'Make a code' : 'Clear the code'}
        </Button>
        <p className={NOTE_CLASS}>
          {code === ''
            ? 'Copy code is off until there is a code to copy.'
            : 'The code is ready to copy.'}
        </p>
      </div>
      <CopyResultLine phase={phase} subject="invite code" />
    </section>
  )
}

/** What {@link BlockedSwitch} draws. */
interface BlockedSwitchProps {
  /** Whether the page pretends that the browser blocks the clipboard. */
  readonly isBlocked: boolean
  /** Called with the new answer when the reader flips the switch. */
  readonly onBlockedChange: (isBlocked: boolean) => void
}

/**
 * The switch that makes every copy refuse, so that a reader can see the failed state without changing a browser
 * permission. It is Base UI's Switch, named by its words, and 44 px tall.
 *
 * @param props - Whether it is on, and what to do when it changes.
 * @returns The switch with its words.
 */
function BlockedSwitch({
  isBlocked,
  onBlockedChange,
}: BlockedSwitchProps): ReactElement {
  return (
    <label className={SWITCH_LABEL_CLASS}>
      <Switch.Root
        checked={isBlocked}
        className={SWITCH_CLASS}
        onCheckedChange={onBlockedChange}
      >
        <span className={SWITCH_TRACK_CLASS}>
          <Switch.Thumb className={SWITCH_THUMB_CLASS} />
        </span>
      </Switch.Root>
      Pretend the browser blocks the clipboard
    </label>
  )
}

/**
 * Copy button, Copy an install command and a link: three made-up values to copy. A code block with an icon-only button,
 * a link field with a button that has words, and an empty code field whose button is off until a code is made. Each
 * press shows copying, then Copied for two seconds in a polite live region, or Copy failed with the text selected when
 * the clipboard refuses; the switch at the top makes every copy refuse. The values are made up, and a press does put
 * them on your clipboard.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `copy-button--code-and-links`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the switch, the three sections and the key of states.
 *
 * @example
 * ```tsx
 * <CodeAndLinks />
 * ```
 */
export default function CodeAndLinks(): ReactElement {
  const [isBlocked, setIsBlocked] = useState(false)
  // A new writer each time the switch flips, so that a press reads the answer of the moment
  const write = useMemo(
    () => createClipboardWriter({ isBlocked, clipboard: navigator.clipboard }),
    [isBlocked],
  )
  return (
    <AppScreen>
      <PopupDemoPage
        hideHeadWhenFramed
        lead="Press a copy button: it shows copying, then Copied, and a line under it says so. Switch on the block to see a refusal, which selects the text so that you can copy it by hand."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Copy button"
      >
        <BlockedSwitch isBlocked={isBlocked} onBlockedChange={setIsBlocked} />
        <CommandSection write={write} />
        <LinkSection write={write} />
        <CodeSection write={write} />
      </PopupDemoPage>
    </AppScreen>
  )
}
