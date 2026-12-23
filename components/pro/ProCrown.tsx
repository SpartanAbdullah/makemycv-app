/**
 * The crown of a MakeMyCV Pro member (23 Dec 2026, owner's brief;
 * byte-identical in both repos): three points and a base, one shape, drawn on
 * a 16px grid so it is still a crown at 16px. Filled for a member with
 * credits, an outline for a member who has used them. It is only ever drawn
 * for somebody the server says has bought a pack, and it is decoration: the
 * words beside it say the same.
 */
const SHAPE = "M2.2 4.6 5.1 7.4 8 2.8l2.9 4.6 2.9-2.8-1.1 8.2H3.3Z";

export function ProCrown({ outline = false, size = 16, className }: { outline?: boolean; size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" focusable="false" data-crown={outline ? "outline" : "full"}>
      <path d={SHAPE} fill={outline ? "none" : "currentColor"} stroke="currentColor" strokeWidth={outline ? 1.4 : 1} strokeLinejoin="round" />
    </svg>
  );
}
