/**
 * The two small drawings of components/motion/motion.css (24 Dec 2026).
 * BYTE-IDENTICAL in makemycv-app and makemycv-site: change both together.
 * Both are decoration: the words beside them say the same.
 */
const Arrow = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" focusable="false">
    <path d="M4 12h15M13 6l6 6-6 6" />
  </svg>
);

/** The arrow of a main button. The second one waits outside its small window until the button is pointed at. */
export function Relay() {
  return (
    <span className="mi-relay" aria-hidden="true">
      <Arrow />
      <Arrow />
    </span>
  );
}

/** Drawn only after a server, or the clipboard, has said yes. Never on a press alone. */
export function SentTick() {
  return (
    <svg className="mi-tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path pathLength="1" d="M5 12.5l4.6 4.6L19.5 7" />
    </svg>
  );
}
