import type React from "react";
import type { CvData, PlanTier } from "../types/cv";
import { formatLanguageLevel } from "../language";
import { formatDateRange, normalizeHref } from "../utils/format";
import { meaningfulProjects } from "../utils/projects";
import { titledBlocks } from "../utils/board";
import { meaningfulExperience } from "../utils/experience";
import {
  attestedLabel,
  educationTitle,
  meaningfulEducation, schoolLine } from "../utils/education";
import { getEssentialChips } from "../utils/essentials";
import { skillGroups } from "../utils/skills";
import { resolveTheme } from "./theme";
import { bulletLiProps } from "./utils";
import { fitNameCss } from "../pdf/lineBreaks";
import { Breakable, breakAtSeparators } from "./breakable";

/**
 * "Sandstone" — warm beige left sidebar with a profile photo, inspired by the
 * founder's cvtoolspro "Rotterdam" reference. The sidebar leads with a PERSONAL
 * DETAILS block (nationality / visa / DOB / availability) — the fields UAE
 * recruiters screen first — plus contact and languages. The sidebar background
 * IS the accent (default beige), so a custom colour recolours the band; all
 * sidebar text uses contrast-safe onAccent/onAccentMuted and main-column
 * headings use accentText, so any accent stays readable. Distinct from Onyx
 * (dark, summary-in-sidebar): here "About Me" opens the main column.
 */

const shortenDisplayUrl = (value: string): string => {
  const cleaned = value
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "");
  if (!cleaned) return value.trim();
  const [domain, ...pathParts] = cleaned.split("/");
  if (pathParts.length === 0) return domain;
  const maxSegments = domain.toLowerCase().includes("linkedin.com") ? 2 : 1;
  const kept = pathParts.filter(Boolean).slice(0, maxSegments);
  return kept.length > 0 ? `${domain}/${kept.join("/")}` : domain;
};

const shouldShowProjectLink = (value?: string): boolean => {
  const normalized = value?.trim();
  if (!normalized) return false;
  return normalized.toLowerCase() !== "no link was pasted";
};

const SideLabel = ({
  children,
  color,
  fontScale = 1,
}: {
  children: React.ReactNode;
  color: string;
  fontScale?: number;
}) => (
  <div
    style={{
      fontSize: `${9 * fontScale}px`,
      fontWeight: 700,
      letterSpacing: "0.14em",
      color,
      marginBottom: "7px",
      textTransform: "uppercase" as const,
    }}
  >
    {children}
  </div>
);

const MainHeading = ({
  children,
  accent,
  isFirst = false,
  fontScale = 1,
  spaceScale = 1,
}: {
  children: React.ReactNode;
  accent: string;
  isFirst?: boolean;
  fontScale?: number;
  spaceScale?: number;
}) => (
  <div
    style={{
      marginTop: isFirst ? 0 : `${18 * spaceScale}px`,
      borderBottom: `1.5px solid ${accent}`,
      paddingBottom: "3px",
      marginBottom: "9px",
    }}
  >
    <span
      style={{
        fontSize: `${11 * fontScale}px`,
        fontWeight: 700,
        letterSpacing: "0.1em",
        color: "#292524",
        textTransform: "uppercase" as const,
      }}
    >
      {children}
    </span>
  </div>
);

