/**
 * The style of the pinned bar specimen: the cursor of the prompt blinks once the upgrade is done. It stands under
 * `prefers-reduced-motion: no-preference`; for a reader who asked for less motion the block stays lit.
 */
export const PINNED_BAR_STYLES = `@media (prefers-reduced-motion: no-preference) {
  @keyframes pb-blink {
    0%,
    49.99% {
      opacity: 1;
    }
    50%,
    100% {
      opacity: 0;
    }
  }
  .pb-cursor {
    animation: pb-blink 1s steps(1, end) infinite;
  }
}
`
