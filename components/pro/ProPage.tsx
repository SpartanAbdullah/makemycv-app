import { PRO_FIXES_OPEN, PRO_LAUNCH_START, PRO_LINKS, PRO_OPEN } from "@/lib/config/proState";
import {
  count,
  dashboardNote,
  freeVsPro,
  jobPacksIn,
  launchOffer,
  perJobPack,
  perTailor,
  priceAnchor,
  anchorLead,
  PRO_APPLICATIONS_KEPT,
  PRO_COMPARE_SOON,
  PRO_CREDITS_ARE,
  PRO_CTA,
  PRO_DASHBOARD,
  PRO_EXAMPLE,
  PRO_HEADLINE,
  PRO_NO_PROMISE,
  PRO_PACK_FACTS,
  PRO_PACKS_SHOWN,
  PRO_PACKS_SUB,
  PRO_PACKS_TITLE,
  PRO_POWERED_BY,
  PRO_SOON_LABEL,
  PRO_SPEND_LATER,
  PRO_STEPS_TITLE,
  PRO_SUB,
  proFaqs,
  proSpends,
  proStatus,
  proSteps,
  tailorsIn,
  type ProCell,
} from "@/lib/pro/content";
import { ProBenefits } from "./ProBenefits";
import { ProLink } from "./ProLink";
import { ProLoom, type LoomRow } from "./ProLoom";
import { ProName } from "./ProName";
import { ProOffer } from "./ProOffer";
import { ProPlay } from "./ProPlay";
import { ProSeen } from "./ProSeen";
import { ProStickyCta } from "./ProStickyCta";
import s from "./pro.module.css";

/**
 * The /pro page (byte-identical in both repos; each repo's app/pro/page.tsx
 * gives it a shell, a title and the day). Every word and number comes from
 * lib/pro/content.ts: a price typed here fails the tests of both repos.
 *
 * Nothing on it can be bought while `PRO_OPEN` is false: the packs have no
 * button, and the one thing to press is the free tailoring.
 */
