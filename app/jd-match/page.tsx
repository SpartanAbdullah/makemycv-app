import type { Metadata } from "next";
import { JdMatchPanel } from "../../components/jdmatch/JdMatchPanel";

export const metadata: Metadata = {
  title: "JD Match — Check Your CV Against a Job",
  description:
    "Paste a UAE job description and see how well your CV matches it: " +
    "your match score plus the keywords you cover and the ones you're missing. " +
    "Free, no sign-up, your CV stays in your browser.",
  robots: { index: false, follow: false },
};

export default function JdMatchPage() {
  // Full-height shell; JdMatchPanel renders its own top bar (brand + Back to
  // the builder + change controls) and the work / live-CV split below it.
  return (
    <main
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100dvh",
        // Room for the cookie banner while it shows (lib/consentClearance.ts).
        // The shell is one screen tall and its columns scroll inside it, so
        // the padding shortens them and their last buttons end above the banner.
        boxSizing: "border-box",
        paddingBottom: "var(--mmcv-consent-clear, 0px)",
        background: "var(--ff-paper)",
        fontFamily: "var(--font-body)",
        overflow: "hidden",
        // Holds the panel's visually hidden labels: without a positioned box
        // around them they made the whole page scroll into blank space.
        position: "relative",
      }}
    >
      <JdMatchPanel />
    </main>
  );
}
