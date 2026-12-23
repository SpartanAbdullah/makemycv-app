"use client";

import type { ReactNode } from "react";
import { useMember } from "../../hooks/useMember";
import { PRO_OPEN } from "../../lib/config/proState";
import { ProPill } from "./ProPill";

/**
 * MakeMyCV Pro in the headers of the tools and the ATS checker (22 Dec 2026;
 * a pill since 23 Dec 2026): the way to /pro, on a phone too, and for a member
 * the crown and the way to their dashboard or a top-up. No price and no
 * credits code. `compact` is for a header with no room (the three tools). The
 * tools also open it in a new tab, because what was typed or written on them
 * is only in memory.
 *
 * The checker's pill is the crown and nothing about credits (`crownOnly`): the
 * owner's rule is that no balance is shown there. The builder's top bar has
 * its own (components/nav/BuilderMemberLink.tsx), for a member only.
 *
 * While Pro is closed nobody is asked about: the part that asks is not mounted.
 *
 * `children` is what a member's crown takes the place of: the checker's
 * "My dashboard" link. The crown leads there too, or, with no credits left, to
 * the packs, on a page that links to the dashboard. It is drawn once the
 * server has said that this is not a member, so it never turns into the crown.
 */
type Props = { onDark?: boolean; compact?: boolean; newTab?: boolean; children?: ReactNode };

const pill = ({ onDark = false, compact = false, newTab }: Props) => ({
  surface: "nav" as const,
  onDark,
  newTab,
  line: compact ? undefined : onDark ? ("roomy" as const) : ("wide" as const),
  crownOnly: !compact,
  crownAlone: "narrow" as const,
});

function WithMember(props: Props) {
  const member = useMember();
  return (
    <>
      {/* On the dark, centred header the place keeps the visitor pill's width, or the logo would move when the answer arrives. One element for every state: the keyboard stays on the link. */}
      <span className={props.onDark ? "inline-flex justify-center sm:min-w-[202px]" : "contents"}>
        <ProPill {...pill(props)} member={member} />
      </span>
      {member.known && member.state === "none" && props.children}
    </>
  );
}

export function ProNavLink(props: Props) {
  return PRO_OPEN ? <WithMember {...props} /> : <ProPill {...pill(props)} />;
}
