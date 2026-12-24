"use client";

import { useEffect, useState } from "react";
import { PRO_LINKS } from "@/lib/config/proState";
import { PRO_CTA } from "@/lib/pro/content";
import { ProLink } from "./ProLink";
import s from "./pro.module.css";

/**
 * /pro on a phone (23 Dec 2026, byte-identical in both repos): the one button
 * stays in reach between the first screen and the end of the page, where the
 * same button is part of the page. It never covers another button, stands
 * above the cookie banner, and is not drawn on a wide window.
 */
export function ProStickyCta({ note }: { note: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const top = document.querySelector("[data-pro-hero-cta]");
    const end = document.querySelector("[data-pro-end]");
    if (!top || !end) return;
    const root = document.documentElement;
    // Not while the cookie banner is open: the two together covered half of a phone.
    const banner = () => parseFloat(root.style.getPropertyValue("--mmcv-consent-clear")) > 0;
    const read = () => setOn(!banner() && top.getBoundingClientRect().bottom < 0 && end.getBoundingClientRect().top > window.innerHeight - 40);
    read();
    // Answering the banner scrolls nothing, so its room on <html> is watched.
    const watch = new MutationObserver(read);
    watch.observe(root, { attributes: true, attributeFilter: ["style"] });
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    return () => {
      watch.disconnect();
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
    };
  }, []);
  if (!on) return null;
  return (
    <div className={s.sticky} data-pro-sticky>
      <ProLink href={PRO_LINKS.tailor} surface="pro_sticky" className={s.primary} arrow>
        {PRO_CTA.tailor}
      </ProLink>
      <p>{note}</p>
    </div>
  );
}
