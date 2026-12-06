/**
 * The style of the glyph status specimen: the glyph that breathes in place, in six steps. It stands under
 * `prefers-reduced-motion: no-preference`; for a reader who asked for less motion the glyph stands still at three
 * quarters of its size. The band of light over the label is the shared {@link SHIMMER_STYLES}; the specimen puts both in
 * one `<style>`.
 */
export const GLYPH_STATUS_STYLES = `.gs-glyph {
  color: var(--shimmer-base);
}
.gs-glyph g {
  transform-box: fill-box;
  transform-origin: center;
  transform: scale(0.75);
}
.gs-line {
  --shimmer-base: #818cf8;
  --shimmer-bright: #e0e7ff;
}
.gs-line[data-done='true'] {
  --shimmer-base: #6ee7b7;
}
@media (prefers-reduced-motion: no-preference) {
  .gs-glyph[data-moving='true'] g {
    animation: gs-breathe 1.2s steps(1, end) infinite;
  }
  @keyframes gs-breathe {
    0% {
      transform: scale(0.15);
    }
    16% {
      transform: scale(0.4);
    }
    33% {
      transform: scale(0.7);
    }
    50% {
      transform: scale(1);
    }
    66% {
      transform: scale(0.7);
    }
    83% {
      transform: scale(0.4);
    }
    100% {
      transform: scale(0.15);
    }
  }
}
`
