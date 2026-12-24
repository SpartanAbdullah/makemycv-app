import { PRO_LINKS, PRO_OPEN } from "@/lib/config/proState";
import { PRO_SOON_LABEL } from "@/lib/pro/words";
import { PRO_MOMENT_SOON, PRO_MOMENTS, type ProMomentCopy, type ProMomentId } from "@/lib/pro/moments";
import type { ProThreadId } from "@/lib/pro/threads";
import type { ProSurface } from "@/lib/pro/track";
import { ProLink } from "./ProLink";
import { ProName } from "./ProName";
import { ProSeen } from "./ProSeen";
import { ProThreadLine } from "./ProThreadLine";
import s from "./pro.module.css";

/**
 * MakeMyCV Pro outside the /pro page (byte-identical in both repos). A part of
 * the page: it never opens by itself, never covers anything and never stands
 * before a download. No price and no credits code: the words are in
 * lib/pro/moments.ts.
 *
 *   card   the words, and the gold thread beside them on navy
 *   quiet  the same on paper, for the builder's Review step
 *   row    one line of text and a link (the card after a download)
 *
 * It follows the width of its own box, not of the window. `thread` picks a
 * nearer example than the moment's own (a role page). `newTab` where the page
 * holds work only in memory (see ProLink).
 */
export function ProCard({
  id,
  variant = "card",
  thread,
  newTab,
  onClick,
}: {
  id: ProMomentId;
  variant?: "card" | "quiet" | "row";
  thread?: ProThreadId;
  newTab?: boolean;
  onClick?: () => void;
}) {
  const copy: ProMomentCopy = PRO_MOMENTS[id];
  const surface = (copy.surface ?? id) as ProSurface;
  const link = (className: string, kind: "button" | "text") => (
    <ProLink href={PRO_LINKS[copy.go]} surface={surface} className={className} newTab={newTab} onClick={onClick} arrow={kind === "button"} pen={kind === "text"}>
      {copy.cta === "MakeMyCV Pro" ? <ProName /> : copy.cta}
    </ProLink>
  );
  if (variant === "row") {
    return (
      <p className={s.row} data-pro-card={surface}>
        <ProSeen surface={surface} />
        {copy.title} {copy.body} {link(s.rowLink, "text")}
      </p>
    );
  }
  return (
    <aside className={variant === "quiet" ? `${s.card} ${s.cardQuiet}` : `${s.card} mi-trace mi-trace-hover`} data-pro-card={surface} aria-label="MakeMyCV Pro">
      <ProSeen surface={surface} />
      <div className={s.cardIn}>
        <div className={s.cardWords}>
          <p className={s.cardBrand}>
            <ProName />
            {!PRO_OPEN && <span className={s.cardSoonTag}>{PRO_SOON_LABEL}</span>}
          </p>
          <p className={s.cardTitle}>{copy.title}</p>
          <p className={s.cardBody}>{copy.body}</p>
          {variant === "quiet" ? link(s.cardLink, "text") : link(s.cardButton, "button")}
          {!PRO_OPEN && variant === "card" && <p className={s.cardSoon}>{PRO_MOMENT_SOON}</p>}
        </div>
        <div className={s.cardProof}>
          <ProThreadLine id={thread ?? copy.thread} />
        </div>
      </div>
    </aside>
  );
}
