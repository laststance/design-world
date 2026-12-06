import type { ReactElement } from 'react'

/** What {@link UploadHeader} draws. */
interface UploadHeaderProps {
  /** The name of the zone's state: Empty, Rest, Drag over, Uploading or Disabled. */
  readonly phaseName: string
  /** The sentence the live region says: what the last add, refusal, removal or finished upload did. */
  readonly message: string
}

/**
 * The top of the specimen: its title, a sentence that says nothing is sent, and a status panel with the name of the
 * zone's state and the live region that says each add, refusal, removal and finished upload in words. The panel keeps
 * room for a long sentence, so that one that wraps does not push the zone away from a pointer that is about to drop.
 *
 * The specimen draws it above the zone.
 *
 * @param props - The state's name and the message of the live region.
 * @returns The header and the status panel.
 *
 * @example
 * ```tsx
 * <UploadHeader message="Ready." phaseName="Empty" />
 * ```
 */
export function UploadHeader({
  phaseName,
  message,
}: UploadHeaderProps): ReactElement {
  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-neutral-50">
          Add files to the project
        </h1>
        <p data-specimen-intro className="text-sm text-neutral-300">
          Nothing is sent: each upload is a pretend one that runs in this page.
        </p>
      </header>
      <div className="min-h-28 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 sm:min-h-24">
        <p className="text-xs text-neutral-300">
          State:{' '}
          <strong
            className="font-semibold text-neutral-50"
            data-upload-phase=""
          >
            {phaseName}
          </strong>
        </p>
        <p className="mt-1 text-sm text-neutral-100" role="status">
          {message}
        </p>
      </div>
    </>
  )
}
