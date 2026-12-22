import { PRO_FIXES_OPEN, PRO_LAUNCH_START, PRO_LINKS, PRO_OPEN } from "@/lib/config/proState";
import {
  count,
  FREE_VS_PRO,
  jobPacksIn,
  launchOffer,
  markAdWords,
  perTailor,
  PRO_APPLICATIONS_KEPT,
  PRO_COMPARE_SOON,
  PRO_CREDITS_ARE,
  PRO_CTA,
  PRO_DASHBOARD,
  PRO_EXAMPLE,
  PRO_HEADLINE,
  PRO_NAME,
  PRO_NO_PROMISE,
  PRO_PACKS,
  PRO_POWERED_BY,
  PRO_SOON_LABEL,
  PRO_SPEND_LATER,
  PRO_SPENDS,
  PRO_SUB,
  PRO_VALID_MONTHS,
  proFaqs,
  proStatus,
  tailorsIn,
  type ProCell,
} from "@/lib/pro/content";
import { ProLink } from "./ProLink";
import { ProOffer } from "./ProOffer";
import { ProSeen } from "./ProSeen";
import s from "./pro.module.css";

/**
 * The /pro page (byte-identical in both repos; each repo's app/pro/page.tsx
 * gives it a shell, a title and the day). Every word and number comes from
 * lib/pro/content.ts: a price typed here fails the tests of both repos.
 *
 * Nothing on it can be bought while `PRO_OPEN` is false: the packs have no
 * button, and the one thing to press is the free tailoring.
 */
const Mark = ({ line }: { line: string }) => (
  <>
    {markAdWords(line).map((part, i) =>
      part.hit ? (
        <mark key={i} className={s.mark}>
          {part.text}
        </mark>
      ) : (
        <span key={i}>{part.text}</span>
      ),
    )}
  </>
);

const Cell = ({ value }: { value: ProCell }) => {
  if (value !== true && value !== null) return <>{value}</>;
  return (
    <>
      <span aria-hidden="true" className={value ? s.tick : s.none}>
        {value ? "✓" : "–"}
      </span>
      <span className={s.srOnly}>{value ? "Included" : "Not included"}</span>
    </>
  );
};

