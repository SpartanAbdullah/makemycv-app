import Link from "next/link";

/**
 * A link to the credits page from a screen that holds work only in memory
 * (JD Match, the letter, the message, the builder's fix queue): it opens a
 * new tab, so the staged changes and the text just written are still there
 * when the person comes back with credits (22 Dec 2026). The tab they left
 * reads the balance again when it is shown (hooks/useCredits.ts).
 */
export function CreditsLink({ children, ...rest }: { children: React.ReactNode } & Record<`data-${string}`, string | boolean>) {
  return (
    <Link href="/credits" target="_blank" {...rest} style={{ color: "var(--ff-accent-dark)", fontWeight: 600, textDecoration: "underline" }}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </Link>
  );
}
