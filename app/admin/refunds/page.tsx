import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AdminRefunds from "../../../components/admin/AdminRefunds";
import { KARAK_CREDITS_ON } from "../../../lib/config/karakCredits";

// The owner's refunds list (Karak Credits). 404 unless the switch is on; the
// data itself is behind the sign-in and ADMIN_EMAILS (the route decides).
export const metadata: Metadata = { title: "Refunds owed", robots: { index: false, follow: false } };

export default function Page() {
  if (!KARAK_CREDITS_ON) notFound();
  return (
    <main style={{ minHeight: "100dvh", paddingBottom: "var(--mmcv-consent-clear, 0px)", background: "var(--ff-paper)", fontFamily: "var(--font-body)" }}>
      <AdminRefunds />
    </main>
  );
}
