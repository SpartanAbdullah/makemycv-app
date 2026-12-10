"use client";

import { useEffect } from "react";
import { trackReportViewed } from "@/lib/analyticsEvents";

/**
 * Says that a report was opened (analytics audit 2026-12: the page fired
 * nothing, and the only trace of a viewed report was its address, id
 * included, in GA4's page list).
 *
 * `ats_report_viewed` carries the score as a BAND (0_39, 40_59, 60_79,
 * 80_100) and nothing else. `reportId` is used only as the name of a
 * sessionStorage slot in this browser, so a reload does not count the same
 * report twice; it is never part of what is sent.
 */
export default function ReportViewed({ reportId, total }: { reportId: string; total: number }) {
  useEffect(() => {
    trackReportViewed(reportId, total);
  }, [reportId, total]);
  return null;
}
