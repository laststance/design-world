import { Accordion as BaseAccordion } from '@base-ui/react/accordion'
import { useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { ChevronDownIcon } from '../shared/popup-icons.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'
import { holdInPlace } from '../summary-place.ts'

import {
  HELP_SECTIONS,
  STARTING_OPEN,
  headerReportOf,
  openValuesAfterSwitch,
  summaryOf,
} from './accordion-model.ts'
import type { AccordionMode } from './accordion-model.ts'
import {
  ACCORDION_CLASS,
  CHEVRON_CLASS,
  HEADER_CLASS,
  PANEL_BODY_CLASS,
  PANEL_CLASS,
  PANEL_SUBJECT,
  REPORT_LIST_CLASS,
  REPORT_VALUE_CLASS,
  SUMMARY_CLASS,
  TRIGGER_CLASS,
} from './class-names.ts'
import { StateKey } from './StateKey.tsx'

/** The two ways the list can hold its panels, as the radio row offers them. */
const MODE_CHOICES: readonly {
  readonly value: AccordionMode
  readonly label: string
}[] = [
  { value: 'one', label: 'One at a time' },
  { value: 'several', label: 'Several at once' },
]

/**
 * Accordion: a made-up help list of four headers, each one a button in a heading that shows or hides its own panel. A
 * switch chooses whether one panel or several may stand open, and a report under the list says what each header's
 * button tells assistive technology. One header is switched off. A key under the report names the six states. A press
 * on a header keeps it under the pointer while a panel above it folds (issue #657: Returns went 88px up as Delivery
 * times closed).
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `accordion--help-list`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with the accordion, its report and its key.
 *
 * @example
 * ```tsx
 * <Accordion />
 * ```
 */
export default function Accordion(): ReactElement {
  const [mode, setMode] = useState<AccordionMode>('one')
  const [openValues, setOpenValues] = useState<string[]>([...STARTING_OPEN])

  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
        <header className="flex flex-col gap-1" data-specimen-head="">
          <h1 className="text-xl font-semibold text-neutral-50">Accordion</h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            A stack of headings that each show or hide their own section. Press
            a header, or Tab to it and press Enter or Space. One at a time, the
            header you press stays where it is: the page follows it while the
            open section above it folds.
          </p>
        </header>
        <RadioRow
          choices={MODE_CHOICES}
          label="Panels open"
          onChange={(nextMode) => {
            setMode(nextMode)
            setOpenValues((current) => openValuesAfterSwitch(current, nextMode))
          }}
          value={mode}
        />
        <p aria-live="polite" className={SUMMARY_CLASS} role="status">
          {summaryOf(openValues)}
        </p>
        <BaseAccordion.Root
          className={ACCORDION_CLASS}
          multiple={mode === 'several'}
          onValueChange={(nextValues) => {
            setOpenValues(nextValues)
          }}
          value={openValues}
        >
          {HELP_SECTIONS.map((section) => (
            <BaseAccordion.Item
              disabled={section.isDisabled}
              key={section.value}
              value={section.value}
            >
              <BaseAccordion.Header className={HEADER_CLASS} render={<h2 />}>
                <BaseAccordion.Trigger
                  className={TRIGGER_CLASS}
                  // One at a time, the open section above folds as this one opens: the header stays under the pointer
                  onClick={(event) => {
                    holdInPlace(event.currentTarget)
                  }}
                >
                  {section.title}
                  <ChevronDownIcon className={`size-4 ${CHEVRON_CLASS}`} />
                </BaseAccordion.Trigger>
              </BaseAccordion.Header>
              <BaseAccordion.Panel className={PANEL_CLASS} {...PANEL_SUBJECT}>
                <p className={PANEL_BODY_CLASS}>{section.body}</p>
              </BaseAccordion.Panel>
            </BaseAccordion.Item>
          ))}
        </BaseAccordion.Root>
        <section aria-labelledby="report-heading">
          <h2
            className="mb-2 text-base font-semibold text-neutral-50"
            id="report-heading"
          >
            What each header says
          </h2>
          <dl className={REPORT_LIST_CLASS}>
            {HELP_SECTIONS.map((section) => {
              const report = headerReportOf(section, openValues)
              return (
                <div className="contents" key={section.value}>
                  <dt className="text-neutral-300">{report.title}</dt>
                  <dd className={REPORT_VALUE_CLASS}>
                    {report.expandedValue === 'disabled'
                      ? 'switched off'
                      : `aria-expanded="${report.expandedValue}"`}
                  </dd>
                </div>
              )
            })}
          </dl>
        </section>
        <StateKey />
      </div>
    </AppScreen>
  )
}
