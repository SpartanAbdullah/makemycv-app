"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { trackProCta, type ProSurface } from "@/lib/pro/track";

/**
 * Every link of the MakeMyCV Pro campaign (byte-identical in both repos).
 * Pressing it counts one `pro_cta_click` with the surface and nothing else.
 */
export function ProLink({
  href,
  surface,
  className,
  children,
  onClick,
  ...rest
}: {
  href: string;
  surface: ProSurface;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
  "aria-label"?: string;
  "aria-current"?: "page";
}) {
  const press = () => {
    trackProCta(surface);
    onClick?.();
  };
  const attrs = { ...rest, className, onClick: press, "data-pro-link": surface };
  return href.startsWith("/") ? (
    <Link href={href} {...attrs}>
      {children}
    </Link>
  ) : (
    <a href={href} {...attrs}>
      {children}
    </a>
  );
}
