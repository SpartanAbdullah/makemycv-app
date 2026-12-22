import { PRO_LINKS, PRO_OPEN } from "@/lib/config/proState";
import { PRO_MOMENT_SOON, PRO_MOMENTS, type ProMomentId } from "@/lib/pro/moments";
import { ProLink } from "./ProLink";
import { ProSeen } from "./ProSeen";
import s from "./pro.module.css";

/**
 * The quiet MakeMyCV Pro card, outside the /pro page (byte-identical in both
 * repos). A line in the page: it never opens by itself, never covers anything
 * and never stands before a download. No price and no credits code: the words
 * are in lib/pro/moments.ts.
 *
 *   card   a small card with a gold edge
 *   row    one line of text and a link (the card after a download)
 *
 * `newTab` where the page holds work only in memory (see ProLink).
 */
export function ProCard({
  id,
  variant = "card",
  newTab,
  onClick,
}: {
  id: ProMomentId;
  variant?: "card" | "row";
  newTab?: boolean;
  onClick?: () => void;
}) {
  const copy = PRO_MOMENTS[id];
  const link = (
    <ProLink href={PRO_LINKS[copy.go]} surface={id} className={variant === "row" ? s.rowLink : s.cardLink} newTab={newTab} onClick={onClick}>
      {copy.cta}
    </ProLink>
  );
  if (variant === "row") {
    return (
      <p className={s.row} data-pro-card={id}>
        <ProSeen surface={id} />
        {copy.title} {copy.body} {link}
      </p>
    );
  }
  return (
    <aside className={s.card} data-pro-card={id} aria-label="MakeMyCV Pro">
      <ProSeen surface={id} />
      <p className={s.cardTitle}>{copy.title}</p>
      <p className={s.cardBody}>{copy.body}</p>
      {!PRO_OPEN && <p className={s.cardSoon}>{PRO_MOMENT_SOON}</p>}
      {link}
    </aside>
  );
}
