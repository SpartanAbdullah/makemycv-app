import s from "./pro.module.css";

/**
 * The identity of MakeMyCV Pro (23 Dec 2026, owner's brief; byte-identical in
 * both repos): the name in type and a gold PRO badge. There is no icon. The
 * thread and its dots belong to the before and after pictures only.
 *
 * It is typed "Pro" and drawn in capitals, so copied text and search engines
 * have the name as it is written. Every size comes from the font size of what
 * it stands in. The word in the badge is a box of its own, because a link's
 * underline would run under it otherwise.
 */
export function ProName() {
  return (
    <span className={s.name} data-pro-name>
      <span className={s.nameWord}>MakeMyCV</span>{" "}
      <span className={s.nameBadge}>
        <span className={s.nameBadgeWord}>Pro</span>
      </span>
    </span>
  );
}