export const SandstoneTemplate = ({
  data,
}: {
  data: CvData;
  plan?: PlanTier;
}) => {
  const firstName = data.personal.firstName?.trim() || "First";
  const lastName = data.personal.lastName?.trim() || "Last";
  const headline = data.personal.headline?.trim() || "";
  const theme = resolveTheme(data.settings, "#ECE3D2");
  const { accent, accentText, onAccent, onAccentMuted } = theme;
  const m = theme.marginScale;
  const fs = theme.fontScale;
  const ls = theme.lineScale;
  const sp = theme.spaceScale;

  const experience = meaningfulExperience(data.experience);
  const education = meaningfulEducation(data.education);
  const projects = meaningfulProjects(data.projects);
  const essentialChips = getEssentialChips(data.personal);

  const hasSummary = Boolean(data.personal.summary?.trim());
  const hasSkills = data.skills.length > 0;
  const hasLanguages = data.languages.length > 0;
  const hasCertifications = data.certifications.length > 0;
  const hasExperience = experience.length > 0;
  const hasEducation = education.length > 0;
  const showPhoto = Boolean(
    data.personal.photo && data.personal.showPhoto && theme.photoVisible,
  );

  const bandBorder =
    onAccent === "#FFFFFF" ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.10)";

  const personalDetails = [
    ...essentialChips.map((c) => ({ label: c.label, value: c.value })),
    data.personal.dateOfBirth?.trim()
      ? { label: "Date of birth", value: data.personal.dateOfBirth.trim() }
      : null,
  ].filter(Boolean) as Array<{ label: string; value: string }>;

  const contactItems = [
    data.personal.email?.trim()
      ? { text: data.personal.email.trim(), href: `mailto:${data.personal.email.trim()}` }
      : null,
    data.personal.phone?.trim()
      ? { text: data.personal.phone.trim(), href: `tel:${data.personal.phone.trim()}` }
      : null,
    data.personal.location?.trim() ? { text: data.personal.location.trim() } : null,
    data.personal.linkedin?.trim()
      ? { text: shortenDisplayUrl(data.personal.linkedin), href: normalizeHref(data.personal.linkedin) }
      : null,
    data.personal.website?.trim()
      ? { text: shortenDisplayUrl(data.personal.website), href: normalizeHref(data.personal.website) }
      : null,
  ].filter(Boolean) as Array<{ text: string; href?: string }>;

  return (
    <div
      className="cv-bidi"
      style={{
        display: "flex",
        flexDirection: "row",
        width: "794px",
        minHeight: "1123px",
        backgroundColor: "#ffffff",
        fontFamily: theme.fontFamily,
        fontSize: `${11 * fs}px`,
      }}
    >
      {/* ── Accent band sidebar ── */}
      <div
        style={{
          width: "230px",
          flexShrink: 0,
          backgroundColor: accent,
          padding: "30px 22px",
          boxSizing: "border-box" as const,
          color: onAccentMuted,
        }}
      >
        {showPhoto && data.personal.photo && (
          <div style={{ display: "flex", justifyContent: "center", marginBottom: "16px" }}>
            <div
              style={{
                width: 110,
                height: 110,
                borderRadius: data.settings.photoShape === "square" ? 10 : "50%",
                overflow: "hidden",
                border: `3px solid ${bandBorder}`,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={data.personal.photo}
                alt={`${firstName} ${lastName}`}
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            </div>
          </div>
        )}

        {/* The band is 230px with 22px of padding. One word wider than that is set a little smaller, as the PDF sets it (F50), and is cut mid-word only where the PDF cuts it. */}
        <div style={{ ...fitNameCss(`${firstName} ${lastName}`, { width: 186, size: 20 * fs, face: data.settings.fontFamily ?? "sans", bold: true, slack: 11 }), fontWeight: 700, color: onAccent, textAlign: "center", lineHeight: 1.2 * ls }}>
          {firstName} {lastName}
        </div>
        {headline && (
          <div
            style={{
              fontSize: `${11 * fs}px`,
              color: onAccentMuted,
              fontWeight: 600,
              marginTop: "4px",
              textAlign: "center",
              lineHeight: 1.4 * ls,
              paddingBottom: "14px",
              borderBottom: `1px solid ${bandBorder}`,
              marginBottom: "14px",
            }}
          >
            {headline}
          </div>
        )}

        {personalDetails.length > 0 && (
          <div style={{ marginBottom: `${18 * sp}px` }}>
            <SideLabel color={onAccentMuted} fontScale={fs}>Personal Details</SideLabel>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {personalDetails.map((d) => (
                <div key={d.label} style={{ fontSize: `${10 * fs}px`, lineHeight: 1.4 * ls }}>
                  <div style={{ color: onAccentMuted, fontWeight: 700, fontSize: `${8.5 * fs}px`, letterSpacing: "0.04em", textTransform: "uppercase" }}>
                    {d.label}
                  </div>
                  <div style={{ color: onAccent }}>{d.value}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {contactItems.length > 0 && (
          <div style={{ marginBottom: `${18 * sp}px` }}>
            <SideLabel color={onAccentMuted} fontScale={fs}>Contact</SideLabel>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              {contactItems.map((item, i) =>
                item.href ? (
                  <a
                    key={i}
                    href={item.href}
                    style={{ fontSize: `${10 * fs}px`, color: onAccentMuted, lineHeight: 1.5 * ls, ...breakAtSeparators, textDecoration: "none" }}
                  >
                    <Breakable text={item.text} />
                  </a>
                ) : (
                  <span key={i} style={{ fontSize: `${10 * fs}px`, color: onAccentMuted, lineHeight: 1.5 * ls }}>
                    {item.text}
                  </span>
                ),
              )}
            </div>
          </div>
        )}

        {hasLanguages && (
          <div>
            <SideLabel color={onAccentMuted} fontScale={fs}>Languages</SideLabel>
            <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
              {data.languages.map((lang) => (
                <div key={lang.id} style={{ fontSize: `${10 * fs}px`, color: onAccentMuted, lineHeight: 1.5 * ls }}>
                  <span style={{ fontWeight: 700, color: onAccent }}>{lang.name}</span>
                  {lang.level ? ` — ${formatLanguageLevel(lang.level)}` : ""}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Main column ── */}
      <div style={{ flex: 1, minWidth: 0, padding: `${30 * m}px ${30 * m}px`, boxSizing: "border-box" as const }}>
        {hasSummary && (
          <section>
            <MainHeading accent={accentText} isFirst fontScale={fs} spaceScale={sp}>
              About Me
            </MainHeading>
            <p style={{ fontSize: `${11 * fs}px`, color: "#44403C", lineHeight: 1.6 * ls, margin: 0 }}>
              {data.personal.summary!.trim()}
            </p>
          </section>
        )}

        {hasExperience && (
          <section>
            <MainHeading accent={accentText} isFirst={!hasSummary} fontScale={fs} spaceScale={sp}>
              Work Experience
            </MainHeading>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {experience.map((role) => (
                <div key={role.id} style={{ pageBreakInside: "avoid" as const, breakInside: "avoid" as const }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <span style={{ fontSize: `${12 * fs}px`, fontWeight: 700, color: "#292524" }}>
                      {role.role?.trim() || "Role"}
                    </span>
                    <span style={{ fontSize: `${10 * fs}px`, color: "#78716C", whiteSpace: "nowrap" as const, marginLeft: "8px", flexShrink: 0 }}>
                      {formatDateRange(role.startDate, role.endDate, role.isCurrent)}
                    </span>
                  </div>
                  {(role.company || role.location) && (
                    <div style={{ fontSize: `${11 * fs}px`, color: accentText, fontWeight: 600, marginTop: "1px" }}>
                      {role.company?.trim() || ""}
                      {role.company?.trim() && role.location?.trim() ? " · " : ""}
                      <span style={{ color: "#78716C", fontWeight: 400 }}>{role.location?.trim() || ""}</span>
                    </div>
                  )}
                  {role.bullets.filter(Boolean).length > 0 && (
                    <ul style={{ margin: "4px 0 0 0", paddingLeft: "14px", listStyleType: "disc" }}>
                      {role.bullets.filter(Boolean).map((bullet, i) => (
                        <li key={i} {...bulletLiProps(bullet, "14px", { fontSize: `${11 * fs}px`, color: "#44403C", lineHeight: 1.55 * ls })}>
                          {bullet}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {hasEducation && (
          <section>
            <MainHeading accent={accentText} isFirst={!hasSummary && !hasExperience} fontScale={fs} spaceScale={sp}>
              Education
            </MainHeading>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {education.map((edu) => (
                <div key={edu.id} style={{ pageBreakInside: "avoid" as const, breakInside: "avoid" as const }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <span style={{ fontSize: `${11.5 * fs}px`, fontWeight: 700, color: "#292524" }}>
                      {educationTitle(edu.degree, edu.field, " — ")}
                    </span>
                    <span style={{ fontSize: `${10 * fs}px`, color: "#78716C", whiteSpace: "nowrap" as const, marginLeft: "8px", flexShrink: 0 }}>
                      {formatDateRange(edu.startDate, edu.endDate)}
                    </span>
                  </div>
                  {schoolLine(edu) && (
                    <div style={{ fontSize: `${11 * fs}px`, color: accentText, fontWeight: 600, marginTop: "1px" }}>
                      {schoolLine(edu)}
                    </div>
                  )}
                  {edu.attested && edu.attestingBody?.trim() && (
                    <div style={{ fontSize: `${9.5 * fs}px`, color: "#15803d", marginTop: "1px" }}>
                      {attestedLabel(edu.attestingBody)}
                    </div>
                  )}
                  {edu.notes?.trim() && (
                    <div style={{ fontSize: `${10 * fs}px`, color: "#78716C", marginTop: "1px" }}>{edu.notes.trim()}</div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Skills, then Technical Skills under their own heading (backlog F4) */}
        {hasSkills &&
          skillGroups(data.skills).map((group) => (
            <section key={group.key}>
              <MainHeading
                accent={accentText}
                isFirst={group.key === "skills" && !hasSummary && !hasExperience && !hasEducation}
                fontScale={fs}
                spaceScale={sp}
              >
                {group.title}
              </MainHeading>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {group.skills.map((skill) => (
                  <span
                    key={skill.id}
                    style={{
                      fontSize: `${10.5 * fs}px`,
                      color: "#44403C",
                      background: "#F5F0E6",
                      border: "1px solid #E2D8C4",
                      borderRadius: "4px",
                      padding: "2px 9px",
                    }}
                  >
                    {skill.name}
                  </span>
                ))}
              </div>
            </section>
          ))}

        {hasCertifications && (
          <section>
            <MainHeading accent={accentText} isFirst={!hasSummary && !hasExperience && !hasEducation && !hasSkills} fontScale={fs} spaceScale={sp}>
              Certifications
            </MainHeading>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              {data.certifications.map((cert) => (
                <div key={cert.id} style={{ fontSize: `${11 * fs}px`, color: "#44403C", lineHeight: 1.45 * ls }}>
                  <span style={{ fontWeight: 600, color: "#292524" }}>{cert.name.trim()}</span>
                  <span style={{ color: "#78716C" }}>
                    {cert.issuer ? ` | ${cert.issuer.trim()}` : ""}
                    {cert.date ? ` | ${cert.date.trim()}` : ""}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {titledBlocks(data.board, projects).map(([blockTitle, projects]) => (
          <section key={blockTitle}>
            <MainHeading
              accent={accentText}
              isFirst={!hasSummary && !hasExperience && !hasEducation && !hasSkills && !hasCertifications}
              fontScale={fs}
              spaceScale={sp}
            >
              {blockTitle}
            </MainHeading>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {projects.map((project) => {
                const bullets = (project.bullets ?? []).filter(Boolean);
                return (
                  <div key={project.id} style={{ pageBreakInside: "avoid" as const, breakInside: "avoid" as const }}>
                    <div style={{ fontSize: `${11.5 * fs}px`, fontWeight: 700, color: "#292524" }}>
                      {project.name?.trim() || "Project"}
                      {shouldShowProjectLink(project.link) && (
                        <span style={{ marginLeft: "6px", fontSize: `${10 * fs}px`, fontWeight: 400, color: accentText }}>
                          {shortenDisplayUrl(project.link!.trim())}
                        </span>
                      )}
                    </div>
                    {bullets.length > 0 && (
                      <ul style={{ margin: "3px 0 0 0", paddingLeft: "14px", listStyleType: "disc" }}>
                        {bullets.map((b, i) => (
                          <li key={i} {...bulletLiProps(b, "14px", { fontSize: `${11 * fs}px`, color: "#44403C", lineHeight: 1.55 * ls })}>
                            {b}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
