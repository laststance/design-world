/**
 * The style of the working pill (Agent working pill): the orb that sends out a ripple and the dots that count up from none to three.
 * Everything that moves stands under `prefers-reduced-motion: no-preference`; a reader who asked for less motion sees
 * three still dots, a steady orb and plain grey words, which say the same.
 *
 * The band of light over the label is the shared {@link SHIMMER_STYLES}; the specimen puts both in one `<style>`.
 */
export const WORKING_PILL_STYLES = `.wp-orb {
  position: relative;
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 999px;
  background: radial-gradient(circle at 35% 30%, #fed7aa, #fb923c 55%, #ea580c);
  box-shadow: 0 0 16px 2px rgba(251, 146, 60, 0.5);
}
.wp-orb::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow: 0 0 0 0 rgba(251, 146, 60, 0.6);
  opacity: 0;
}
.wp-orb[data-phase='stopped'] {
  filter: grayscale(1) brightness(0.7);
  box-shadow: none;
}
.wp-dots {
  display: inline-block;
  width: 0.9em;
  text-align: left;
  vertical-align: top;
}
.wp-dots i {
  font-style: normal;
}
@media (prefers-reduced-motion: no-preference) {
  .wp-orb[data-moving='true']::after {
    animation: wp-ripple 2s ease-out infinite;
  }
  .wp-dots[data-moving='true'] i {
    animation: 1.2s steps(1, end) infinite;
  }
  .wp-dots[data-moving='true'] i:nth-child(1) {
    animation-name: wp-dot-1;
  }
  .wp-dots[data-moving='true'] i:nth-child(2) {
    animation-name: wp-dot-2;
  }
  .wp-dots[data-moving='true'] i:nth-child(3) {
    animation-name: wp-dot-3;
  }
  @keyframes wp-ripple {
    from {
      opacity: 0.8;
      transform: scale(1);
    }
    to {
      opacity: 0;
      transform: scale(1.6);
    }
  }
  @keyframes wp-dot-1 {
    0%,
    24.99% {
      opacity: 0;
    }
    25%,
    100% {
      opacity: 1;
    }
  }
  @keyframes wp-dot-2 {
    0%,
    49.99% {
      opacity: 0;
    }
    50%,
    100% {
      opacity: 1;
    }
  }
  @keyframes wp-dot-3 {
    0%,
    74.99% {
      opacity: 0;
    }
    75%,
    100% {
      opacity: 1;
    }
  }
}
`
