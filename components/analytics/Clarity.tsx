"use client";

import { useEffect } from "react";
import { isEuVisitor, readConsent, type ConsentChoice } from "@/lib/consent";
import { clarityAllowed, setClarityConsent } from "@/lib/clarity";
import { useClientValue } from "@/components/consent/useClientValue";

/**
 * Microsoft Clarity (2026-12-11) — shared, byte-identical, between
 * makemycv-app and makemycv-site. All of the rules are in lib/clarity.ts;
 * this component only tells that module what the visitor chose, once the
 * page has hydrated and again whenever they change it in the banner
 * (ConsentBanner calls notifyClientValues(), which re-renders this).
 *
 * Rendered by the layout only when NEXT_PUBLIC_CLARITY_ID holds a project id
 * and the GTM container is present (the banner is drawn under the same
 * condition: no banner, no recording).
 */
export function Clarity({ projectId }: { projectId: string }) {
  const stored = useClientValue<ConsentChoice | "none" | "ssr">(() => readConsent() ?? "none", "ssr");
  const eu = useClientValue(() => isEuVisitor(), false);

  useEffect(() => {
    if (stored === "ssr") return;
    setClarityConsent(projectId, clarityAllowed(stored === "none" ? null : stored, eu));
  }, [projectId, stored, eu]);

  return null;
}
