import { PRO_LINKS } from "@/lib/config/proState";
import { NO_MEMBER, type Member } from "@/lib/pro/member";
import { PRO_NAV_LINE } from "@/lib/pro/words";
import type { ProSurface } from "@/lib/pro/track";
import { ProCrown } from "./ProCrown";
import { ProLink } from "./ProLink";
import s from "./pro.module.css";

/**
 * MakeMyCV Pro in a menu or a header (23 Dec 2026, byte-identical in both
 * repos). One pill, three looks, and each leads somewhere else:
 *
 *   everybody    navy, PRO in gold                 /pro
 *   a member     gold, PRO in navy and a crown     their dashboard
 *   used up      navy, an outlined crown, "Top up" the credits page
 *
 * GOLD MEANS A MEMBER, so nobody else is given a gold pill, on a dark header
 * either. `member` comes from the server (useProMember) and is "none" until it
 * has answered: a crown is never drawn first and taken away after.
 *
 *   line       "always" also says what Pro does; "wide" says it from 1280px;
 *              "roomy" from 640px; left out, the pill reads "Pro" and the rest is read out
 *   onDark     a dark header: the focus ring is light
 *   crownOnly  the builder and the ATS checker: the crown and nothing about
 *              credits, in the words read out and the tooltip too
 *   crownAlone where there is no room for words beside a member's crown:
 *              "always" (the builder's bar), or "narrow", below 360px
 *
 * A member's press is not a press on the campaign: it sends no event.
 */
export function ProPill({
  surface,
  line,
  onDark = false,
  newTab,
  onClick,
  current = false,
  member = NO_MEMBER,
  crownOnly = false,
  crownAlone,
}: {
  surface: ProSurface;
  line?: "always" | "wide" | "roomy";
  onDark?: boolean;
  newTab?: boolean;
  onClick?: () => void;
  current?: boolean;
  member?: Member;
  crownOnly?: boolean;
  crownAlone?: "always" | "narrow";
}) {
  const hit = onDark ? `${s.pillHit} ${s.pillHitDark}` : s.pillHit;
  const lineClass = line === "always" ? s.pillLine : line ? `${s.pillLine} ${line === "wide" ? s.pillWide : s.pillRoomy}` : null;

  if (member.state === "none") {
    return (
      <ProLink href={PRO_LINKS.pro} surface={surface} newTab={newTab} onClick={onClick} className={hit} aria-current={current ? "page" : undefined}>
        <span className={s.pill}>
          <span className={s.srOnly}>MakeMyCV </span>
          <b>Pro</b>
          <span className={lineClass ?? s.srOnly}>
            <span className={s.srOnly}>: </span>
            {PRO_NAV_LINE}
          </span>
        </span>
      </ProLink>
    );
  }

  const active = member.state === "active";
  const credits = `${member.credits.toLocaleString("en-US")} ${member.credits === 1 ? "credit" : "credits"}`;
  // One sentence for a screen reader; what is drawn is a shorter form of it and is hidden from one.
  const said = active
    ? `MakeMyCV Pro member${crownOnly ? "" : `, ${credits}`}: open my dashboard`
    : crownOnly
      ? "MakeMyCV Pro member: open the packs"
      : "MakeMyCV Pro: top up. You are a member and have no credits left";
  // Where nothing is said about credits, it says where the crown leads: that is not to be seen from the crown.
  const tip = crownOnly ? said : active ? `Pro member: ${credits}` : "Pro member: no credits left";
  return (
    <ProLink
      href={active ? PRO_LINKS.dashboard : PRO_LINKS.topUp}
      surface={surface}
      newTab={newTab}
      onClick={onClick}
      className={hit}
      counted={false}
      member={member.state}
      title={tip}
    >
      <span className={s.srOnly}>{said}</span>
      <span aria-hidden="true" className={`${s.pill} ${s.pillMember} ${active ? s.pillGold : ""} ${crownAlone === "always" ? s.pillAlone : crownAlone === "narrow" ? s.pillAloneNarrow : ""}`}>
        <ProCrown outline={!active} />
        {active || crownOnly ? (
          <>
            <b>Pro</b>
            {lineClass && <span className={lineClass}>Member</span>}
          </>
        ) : (
          <>
            <b className={line === "always" ? undefined : line ? `${s.pillProSwap} ${s.pillProWide}` : s.pillProSwap}>Pro</b>
            <span className={line === "always" ? s.pillTopUp : `${s.pillTopUp} ${s.pillTopUpSwap}`}>Top up</span>
          </>
        )}
      </span>
    </ProLink>
  );
}
