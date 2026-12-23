import s from "./pro.module.css";

/**
 * The identity of MakeMyCV Pro (23 Dec 2026, owner's brief; byte-identical in
 * both repos): the name in type and a gold PRO badge. There is no icon. The
 * thread and its dots belong to the before and after pictures only.
 *
 * It is typed "Pro" and drawn in capitals, so it is read out as a word. Every
 * size comes from the font size of what it stands in.
 */
export function ProName() {
  return (
    <span className={s.name}>
      <span className={s.nameWord}>MakeMyCV</span> <span className={s.nameBadge}>Pro</span>
    </span>
  );
}
