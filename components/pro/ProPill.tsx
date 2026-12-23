import { PRO_LINKS } from "@/lib/config/proState";
import { PRO_NAV_LINE } from "@/lib/pro/words";
import type { ProSurface } from "@/lib/pro/track";
import { ProLink } from "./ProLink";
import { ProMark } from "./ProMark";
import s from "./pro.module.css";

/**
 * The way to MakeMyCV Pro in a menu or a header (23 Dec 2026, byte-identical
 * in both repos): navy, gold, and the thread. A plain link to /pro. It holds
 * no balance, no price and no credits code, and it is not in the builder's
 * top bar: the builder says one thing about Pro, on the Review step.
 *
 *   line    "always" also says what Pro does; "wide" says it from 1280px;
 *           "roomy" from 640px; left out, the pill reads "Pro" and the rest is read out
 *   onDark  a gold pill, for a dark header
 */
export function ProPill({
  surface,
  line,
  onDark = false,
  newTab,
  onClick,
  current = false,
}: {
  surface: ProSurface;
  line?: "always" | "wide" | "roomy";
  onDark?: boolean;
  newTab?: boolean;
  onClick?: () => void;
  current?: boolean;
}) {
  return (
    <ProLink href={PRO_LINKS.pro} surface={surface} newTab={newTab} onClick={onClick} className={onDark ? `${s.pillHit} ${s.pillHitDark}` : s.pillHit} aria-current={current ? "page" : undefined}>
      <span className={`${s.pill} ${onDark ? s.pillGold : ""}`}>
        <ProMark />
        <span className={s.srOnly}>MakeMyCV </span>
        <b>Pro</b>
        <span className={line === "always" ? s.pillLine : line ? `${s.pillLine} ${line === "wide" ? s.pillWide : s.pillRoomy}` : s.srOnly}>
          <span className={s.srOnly}>: </span>
          {PRO_NAV_LINE}
        </span>
      </span>
    </ProLink>
  );
}
