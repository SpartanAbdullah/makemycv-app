import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CreditsPage from "../../components/credits/CreditsPage";
import { KARAK_CREDITS_ON } from "../../lib/config/karakCredits";

// Karak Credits (2026-12-21). 404 unless NEXT_PUBLIC_KARAK_CREDITS is "1".
export const metadata: Metadata = {
  title: "Karak Credits",
  description: "One-time credit packs for the extra AI work on a job application. The CV builder stays free.",
  robots: { index: false, follow: false },
};

export default function Page() {
  if (!KARAK_CREDITS_ON) notFound();
  return (
    <main style={{ minHeight: "100dvh", paddingBottom: "var(--mmcv-consent-clear, 0px)", background: "var(--ff-paper)", fontFamily: "var(--font-body)" }}>
      <CreditsPage />
    </main>
  );
}
