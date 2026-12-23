import { ProPill } from "./ProPill";

/**
 * MakeMyCV Pro in the headers of the tools and the ATS checker (22 Dec 2026;
 * a pill since 23 Dec 2026): the way to /pro, on a phone too. The builder's
 * top bar has none: the owner's rule is that the builder says one thing about
 * Pro, on the Review step. A plain link: no balance, no price, no credits
 * code. `compact` is for a header with no room (the three tools). The tools
 * also open it in a new tab, because what was typed or written on them is
 * only in memory.
 */
export function ProNavLink({ onDark = false, compact = false, newTab }: { onDark?: boolean; compact?: boolean; newTab?: boolean }) {
  return <ProPill surface="nav" onDark={onDark} newTab={newTab} line={compact ? undefined : onDark ? "roomy" : "wide"} />;
}