const { before: BEFORE, after: AFTER, ad: AD } = PRO_EXAMPLE;
const ROWS: readonly LoomRow[] = [
  { key: "first", asks: ["Supplier reconciliation", "SAP"], before: BEFORE.bullets[0], after: AFTER.bullets[0], weight: 5 },
  { key: "second", asks: ["VAT returns"], before: BEFORE.bullets[1], after: AFTER.bullets[1], weight: 3.6 },
  { key: "skills", asks: ["Accounts payable"], before: BEFORE.skills.join(", "), after: `Skills: ${AFTER.skills.join(", ")}`, weight: 3.6 },
  { key: "missing", asks: [PRO_EXAMPLE.notAdded], missing: PRO_EXAMPLE.notAddedLine, weight: 2.8 },
];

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
  const spends = proSpends(PRO_FIXES_OPEN);
  return (
    <div className={s.page} data-pro-page data-pro-open={PRO_OPEN ? "yes" : "no"}>
      <section className={s.hero}>
        <ProSeen surface="pro_hero" />
        <div className={`${s.wrap} ${s.heroGrid}`}>
          <div className={s.heroWords}>
            <p className={s.brandLine}>
              <ProName />
              {!PRO_OPEN && <span className={s.soon}>{PRO_SOON_LABEL}</span>}
            </p>
            <h1 className={s.h1}>
              {PRO_HEADLINE.first} <span className={s.gold}>{PRO_HEADLINE.second}</span>
            </h1>
            <p className={s.lead}>{PRO_SUB}</p>
            <div className={s.ctas} data-pro-hero-cta>
              <ProLink href={PRO_LINKS.tailor} surface="pro_hero" className={s.primary} arrow>
                {PRO_CTA.tailor}
              </ProLink>
              <ProLink href="#packs" surface="pro_hero" className={`${s.ghost} mi-fill`}>
                {PRO_CTA.packs}
              </ProLink>
            </div>
            <p className={s.status} data-pro-status>
              {proStatus(PRO_OPEN)}
            </p>
            <p className={`${s.anchor} ${s.heroAnchor}`} data-pro-anchor>
              <span>{anchorLead(PRO_OPEN)}</span>
              {priceAnchor().map((fact) => (
                <b key={fact}>{fact}</b>
              ))}
            </p>
          </div>

          <figure className={s.example} data-pro-example>
            <ProLoom asks={AD.asks} rows={ROWS} asksLabel={`${AD.title} asks for`} heads={["The ad asks for", "The CV, before and after"]} play="load" />
            <figcaption className={s.exampleNote}>
              {PRO_EXAMPLE.label} Ad: {AD.title}.
            </figcaption>
          </figure>
        </div>
      </section>

      <section className={s.benefitBand} aria-labelledby="pro-benefits">
        <div className={s.wrap}>
          <h2 id="pro-benefits" className={s.srOnly}>
            What Pro does for each job
          </h2>
          <ProBenefits />
          <p className={s.bandNote}>
            {PRO_NO_PROMISE} {PRO_POWERED_BY}.
          </p>
        </div>
      </section>

      <section id="packs" className={`${s.section} ${s.tint}`} aria-labelledby="packs-title">
        <div className={s.wrap}>
          <ProSeen surface="pro_packs" />
          <h2 id="packs-title" className={s.h2}>
            {PRO_PACKS_TITLE}
          </h2>
          <p className={s.sub}>
            {PRO_PACKS_SUB}
            {!PRO_OPEN && " Packs are not on sale yet."}
          </p>
          <ProOffer start={PRO_LAUNCH_START} made={offer} open={PRO_OPEN} className={s.offer} />
          <ul className={s.packs}>
            {PRO_PACKS_SHOWN.map((pack) => (
              <li key={pack.id} className={pack.recommended ? `${s.pack} ${s.packHero} mi-trace` : s.pack} data-pro-pack={pack.id}>
                {pack.recommended && <ProPlay />}
                {pack.recommended && <p className={s.badge}>Recommended</p>}
                <h3 className={s.packName}>{pack.name}</h3>
                <p className={s.packFor}>{pack.bestFor}</p>
                <p className={s.packCvs}>
                  <strong>{tailorsIn(pack.credits)}</strong> fitted CVs
                </p>
                <span className={s.sheets} aria-hidden="true">
                  {Array.from({ length: tailorsIn(pack.credits) }, (_, i) => (
                    <i key={i} />
                  ))}
                </span>
                <p className={s.price}>
                  AED {pack.aed} <span>once</span>
                </p>
                <p className={s.perCv} data-pro-per>
                  <strong>{perTailor(pack)}</strong> for each fitted CV
                </p>
                <p className={s.packJobs}>
                  Or {jobPacksIn(pack.credits)} full job packs at {perJobPack(pack)} each: CV, cover letter and recruiter message.
                </p>
                <p className={s.credits}>Paid as {count(pack.credits)} credits</p>
                {PRO_OPEN ? (
                  <ProLink href={PRO_LINKS.buy} surface="pro_packs" className={pack.recommended ? s.primary : `${s.outline} mi-fill`} arrow={pack.recommended}>
                    Get {pack.name}
                  </ProLink>
                ) : (
                  <p className={s.packSoon}>{PRO_SOON_LABEL}</p>
                )}
              </li>
            ))}
          </ul>
          <ul className={s.facts} data-pro-facts>
            {PRO_PACK_FACTS.map((f) => (
              <li key={f.title}>
                <strong>{f.title}</strong>
                {f.body}
              </li>
            ))}
          </ul>
          {PRO_OPEN && (
            <p className={s.legal} data-pro-legal>
              {PRO_CREDITS_ARE} Buying a pack means you accept the <a href={PRO_LINKS.terms}>terms</a> and the <a href={PRO_LINKS.refunds}>refund rules</a>.
            </p>
          )}

          <div className={s.start} data-pro-steps>
            <h3 className={s.startTitle}>{PRO_STEPS_TITLE}</h3>
            <ol className={s.steps}>
              {proSteps(PRO_OPEN).map((step) => (
                <li key={step.title}>
                  <strong>{step.title}</strong>
                  <em>{step.tag}</em>
                  <span>{step.body}</span>
                </li>
              ))}
            </ol>
            {/* `pro_packs` means "a pack was chosen" once packs have buttons, so this one counts with the other free start then. */}
            <ProLink href={PRO_LINKS.tailor} surface={PRO_OPEN ? "pro_end" : "pro_packs"} className={s.primary} arrow>
              {PRO_CTA.tailor}
            </ProLink>
          </div>

          <div className={s.spendGrid}>
            <h3 className={s.h3}>How credits work</h3>
            <div>
              <dl className={s.spends} data-pro-spends>
                {spends.now.map((a) => (
                  <div key={a.id} className={s.spend}>
                    <dt>
                      {a.label}
                      <span>{a.detail}</span>
                    </dt>
                    <dd>{count(a.credits)} credits</dd>
                  </div>
                ))}
              </dl>
              {spends.later.map((a) => (
                <p key={a.id} className={s.later} data-pro-later>
                  <b>{PRO_SPEND_LATER}</b> <strong>{a.label}.</strong> {a.detail}
                </p>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className={s.section} aria-labelledby="dashboard-title">
        <div className={`${s.wrap} ${s.dashGrid}`}>
          <div>
            <h2 id="dashboard-title" className={s.h2}>
              Your applications in one place
            </h2>
            <p className={s.sub}>
              The CV you made for each job, the ad it was for and where it stands, with your credits on the same page. An account keeps your latest {PRO_APPLICATIONS_KEPT}.
            </p>
            <p className={s.sub} data-pro-dashboard-note>
              {dashboardNote(PRO_OPEN)}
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
                <th scope="col">With any pack</th>
              </tr>
            </thead>
            <tbody>
              {freeVsPro(PRO_OPEN).map((row) => (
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

      <section className={s.end} data-pro-end>
        <ProSeen surface="pro_end" />
        <div className={`${s.wrap} ${s.narrow}`}>
          <h2 className={s.h2}>Have a job ad open? Start with that one.</h2>
          <div className={s.ctas}>
            <ProLink href={PRO_LINKS.tailor} surface="pro_end" className={s.primary} arrow>
              {PRO_CTA.tailor}
            </ProLink>
          </div>
          <p className={s.status}>{proStatus(PRO_OPEN)}</p>
        </div>
      </section>
      <ProStickyCta note={PRO_OPEN ? "One payment, no subscription." : `${PRO_SOON_LABEL}. Tailoring is free within a daily limit.`} />
    </div>
  );
}
