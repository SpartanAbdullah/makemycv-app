"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { useUiStore, type Toast } from "../../lib/store/uiStore";
import { CONSENT_BANNER_SELECTOR } from "../../lib/consentClearance";
import { TOAST_COVER_GAP, toastLift } from "../../lib/toastPlacement";

/** What a toast must never sit on: the Continue bar, the Edit | Preview pill, the cookie banner. */
const KEEP_CLEAR = `[data-sticky-nav], [data-view-toggle], ${CONSENT_BANNER_SELECTOR}`;

/**
 * Tiny in-house toast surface (guided-feedback work, 2026-06) — deliberately
 * a few dozen lines instead of a dependency. Mounted once in BuilderShell.
 *
 * - aria-live="polite": screen readers announce new toasts without
 *   interrupting what the user is doing.
 * - Never blocking: pointer events pass through the container; each card is
 *   individually dismissible and auto-dismisses after its duration.
 * - Sits above the mobile Edit|Preview pill (bottom offset below xl).
 * - Never on the Continue bar (4A, 2026-12-20). The fixed offsets below (96px
 *   on a phone, 24px on a laptop) put a toast on top of the sticky bar: on a
 *   laptop the bar is in the bottom 92px of the form column, and on a phone
 *   it is taller than 96px while the cookie banner shows. So while a toast is
 *   up, the stack is lifted above whatever pinned control it would overlap
 *   (lib/toastPlacement.ts). The style is written straight to the element:
 *   it is a measurement of the page, not state.
 */
export const Toaster = () => {
  const toasts = useUiStore((s) => s.toasts);
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || toasts.length === 0) return;
    const place = () => {
      el.style.bottom = "";
      const box = el.getBoundingClientRect();
      const covers = [...document.querySelectorAll<HTMLElement>(KEEP_CLEAR)]
        .map((c) => c.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.height > 0);
      const lift = toastLift(
        { left: box.left, right: box.right, bottom: box.bottom },
        covers,
        document.documentElement.clientHeight,
        TOAST_COVER_GAP,
      );
      if (lift !== null) el.style.bottom = `${lift}px`;
    };
    place();
    // A toast pushed as the step changes is drawn before the next step's bar.
    const soon = window.setTimeout(place, 120);
    const later = window.setTimeout(place, 600);
    window.addEventListener("resize", place);
    return () => {
      window.clearTimeout(soon);
      window.clearTimeout(later);
      window.removeEventListener("resize", place);
    };
  }, [toasts]);

  return (
    <div
      ref={ref}
      aria-live="polite"
      aria-atomic="false"
      className="ff-toaster"
      style={{
        position: "fixed",
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 80,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 8,
        pointerEvents: "none",
        width: "min(420px, calc(100vw - 32px))",
      }}
    >
      {toasts.map((t) => (
        <ToastCard key={t.id} toast={t} />
      ))}
      <style>{`
        .ff-toaster { bottom: 96px; }
        @media (min-width: 1280px) {
          .ff-toaster { bottom: 24px; }
        }
        @keyframes ff-toast-in {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};

const ToastCard = ({ toast }: { toast: Toast }) => {
  const dismissToast = useUiStore((s) => s.dismissToast);

  useEffect(() => {
    const t = window.setTimeout(() => dismissToast(toast.id), toast.duration);
    return () => window.clearTimeout(t);
  }, [toast.id, toast.duration, dismissToast]);

  const isSuccess = toast.tone === "success";

  return (
    <div
      role="status"
      style={{
        pointerEvents: "auto",
        display: "flex",
        alignItems: "flex-start",
        gap: 10,
        width: "100%",
        padding: "12px 14px",
        borderRadius: 12,
        background: isSuccess ? "var(--ff-accent-soft)" : "var(--ff-warn-soft)",
        border: `1px solid ${isSuccess ? "rgba(14,124,74,0.30)" : "#F7E2A3"}`,
        boxShadow: "0 10px 30px rgba(11,15,12,0.12)",
        animation: "ff-toast-in 160ms ease-out",
      }}
    >
      <p
        style={{
          flex: 1,
          fontFamily: "var(--font-body)",
          fontSize: 13,
          lineHeight: 1.5,
          color: isSuccess ? "var(--ff-accent-dark)" : "var(--ff-warn)",
          fontWeight: 500,
        }}
      >
        {toast.text}
      </p>
      {toast.actionLabel && toast.onAction && (
        <button
          type="button"
          // ff-hit-target's invisible inset extends the tap zone to meet the
          // 44px touch-target rule without changing the layout box.
          className="ff-hit-target"
          onClick={() => {
            toast.onAction?.();
            dismissToast(toast.id);
          }}
          style={{
            flexShrink: 0,
            background: "none",
            border: "none",
            cursor: "pointer",
            color: isSuccess ? "var(--ff-accent-dark)" : "var(--ff-warn)",
            fontFamily: "var(--font-body)",
            fontSize: 13,
            fontWeight: 700,
            lineHeight: 1,
            textDecoration: "underline",
            textUnderlineOffset: 2,
            // Generous hit area per the 44px touch-target rule.
            padding: "10px 8px",
            margin: "-8px 0",
          }}
        >
          {toast.actionLabel}
        </button>
      )}
      <button
        type="button"
        // Same ff-hit-target extension as the action button above.
        className="ff-hit-target"
        onClick={() => dismissToast(toast.id)}
        aria-label="Dismiss"
        style={{
          flexShrink: 0,
          background: "none",
          border: "none",
          cursor: "pointer",
          color: "inherit",
          fontSize: 14,
          lineHeight: 1,
          // Generous hit area per the 44px touch-target rule.
          padding: "10px 12px",
          margin: "-8px -10px -8px 0",
        }}
      >
        ×
      </button>
    </div>
  );
};
