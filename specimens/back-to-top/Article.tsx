import { useRef, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { prefersReducedMotion } from '../shared/reduced-motion-query.ts'

import {
  ARTICLE_PARAGRAPHS,
  ARTICLE_TITLE,
  isButtonShown,
} from './back-to-top-model.ts'
import { BackToTopButton, ENTRANCE_KEYFRAMES } from './BackToTopButton.tsx'
import {
  FRAME_CLASS,
  LIVE_CLASS,
  PAGE_CLASS,
  PARAGRAPH_CLASS,
  SCROLLER_CLASS,
  TITLE_CLASS,
} from './class-names.ts'
import { StateKey } from './StateKey.tsx'

/**
 * Back to top, Article: a made-up article in a box that scrolls. After one screen of scrolling, which is the height of
 * the box, a round "Back to top" button appears in the box's bottom right corner and stays there while the text moves
 * under it. Pressing it, by mouse, finger or keyboard, moves focus to the article's title and scrolls the box to its
 * start, smoothly unless the reader asked for reduced motion. The button is not on the page while it is not shown, so Tab
 * never lands on a button nobody can see, and the end of the article has room under its last line for the button.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `back-to-top--article`. The state a
 * specimen starts in makes no difference to the article, so it takes no props.
 *
 * @returns The page with the article, the button and the key of the states.
 *
 * @example
 * ```tsx
 * <Article />
 * ```
 */
export default function Article(): ReactElement {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [isShown, setIsShown] = useState(false)

  const goToTop = (): void => {
    // Focus goes to the start of the article first, because the button is about to leave the page and take focus with it
    titleRef.current?.focus({ preventScroll: true })
    scrollerRef.current?.scrollTo({
      top: 0,
      behavior: prefersReducedMotion() ? 'instant' : 'smooth',
    })
  }

  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <style>{ENTRANCE_KEYFRAMES}</style>
        <header className={LIVE_CLASS} data-specimen-head="">
          <h1 className="text-xl font-semibold text-neutral-50">Back to top</h1>
          <p data-specimen-intro className="mt-1 text-sm text-neutral-300">
            Scroll the article. After one screen of it, a button appears in the
            corner that takes you back to the start.
          </p>
        </header>
        <section
          aria-label="The article"
          className={`${LIVE_CLASS} flex flex-col gap-3`}
        >
          <div
            className={FRAME_CLASS}
            data-back-to-top={isShown ? 'shown' : 'hidden'}
          >
            <div
              aria-label="Article, scrollable"
              className={SCROLLER_CLASS}
              data-specimen-start=""
              onScroll={(event) => {
                const { scrollTop, clientHeight } = event.currentTarget
                setIsShown(isButtonShown(scrollTop, clientHeight))
              }}
              ref={scrollerRef}
              role="region"
              tabIndex={0}
            >
              <article>
                <h2 className={TITLE_CLASS} ref={titleRef} tabIndex={-1}>
                  {ARTICLE_TITLE}
                </h2>
                {ARTICLE_PARAGRAPHS.map((paragraph) => (
                  <p className={PARAGRAPH_CLASS} key={paragraph}>
                    {paragraph}
                  </p>
                ))}
              </article>
            </div>
            {isShown ? <BackToTopButton onPress={goToTop} /> : null}
          </div>
        </section>
        <StateKey />
      </div>
    </AppScreen>
  )
}
