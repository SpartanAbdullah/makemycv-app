import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

/**
 * The checker report as a PDF (3C, 2026-12-21), made in the browser.
 *
 * It holds what the report page shows: the score, and for every check its
 * name, whether it passes, what was found and what to change. It holds no
 * name, contact detail or line of the CV: the layer it is built from
 * (lib/resumeChecker/checks.ts) never repeats what the person typed.
 *
 * Plain Helvetica and react-pdf's own Text on purpose: every word here is
 * ours, in English. The CV layouts' Arabic-aware Text is not needed.
 */
export type ReportPdfCheck = { label: string; status: string; evidence: string; fix: string; group: string };
export type ReportPdfProps = { total: number; gradeLabel: string; madeOn: string; groups: { title: string; checks: ReportPdfCheck[] }[]; counts: { pass: number; toFix: number } };

const INK = "#1b2430";
const MUTED = "#5b6573";
const s = StyleSheet.create({
  page: { padding: 40, fontFamily: "Helvetica", fontSize: 10, color: INK, lineHeight: 1.45 },
  h1: { fontFamily: "Helvetica-Bold", fontSize: 18, lineHeight: 1.2 },
  sub: { color: MUTED, marginTop: 2 },
  scoreRow: { flexDirection: "row", alignItems: "center", marginTop: 14, marginBottom: 6 },
  score: { fontFamily: "Helvetica-Bold", fontSize: 30, lineHeight: 1.1 },
  scoreOf: { color: MUTED, marginLeft: 4 },
  grade: { marginLeft: 12, fontFamily: "Helvetica-Bold", fontSize: 11, lineHeight: 1.3 },
  h2: { fontFamily: "Helvetica-Bold", fontSize: 12, lineHeight: 1.3, marginTop: 14, marginBottom: 4, paddingBottom: 3, borderBottomWidth: 0.75, borderBottomColor: "#cfd6de" },
  row: { marginTop: 6 },
  rowHead: { flexDirection: "row" },
  mark: { width: 54, fontFamily: "Helvetica-Bold", fontSize: 8.5, lineHeight: 1.5 },
  label: { flex: 1, fontFamily: "Helvetica-Bold", lineHeight: 1.4 },
  body: { marginLeft: 54, color: INK, lineHeight: 1.45 },
  fix: { marginLeft: 54, color: MUTED, lineHeight: 1.45 },
  foot: { position: "absolute", left: 40, right: 40, bottom: 22, fontSize: 8, lineHeight: 1.3, color: MUTED },
});

const MARK: Record<string, string> = { pass: "PASS", partial: "PARTLY", fail: "TO FIX", na: "NOT SCORED", waiting: "WAITING" };

export function ReportPdf({ total, gradeLabel, madeOn, groups, counts }: ReportPdfProps) {
  return (
    <Document title="ATS report" author="MakeMyCV.ae" subject="ATS check for a CV">
      <Page size="A4" style={s.page}>
        <Text style={s.h1}>ATS report</Text>
        <Text style={s.sub}>MakeMyCV.ae free ATS check for UAE jobs. Made on {madeOn}.</Text>
        <View style={s.scoreRow}>
          <Text style={s.score}>{total}</Text>
          <Text style={s.scoreOf}>out of 100</Text>
          <Text style={s.grade}>{gradeLabel}</Text>
        </View>
        <Text style={s.sub}>
          {`${counts.pass} checks pass, ${counts.toFix} to fix. This report describes the document, not the person. It contains no part of the CV's own text.`}
        </Text>
        {groups.map((g) => (
          <View key={g.title}>
            <Text style={s.h2} minPresenceAhead={40}>{g.title}</Text>
            {g.checks.map((c) => (
              <View key={c.label} style={s.row} wrap={false}>
                <View style={s.rowHead}>
                  <Text style={s.mark}>{MARK[c.status] ?? ""}</Text>
                  <Text style={s.label}>{c.label}</Text>
                </View>
                <Text style={s.body}>{c.evidence}</Text>
                {c.fix ? <Text style={s.fix}>How to fix: {c.fix}</Text> : null}
              </View>
            ))}
          </View>
        ))}
        <Text style={s.foot} fixed>
          A score is a guide to how a CV reads to screening software. It is not a promise about any application. makemycv.ae/resume-checker
        </Text>
      </Page>
    </Document>
  );
}
