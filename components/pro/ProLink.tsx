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
  ...rest
}: {
  href: string;
  surface: ProSurface;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
  newTab?: boolean;
  "aria-label"?: string;
  "aria-current"?: "page";
}) {
  const press = () => {
    trackProCta(surface);
    onClick?.();
  };
  const own = href.startsWith("/");
  const tab = newTab ? { target: "_blank", rel: own ? "opener" : "noopener" } : {};
  const attrs = { ...rest, ...tab, className, onClick: press, "data-pro-link": surface };
  const text = (
    <>
      {children}
      {newTab && <span className={s.srOnly}> (opens in a new tab)</span>}
    </>
  );
  return own ? (
    <Link href={href} {...attrs}>
      {text}
    </Link>
  ) : (
    <a href={href} {...attrs}>
      {text}
    </a>
  );
}
