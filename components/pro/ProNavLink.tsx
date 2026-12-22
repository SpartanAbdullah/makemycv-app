import { PRO_LINKS } from "@/lib/config/proState";
import { ProLink } from "./ProLink";

/**
 * "MakeMyCV Pro" in the headers of the tools and the ATS checker (22 Dec
 * 2026): the way to /pro, on a phone too. The builder's top bar has none: the
 * owner's rule is that the builder says one thing about Pro, on the Review
 * step. A plain link: no balance, no price, no credits code. `compact` is for
 * a header with no room on a phone (JD Match): it reads "Pro" there, and is
 * read out in full.
 */
export function ProNavLink({ onDark = false, compact = false }: { onDark?: boolean; compact?: boolean }) {
  return (
    <ProLink
      href={PRO_LINKS.pro}
      surface="nav"
      className={`inline-flex min-h-11 items-center text-sm font-semibold whitespace-nowrap underline decoration-2 underline-offset-4 ${
        onDark ? "text-white decoration-[#E2BD74]" : "text-[#1B2A4A] decoration-[#C49A48]"
      }`}
    >
      {compact ? (
        <>
          <span className="sr-only min-[480px]:not-sr-only">MakeMyCV&nbsp;</span>Pro
        </>
      ) : (
        "MakeMyCV Pro"
      )}
    </ProLink>
  );
}
