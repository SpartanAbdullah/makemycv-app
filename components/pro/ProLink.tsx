"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { trackProCta, type ProSurface } from "@/lib/pro/track";
import s from "./pro.module.css";

/**
 * Every link of the MakeMyCV Pro campaign (byte-identical in both repos).
 * Pressing it counts one `pro_cta_click` with the surface and nothing else.
 *
 * `newTab` is for a page that holds work only in memory (a match with staged
 * changes, a letter just written): leaving it in the same tab would lose that
 * work without a word. `rel="opener"` on our own address is on purpose: the
 * new tab then starts with a copy of this tab's session storage, which is how
 * the job ad travels to JD Match (the app's lib/jdMatch/carry.ts).
 */
export function ProLink({
  href,
  surface,
  className,
  children,
  onClick,
  newTab = false,
  counted = true,
  member,
  ...rest
}: {
  href: string;
  surface: ProSurface;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
  newTab?: boolean;
  /** False for a member's own way in: that is not a press on the campaign. */
  counted?: boolean;
  /** Set on a member's pill, for the browser check. */
  member?: string;
  title?: string;
  "aria-label"?: string;
  "aria-current"?: "page";
}) {
  const press = () => {
    if (counted) trackProCta(surface);
    onClick?.();
  };
  const own = href.startsWith("/");
  const tab = newTab ? { target: "_blank", rel: own ? "opener" : "noopener" } : {};
  const attrs = { ...rest, ...tab, className, onClick: press, "data-pro-link": surface, "data-member": member };
  const text = (
    <>
      {children}
      {newTab && <span className={s.srOnly}> (opens in a new tab)</span>}
    </>
  );
  // `Link` for another address too: a menu pill that turns into a member's keeps its element, and the keyboard with it.
  return (
    <Link href={href} {...attrs}>
      {text}
    </Link>
  );
}
