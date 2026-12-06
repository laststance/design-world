/**
 * The style of the take-over specimen: the frame round the window, which glows while the assistant works, the caret of
 * the field and the choice between the hint that follows a mouse and the chip that a touch screen shows. Everything that
 * moves stands under `prefers-reduced-motion: no-preference`; for a reader who asked for less motion the frame is a
 * steady line and the caret stays lit.
 */
export const TAKEOVER_STYLES = `.tk-window {
  border: 2px solid rgba(148, 163, 184, 0.35);
  border-radius: 14px;
  background: #0b1220;
}
.tk-window[data-tone='agent'] {
  border-color: rgba(56, 189, 248, 0.8);
  box-shadow: 0 0 24px rgba(56, 189, 248, 0.3);
}
.tk-window[data-tone='held'] {
  border-style: dashed;
  border-color: rgba(251, 191, 36, 0.8);
}
.tk-window[data-tone='taken'] {
  border-color: rgba(52, 211, 153, 0.8);
  box-shadow: 0 0 20px rgba(52, 211, 153, 0.22);
}
.tk-window::after {
  content: '';
  pointer-events: none;
  position: absolute;
  inset: 0;
  border-radius: 12px;
  box-shadow: inset 0 0 40px rgba(56, 189, 248, 0.5);
  opacity: 0;
}
.tk-touch-hint {
  display: none;
}
@media (hover: none) {
  .tk-touch-hint {
    display: inline-flex;
  }
  .tk-follow-hint {
    display: none;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .tk-window[data-tone='agent']:not([data-still])::after {
    animation: tk-glow 2.2s ease-in-out infinite alternate;
  }
  .tk-caret {
    animation: tk-blink 1s steps(1, end) infinite;
  }
  @keyframes tk-glow {
    from {
      opacity: 0.1;
    }
    to {
      opacity: 0.7;
    }
  }
  @keyframes tk-blink {
    0%,
    49.99% {
      opacity: 1;
    }
    50%,
    100% {
      opacity: 0;
    }
  }
}
`
