"use client";

import { useEffect, useRef } from "react";
import { trackOncePerSession } from "../../lib/analytics";
import { PACK_PRICES } from "../../lib/config/packPricing";
import { packPriceLabel, type PackPriceChoice } from "../../lib/packPrice";

/**
 * The pack price question (behind NEXT_PUBLIC_PACK_PRICE_TEST, and only with
 * the application pack on). An interest test for credits that are not on
 * sale: a browser that has already been shown one tailoring plan is asked,
 * once, which bundle it would choose. It stands where the pack's offer
 * normally stands, so no request can be made before an answer, and after any
 * answer the offer is back with its button (hooks/usePackPrice.ts,
 * lib/packPrice.ts).
 *
 * It takes no payment, no email and no CV data, and it leads nowhere. The
 * only thing that leaves the browser is the answer, as an analytics enum:
 *   pack_price_view                  when the question is at least half on screen
 *   pack_price_choice { outcome }    the bundle's id, or "none"
 *
 * The figures on the buttons come from lib/config/packPricing.ts and are
 * never typed here. `packPrice.test.ts` fails if a figure, a link, a form
 * field or a network call appears in this file, or if it stops saying that
 * nothing is on sale.
 */

const body: React.CSSProperties = { fontSize: 13.5, color: "var(--ff-ink-2)", lineHeight: 1.55, margin: 0 };

const heading: React.CSSProperties = {
  fontFamily: "var(--font-display)",
  fontSize: 17,
  fontWeight: 700,
  color: "var(--ff-ink)",
  margin: 0,
  outline: "none",
};

/** The question. Rendered by the pack card in place of its offer. */
export function PackPriceQuestion({ onChoice }: { onChoice: (choice: PackPriceChoice) => void }) {
  const rootRef = useRef<HTMLDivElement>(null);

  // Counted on sight, not on mount: the card sits under a score header and a
  // person who never scrolls to it has not been asked anything.
  useEffect(() => {
    const el = rootRef.current;
    // No observer support: count nothing rather than count a render as a view.
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          trackOncePerSession("mmcv_pp_view", "pack_price_view");
          observer.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={rootRef} data-pack-price="ask" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <h2 id="pack-heading" tabIndex={-1} style={heading}>
        Your first pack was free
      </h2>
      <p style={body}>
        We plan to sell more packs as credits, with no subscription, and credits will never expire. They are not on
        sale yet, so nothing is charged and packs stay free for now. Which would you choose?
      </p>
      <div role="group" aria-label="Which would you choose?" style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {PACK_PRICES.map((price) => (
          <button
            key={price.id}
            type="button"
            className="cv-btn-secondary"
            data-pack-price-choice={price.id}
            style={{ minHeight: 44 }}
            onClick={() => onChoice(price.id)}
          >
            {packPriceLabel(price)}
          </button>
        ))}
        <button
          type="button"
          className="cv-btn-secondary"
          data-pack-price-choice="none"
          style={{ minHeight: 44 }}
          onClick={() => onChoice("none")}
        >
          Not for me
        </button>
      </div>
    </div>
  );
}

/**
 * The line above the offer once the question is answered. The buttons that
 * were just pressed are gone, so it takes the keyboard instead of dropping it.
 */
export function PackPriceThanks() {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <p
      ref={ref}
      tabIndex={-1}
      role="status"
      data-pack-price="thanks"
      style={{
        ...body,
        padding: "10px 12px",
        borderRadius: 10,
        background: "var(--ff-accent-soft)",
        color: "var(--ff-accent-dark)",
        fontWeight: 600,
        outline: "none",
      }}
    >
      Thanks, that helps us decide. Packs stay free for now.
    </p>
  );
}
