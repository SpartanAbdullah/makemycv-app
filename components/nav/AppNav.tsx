import Link from "next/link";

/**
 * The way between the five places (2026-12-22): the dashboard, the CV in the
 * builder, the ATS checker, JD Match and the credits page. Drawn on the
 * dashboard and the credits page, which exist only while Karak Credits is
 * switched on. The page you are on is marked (`aria-current="page"`) and is
 * not a link to itself.
 *
 * Plain links to other pages of this app: nothing is saved, sent or changed
 * by following one.
 */
export type AppPlace = "dashboard" | "builder" | "checker" | "tailor" | "credits";

const PLACES: Array<{ id: AppPlace; href: string; label: string }> = [
  { id: "dashboard", href: "/dashboard", label: "Dashboard" },
  { id: "builder", href: "/builder", label: "My main CV" },
  { id: "checker", href: "/resume-checker", label: "Check my CV" },
  { id: "tailor", href: "/jd-match", label: "Tailor for a job" },
  { id: "credits", href: "/credits", label: "Credits" },
];

const item: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  minHeight: 44,
  padding: "0 14px",
  borderRadius: 999,
  fontSize: 14,
  fontWeight: 600,
  textDecoration: "none",
  whiteSpace: "nowrap",
};

export function AppNav({ current, onGo }: { current: AppPlace; onGo?: (place: AppPlace) => void }) {
  return (
    <nav aria-label="Main" data-testid="app-nav">
      <ul style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: 0, padding: 0, listStyle: "none" }}>
        {PLACES.map((p) => (
          <li key={p.id}>
            {p.id === current ? (
              <span aria-current="page" data-nav={p.id} style={{ ...item, background: "var(--brand-navy)", color: "#fff", border: "1px solid var(--brand-navy)" }}>
                {p.label}
              </span>
            ) : (
              <Link href={p.href} data-nav={p.id} onClick={onGo ? () => onGo(p.id) : undefined} style={{ ...item, background: "var(--ff-card)", color: "var(--ff-ink)", border: "1px solid var(--ff-line-strong)" }}>
                {p.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
