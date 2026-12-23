import { proBenefits } from "@/lib/pro/content";
import { PRO_OPEN } from "@/lib/config/proState";
import s from "./pro.module.css";

/**
 * What one job gives you, in four small pictures with one thread running
 * through them (23 Dec 2026, byte-identical in both repos). The pictures are
 * decoration: each says what the words under it say.
 */
const paper = { fill: "#fff", rx: 3 } as const;
const PICTURES = {
  fit: (
    <>
      <path className={s.pThread} d="M0 48 H22 C52 48 40 30 70 30" />
      <rect x="70" y="8" width="108" height="80" {...paper} />
      <rect x="82" y="18" width="44" height="4" fill="#b9bfcc" rx="2" />
      <rect x="82" y="27" width="50" height="7" fill="#e2bd74" rx="2" />
      <rect x="135" y="28.5" width="31" height="4" fill="#b9bfcc" rx="2" />
      <rect x="82" y="42" width="84" height="4" fill="#d9dce4" rx="2" />
      <rect x="82" y="52" width="30" height="7" fill="#e2bd74" rx="2" />
      <rect x="115" y="53.5" width="46" height="4" fill="#b9bfcc" rx="2" />
      <rect x="82" y="68" width="70" height="4" fill="#d9dce4" rx="2" />
      <path className={s.pThread} d="M178 48 H240" />
    </>
  ),
  pack: (
    <>
      <path className={s.pThread} d="M0 48 H240" />
      {[
        [18, "CV"],
        [88, "Letter"],
        [158, "Message"],
      ].map(([x, name]) => (
        <g key={name}>
          <rect x={x} y="16" width="62" height="64" {...paper} />
          <rect x={Number(x) + 8} y="42" width="46" height="4" fill="#d9dce4" rx="2" />
          <rect x={Number(x) + 8} y="51" width="36" height="4" fill="#e2bd74" rx="2" />
          <rect x={Number(x) + 8} y="60" width="46" height="4" fill="#d9dce4" rx="2" />
          <text x={Number(x) + 31} y="34" textAnchor="middle" className={s.pName}>
            {name}
          </text>
        </g>
      ))}
    </>
  ),
  dashboard: (
    <>
      <path className={s.pThread} d="M0 48 H34 M206 48 H240" />
      <rect x="34" y="8" width="172" height="80" {...paper} />
      {[22, 48, 74].map((y, i) => (
        <g key={y}>
          <circle cx="50" cy={y} r="4" fill={i === 1 ? "#e2bd74" : "#d9dce4"} />
          <rect x="62" y={y - 4} width={[62, 74, 54][i]} height="4" fill="#b9bfcc" rx="2" />
          <rect x="62" y={y + 3} width="36" height="3" fill="#d9dce4" rx="1.5" />
          <rect x="156" y={y - 6} width="38" height="12" rx="6" fill={i === 2 ? "#fff" : "#1b2a4a"} stroke="#1b2a4a" />
        </g>
      ))}
    </>
  ),
  honest: (
    <>
      <path className={s.pThread} d="M0 48 H48" />
      <rect x="22" y="34" width="62" height="28" rx="14" fill="#131f38" stroke="#8d97ad" strokeDasharray="4 4" />
      <text x="53" y="52" textAnchor="middle" className={s.pLight}>
        Oracle
      </text>
      <path d="M84 48 H112" fill="none" stroke="#8d97ad" strokeWidth="2" strokeDasharray="4 5" />
      <path d="M116 41 l14 14 M130 41 l-14 14" fill="none" stroke="#c3cad9" strokeWidth="2.4" strokeLinecap="round" />
      <rect x="146" y="8" width="74" height="80" {...paper} />
      {[20, 32, 44, 56, 68].map((y, i) => (
        <rect key={y} x="156" y={y} width={[34, 54, 48, 54, 40][i]} height="4" fill={i === 0 ? "#b9bfcc" : "#d9dce4"} rx="2" />
      ))}
    </>
  ),
} as const;

export function ProBenefits({ className = "" }: { className?: string }) {
  return (
    <ul className={`${s.benefits} ${className}`} data-pro-benefits>
      {proBenefits(PRO_OPEN).map((b) => (
        <li key={b.id}>
          <svg className={s.picture} viewBox="0 0 240 96" aria-hidden="true" focusable="false">
            {PICTURES[b.id]}
          </svg>
          <h3>{b.title}</h3>
          <p>{b.body}</p>
        </li>
      ))}
    </ul>
  );
}
