/**
 * The style of a label that is being worked on: a band of light that sweeps over grey words. The words stay real text,
 * only the paint moves. The working pill, the glyph status line and the take-over cues share it, so that the sweep runs
 * at one speed in all three.
 *
 * Put the rules in a `<style>` element of the specimen and give the words the class `status-shimmer`. The sweep runs
 * while the element says `data-moving="true"` and only where the reader allows motion; otherwise the words keep their
 * plain colour and read the same. A specimen sets `--shimmer-base` and `--shimmer-bright` on the words (or above them)
 * for a colour of its own: the base is the words' colour, the bright the colour of the band.
 */
export const SHIMMER_STYLES = `.status-shimmer {
  color: var(--shimmer-base, #94a3b8);
}
@media (prefers-reduced-motion: no-preference) {
  @supports ((-webkit-background-clip: text) or (background-clip: text)) {
    .status-shimmer[data-moving='true'] {
      color: transparent;
      background-image: linear-gradient(
        100deg,
        var(--shimmer-base, #94a3b8) 40%,
        var(--shimmer-bright, #ffffff) 50%,
        var(--shimmer-base, #94a3b8) 60%
      );
      background-size: 250% 100%;
      -webkit-background-clip: text;
      background-clip: text;
      animation: status-shimmer-sweep 1.6s linear infinite;
    }
  }
  @keyframes status-shimmer-sweep {
    from {
      background-position: 150% 0;
    }
    to {
      background-position: -50% 0;
    }
  }
}
`
