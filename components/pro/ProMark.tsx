import s from "./pro.module.css";

/**
 * The sign of MakeMyCV Pro (23 Dec 2026, byte-identical in both repos): one
 * gold thread from a word to a line. The same thread, large, is the picture
 * on /pro and on the home page. Decoration: the word "Pro" is always beside it.
 */
export function ProMark({ className = "" }: { className?: string }) {
  return (
    <svg className={`${s.markIcon} ${className}`} viewBox="0 0 24 16" aria-hidden="true" focusable="false">
      <path d="M4 4 C13 4 9 12 16 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="3.4" cy="4" r="2.4" fill="currentColor" />
      <path d="M16 12 H22.4" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  );
}
