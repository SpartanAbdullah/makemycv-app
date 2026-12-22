import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Dashboard from "../../components/dashboard/Dashboard";
import { KARAK_CREDITS_ON } from "../../lib/config/karakCredits";

// The dashboard (Karak Credits, 2026-12-21). 404 unless NEXT_PUBLIC_KARAK_CREDITS is "1".
export const metadata: Metadata = {
  title: "My applications",
  robots: { index: false, follow: false },
};

export default function Page() {
  if (!KARAK_CREDITS_ON) notFound();
  return (
    <main style={{ minHeight: "100dvh", paddingBottom: "var(--mmcv-consent-clear, 0px)", background: "var(--ff-paper)", fontFamily: "var(--font-body)" }}>
      <Dashboard />
    </main>
  );
}
