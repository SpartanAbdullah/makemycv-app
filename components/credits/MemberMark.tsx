import type { MemberState } from "../../lib/pro/member";
import { ProCrown } from "../pro/ProCrown";

/**
 * "MakeMyCV Pro member" on the member's own two pages, the dashboard and the
 * credits page (23 Dec 2026). Drawn only from the word the server sent with
 * the balance (/api/credits, `member`): with "none", or no answer, nothing.
 */
export function MemberChip({ state }: { state: MemberState | undefined }) {
  if (state !== "active" && state !== "empty") return null;
  const active = state === "active";
  return (
    <span
      data-member-chip={state}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 7,
        alignSelf: "flex-start",
        fontSize: 13,
        fontWeight: 700,
        lineHeight: 1.2,
        padding: "5px 12px 5px 10px",
        borderRadius: 999,
        border: "1px solid var(--brand-gold-lt)",
        background: active ? "var(--brand-gold-lt)" : "var(--brand-navy)",
        color: active ? "var(--brand-navy)" : "var(--brand-gold-lt)",
      }}
    >
      <ProCrown outline={!active} />
      MakeMyCV Pro member
    </span>
  );
}