export function ProPage({ now }: { now: Date }) {
  const offer = launchOffer(PRO_LAUNCH_START, now, PRO_OPEN);
  return (
    <div className={s.page} data-pro-page data-pro-open={PRO_OPEN ? "yes" : "no"}>
      <section className={s.hero}>
        <ProSeen surface="pro_hero" />
        <div className={`${s.wrap} ${s.heroGrid}`}>
          <div>
            <p className={s.brandLine}>
              <strong>{PRO_NAME}</strong>
              {!PRO_OPEN && <span className={s.soon}>{PRO_SOON_LABEL}</span>}
            </p>
            <h1 className={s.h1}>
              {PRO_HEADLINE.first} <span className={s.gold}>{PRO_HEADLINE.second}</span>
            </h1>
            <p className={s.lead}>{PRO_SUB}</p>
            <div className={s.ctas}>
              <ProLink href={PRO_LINKS.tailor} surface="pro_hero" className={s.primary}>
                {PRO_CTA.tailor}
              </ProLink>
              <ProLink href="#packs" surface="pro_hero" className={s.ghost}>
                {PRO_CTA.packs}
              </ProLink>
            </div>
            <p className={s.status} data-pro-status>
              {proStatus(PRO_OPEN)}
            </p>
            <p className={s.small}>{PRO_NO_PROMISE}</p>
            <p className={s.small}>{PRO_POWERED_BY}</p>
          </div>

          <figure className={s.example} data-pro-example>
            <figcaption className={s.label}>{PRO_EXAMPLE.label}</figcaption>
            <div className={s.ad}>
              <p className={s.adTitle}>The ad: {PRO_EXAMPLE.ad.title}</p>
              <p className={s.adAsks}>Asks for {PRO_EXAMPLE.ad.asks.join(", ")}</p>
            </div>
            {([PRO_EXAMPLE.before, PRO_EXAMPLE.after] as const).map((side, i) => (
              <div key={side.title} className={i === 0 ? s.before : s.after}>
                <p className={s.sideTitle}>
                  {i === 0 ? "Before" : "After"}: {side.title}
                </p>
                <p className={s.sideHeadline}>
                  <Mark line={side.headline} />
                </p>
                <ul className={s.sideList}>
                  {side.bullets.map((b) => (
                    <li key={b}>
                      <Mark line={b} />
                    </li>
                  ))}
                </ul>
                <p className={s.sideSkills}>
                  Skills: <Mark line={side.skills.join(", ")} />
                </p>
              </div>
            ))}
            <p className={s.notAdded}>{PRO_EXAMPLE.notAddedLine}</p>
          </figure>
        </div>
      </section>

      <section className={s.section} aria-labelledby="free-vs-pro">
        <div className={s.wrap}>
          <h2 id="free-vs-pro" className={s.h2}>
            The free builder stays free. Pro is for the jobs you want most.
          </h2>
          <table className={s.table} data-pro-compare>
            <thead>
              <tr>
                <th scope="col">
                  <span className={s.srOnly}>What you get</span>
                </th>
                <th scope="col">Free</th>
                <th scope="col">Pro</th>
              </tr>
            </thead>
            <tbody>
              {FREE_VS_PRO.map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  <td>
                    <Cell value={row.free} />
                  </td>
                  <td>
                    <Cell value={row.pro} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!PRO_OPEN && <p className={s.sub}>{PRO_COMPARE_SOON}</p>}
        </div>
      </section>

      <section id="packs" className={`${s.section} ${s.tint}`} aria-labelledby="packs-title">
        <div className={s.wrap}>
          <ProSeen surface="pro_packs" />
          <h2 id="packs-title" className={s.h2}>
            Three packs. You pay once.
          </h2>
          <p className={s.sub}>
            No subscription and nothing renews. Credits are valid for {PRO_VALID_MONTHS} months.
            {!PRO_OPEN && " Packs are not on sale yet: these are the prices without any offer."}
          </p>
          <ProOffer start={PRO_LAUNCH_START} made={offer} open={PRO_OPEN} className={s.offer} />
          <ul className={s.packs}>
            {PRO_PACKS.map((pack) => (
              <li key={pack.id} className={pack.recommended ? `${s.pack} ${s.packHero}` : s.pack} data-pro-pack={pack.id}>
                {pack.recommended && <p className={s.badge}>Recommended</p>}
                <h3 className={s.packName}>{pack.name}</h3>
                <p className={s.packFor}>{pack.bestFor}</p>
                <p className={s.price}>AED {pack.aed}</p>
                <p className={s.credits}>{count(pack.credits)} credits</p>
                <ul className={s.packList}>
                  <li>
                    Up to <strong>{tailorsIn(pack.credits)}</strong> tailored CVs
                  </li>
                  <li>
                    or <strong>{jobPacksIn(pack.credits)}</strong> full job packs
                  </li>
                  <li>{perTailor(pack)} for each tailored CV</li>
                </ul>
                {PRO_OPEN ? (
                  <ProLink href={PRO_LINKS.buy} surface="pro_packs" className={pack.recommended ? s.primary : s.outline}>
                    Get {pack.name}
                  </ProLink>
                ) : (
                  <p className={s.packSoon}>{PRO_SOON_LABEL}</p>
                )}
              </li>
            ))}
          </ul>
          {PRO_OPEN && (
            <p className={s.legal} data-pro-legal>
              {PRO_CREDITS_ARE} Buying a pack means you accept the <a href={PRO_LINKS.terms}>terms</a> and the <a href={PRO_LINKS.refunds}>refund rules</a>.
            </p>
          )}

          <h3 className={s.h3}>What credits buy</h3>
          <dl className={s.spends} data-pro-spends>
            {PRO_SPENDS.map((a) => (
              <div key={a.id} className={s.spend}>
                <dt>
                  {a.label}
                  <span>
                    {a.detail}
                    {a.later && !PRO_FIXES_OPEN && ` ${PRO_SPEND_LATER}`}
                  </span>
                </dt>
                <dd>{count(a.credits)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className={s.section} aria-labelledby="dashboard-title">
        <div className={`${s.wrap} ${s.dashGrid}`}>
          <div>
            <h2 id="dashboard-title" className={s.h2}>
              Your applications in one place
            </h2>
            <p className={s.sub}>
              The CV you made for each job, the ad it was for and where it stands, with your credits on the same page. Your latest {PRO_APPLICATIONS_KEPT} are kept.
              {!PRO_OPEN && " The dashboard opens when Pro does."}
            </p>
          </div>
          <figure className={s.dash} data-pro-dashboard>
            <figcaption className={s.label}>{PRO_DASHBOARD.label}</figcaption>
            <div className={s.dashTop}>
              <p className={s.dashBalance}>
                <strong>{count(PRO_DASHBOARD.balance)}</strong> credits
              </p>
              <p>
                Enough for {tailorsIn(PRO_DASHBOARD.balance)} tailored CVs, or {jobPacksIn(PRO_DASHBOARD.balance)} full job packs.
              </p>
            </div>
            <ul className={s.dashJobs}>
              {PRO_DASHBOARD.jobs.map((job) => (
                <li key={job.title}>
                  <span>
                    <strong>{job.title}</strong>
                    {job.company}
                  </span>
                  <em>{job.status}</em>
                </li>
              ))}
            </ul>
            <ul className={s.dashSpends}>
              {PRO_DASHBOARD.spends.map((a, i) => (
                <li key={i}>
                  <span>{a.label}</span>
                  <span>
                    {a.credits > 0 ? "+" : "−"}
                    {count(Math.abs(a.credits))}
                  </span>
                </li>
              ))}
            </ul>
          </figure>
        </div>
      </section>

      <section className={`${s.section} ${s.tint}`} aria-labelledby="pro-faq">
        <div className={`${s.wrap} ${s.narrow}`}>
          <h2 id="pro-faq" className={s.h2}>
            Questions about Pro
          </h2>
          <div className={s.faqs}>
            {proFaqs(PRO_OPEN).map((f) => (
              <details key={f.q} className={s.faq}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className={s.end}>
        <ProSeen surface="pro_end" />
        <div className={`${s.wrap} ${s.narrow}`}>
          <h2 className={s.h2}>Have a job ad open? Start with that one.</h2>
          <div className={s.ctas}>
            <ProLink href={PRO_LINKS.tailor} surface="pro_end" className={s.primary}>
              {PRO_CTA.tailor}
            </ProLink>
          </div>
          <p className={s.status}>{proStatus(PRO_OPEN)}</p>
        </div>
      </section>
    </div>
  );
}
