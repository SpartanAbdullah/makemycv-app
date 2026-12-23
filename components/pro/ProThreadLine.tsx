import { markAdWords } from "@/lib/pro/content";
import { PRO_THREADS, type ProThreadId } from "@/lib/pro/threads";
import s from "./pro.module.css";

/** A line with the ad's words lit. */
export function Lit({ line, asks }: { line: string; asks: readonly string[] }) {
  return (
    <>
      {markAdWords(line, asks).map((part, i) => (part.hit ? <mark key={i}>{part.text}</mark> : <span key={i}>{part.text}</span>))}
    </>
  );
}

/**
 * The small proof (23 Dec 2026, byte-identical in both repos): a word of an
 * ad, the thread, the CV line before and after. It stands still: the thread
 * moves in one place on a page, never in every card.
 */
export function ProThreadLine({ id }: { id: ProThreadId }) {
  const t = PRO_THREADS[id];
  return (
    <figure className={s.mini} data-pro-thread={id}>
      <figcaption className={s.miniNote}>Made-up example</figcaption>
      <p className={s.miniAsk}>
        <span>The ad asks for</span> <b className={s.chip}>{t.ask}</b>
      </p>
      <p className={s.miniBefore}>
        <span className={s.srOnly}>Your CV before: </span>
        {t.before}
      </p>
      <p className={s.miniAfter}>
        <span className={s.srOnly}>After Pro: </span>
        <Lit line={t.after} asks={[t.ask]} />
      </p>
    </figure>
  );
}
