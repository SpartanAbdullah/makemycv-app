"use client";

import { useMember } from "../../hooks/useMember";
import { PRO_OPEN } from "../../lib/config/proState";
import { ProPill } from "../pro/ProPill";
import { DashboardLink } from "./DashboardLink";

/**
 * The builder's top bar, for a signed-in person (23 Dec 2026, owner's brief:
 * "crown nav badge only there"). A MakeMyCV Pro member sees their crown in the
 * place of the "My dashboard" button; anybody else who is signed in keeps that
 * button; a visitor sees nothing, and with Pro closed nothing is mounted or asked.
 *
 * It waits for the server's word and then draws one of the two, once: the
 * button would otherwise turn into a crown in front of the person. The crown
 * is alone at every width: with a word beside it the score chip ran over the
 * logo on a tablet and on a small laptop.
 *
 * The crown and nothing more: no balance, no price, no word about credits and
 * no credits code (lib/server/spendGate.test.ts follows these imports). It is
 * not the campaign's pill either: somebody who has bought nothing never sees
 * MakeMyCV Pro in this bar.
 */
function Inner() {
  const member = useMember();
  if (!member.known) return null;
  return member.state === "none" ? <DashboardLink variant="topbar" /> : <ProPill surface="nav" member={member} crownOnly crownAlone="always" />;
}

export function BuilderMemberLink() {
  return PRO_OPEN ? <Inner /> : null;
}
