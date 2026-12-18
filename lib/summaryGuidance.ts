/**
 * THE summary length (checker 3A, 2026-12-18). One guidance, said the same
 * way by the builder's counter, the tidy-on-blur notice and the score.
 *
 * Until this date the Summary step recommended 30 to 120 words, the score's
 * advice said 40 to 60 and passed anything from 40 to 200. The score's two
 * thresholds did not move (`min` is the pass mark of C2, `hardMax` of C4:
 * moving either is a rubric change). What changed is the advice: everything
 * a person reads says `min` to `max`.
 */
export const SUMMARY_WORDS = {
  /** Fewer than this reads as a placeholder. The score's pass mark (C2). */
  min: 40,
  /** The advised upper end. */
  max: 120,
  /** Past this the score marks the summary as too long (C4). */
  hardMax: 200,
} as const;

export const SUMMARY_GUIDANCE = `${SUMMARY_WORDS.min}–${SUMMARY_WORDS.max} words`;
