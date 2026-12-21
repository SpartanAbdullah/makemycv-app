import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo } from "@/components/Logo";
import SharedSummaryView from "@/components/resume-checker/SharedSummaryView";
import { CHECKER_SHARE_ON } from "@/lib/config/checkerShare";

// A shared score (checker 3C). Not indexed: the page is the same for every
// link and what it shows comes from the link's fragment, in the browser.
export const metadata: Metadata = {
  title: "A self-reported ATS score",
  description: "A self-reported score and which ATS checks pass, shared from MakeMyCV's free checker. No CV is shown and nothing is stored.",
  robots: { index: false, follow: false },
};

export default function SharedScorePage() {
  if (!CHECKER_SHARE_ON) notFound();
  return (
    <main className="min-h-screen bg-paper-2 pb-16">
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-6">
          <Logo variant="horizontal" height={32} href="/resume-checker" />
          <span className="text-xs text-slate-500">· ATS Checker</span>
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-6 pt-8">
        <SharedSummaryView />
      </div>
    </main>
  );
}
