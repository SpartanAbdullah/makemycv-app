import type { CvData, PlanTier } from "../types/cv";
import { formatLanguageLevel } from "../language";
import { getFullName, bulletLiProps } from "./utils";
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
import { Breakable, breakAtSeparators } from "./breakable";
import { ARABIC_NAME_LINE_HEIGHT, containsArabic } from "../pdf/arabicText";

// ── Helpers ──────────────────────────────────────────────────────────────────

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

// ── Sub-components ───────────────────────────────────────────────────────────

const SidebarHeading = ({
  children,
  theme,
}: {
  children: string;
  theme: ReturnType<typeof resolveTheme>;
}) => (
  <div
    style={{
      fontSize: `${9 * theme.fontScale}px`,
      fontWeight: 700,
      letterSpacing: "0.1em",
      color: "rgba(255,255,255,0.5)",
      textTransform: "uppercase" as const,
      marginBottom: "6px",
      marginTop: `${18 * theme.spaceScale}px`,
    }}
  >
    {children}
  </div>
);

const MainHeading = ({
  children,
  theme,
}: {
  children: string;
  theme: ReturnType<typeof resolveTheme>;
}) => (
  <div
    style={{
      marginTop: `${18 * theme.spaceScale}px`,
      marginBottom: "6px",
    }}
  >
    <h2
      style={{
        fontSize: `${10 * theme.fontScale}px`,
        fontWeight: 700,
        letterSpacing: "0.08em",
        color: "#1E293B",
        textTransform: "uppercase" as const,
        paddingBottom: "3px",
        borderBottom: "1px solid #E2E8F0",
        margin: 0,
      }}
    >
      {children}
    </h2>
  </div>
);

// ── Corporate Sidebar Template ───────────────────────────────────────────────

export const CorpSidebarTemplate = ({
  data,
}: {
  data: CvData;
  plan?: PlanTier;
}) => {
  const name = getFullName(data) || "Your Name";
  const headline = data.personal.headline?.trim() || "";
  const theme = resolveTheme(data.settings, "#0F172A");
  const m = theme.marginScale;
  const { onAccent, onAccentMuted } = theme;

  const contactItems: Array<{ label: string; value: string; href?: string }> =
    [];
  if (data.personal.email?.trim())
    contactItems.push({
      label: "Email",
      value: data.personal.email.trim(),
      href: `mailto:${data.personal.email.trim()}`,
    });
  if (data.personal.phone?.trim())
    contactItems.push({
      label: "Phone",
      value: data.personal.phone.trim(),
      href: `tel:${data.personal.phone.trim()}`,
    });
  if (data.personal.location?.trim())
    contactItems.push({
      label: "Location",
      value: data.personal.location.trim(),
    });
  if (data.personal.linkedin?.trim())
    contactItems.push({
      label: "LinkedIn",
      value: shortenDisplayUrl(data.personal.linkedin),
      href: normalizeHref(data.personal.linkedin),
    });
  if (data.personal.website?.trim())
    contactItems.push({
      label: "Web",
      value: shortenDisplayUrl(data.personal.website),
      href: normalizeHref(data.personal.website),
    });
  if (data.personal.dateOfBirth?.trim())
    contactItems.push({
      label: "DOB",
      value: data.personal.dateOfBirth.trim(),
    });

  const essentialChips = getEssentialChips(data.personal);

  const hasSummary = Boolean(data.personal.summary?.trim());
  const experience = meaningfulExperience(data.experience);
  const education = meaningfulEducation(data.education);
  const hasExperience = experience.length > 0;
  const hasEducation = education.length > 0;
  const hasSkills = data.skills.length > 0;
  const hasLanguages = data.languages.length > 0;
  const hasCertifications = data.certifications.length > 0;
  const projects = meaningfulProjects(data.projects);

  const showPhoto = Boolean(
    data.personal.photo && data.personal.showPhoto && theme.photoVisible,
  );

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
        fontSize: `${11 * theme.fontScale}px`,
      }}
    >
      {/* ── Main Content (Left) ── */}
      <div
        style={{
          flex: 1,
          minWidth: 0,
          padding: `${36 * m}px ${28 * m}px ${36 * m}px ${32 * m}px`,
          boxSizing: "border-box" as const,
        }}
      >
        {/* Name + headline in main area */}
        <div style={{ marginBottom: "16px" }}>
          <div
            style={{
              fontSize: `${26 * theme.fontScale}px`,
              fontWeight: 700,
              color: "#0F172A",
              letterSpacing: "-0.3px",
              lineHeight: (containsArabic(name) ? ARABIC_NAME_LINE_HEIGHT : 1.15) * theme.lineScale,
            }}
          >
            {name}
          </div>
          {headline && (
            <div
              style={{
                fontSize: `${12 * theme.fontScale}px`,
                fontWeight: 500,
                color: "#64748B",
                marginTop: "4px",
              }}
            >
              {headline}
            </div>
          )}
          <div
            style={{
              borderBottom: `2px solid ${theme.accentText}`,
              marginTop: "10px",
            }}
          />
        </div>

        {/* Summary */}
        {hasSummary && (
          <section>
            <MainHeading theme={theme}>Summary</MainHeading>
            <p
              style={{
                fontSize: `${11 * theme.fontScale}px`,
                color: "#374151",
                lineHeight: 1.6 * theme.lineScale,
                margin: 0,
              }}
            >
              {data.personal.summary!.trim()}
            </p>
          </section>
        )}

        {/* Experience */}
        {hasExperience && (
          <section>
            <MainHeading theme={theme}>Experience</MainHeading>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              {experience.map((role) => (
                <div
                  key={role.id}
                  style={{
                    pageBreakInside: "avoid" as const,
                    breakInside: "avoid" as const,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                    }}
                  >
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: `${11.5 * theme.fontScale}px`,
                        color: "#0F172A",
                      }}
                    >
                      {role.role?.trim() || "Role"}
                    </span>
                    <span
                      style={{
                        fontSize: `${10 * theme.fontScale}px`,
                        color: "#64748B",
                        flexShrink: 0,
                        paddingLeft: "8px",
                        whiteSpace: "nowrap" as const,
                      }}
                    >
                      {formatDateRange(
                        role.startDate,
                        role.endDate,
                        role.isCurrent,
                      )}
                    </span>
                  </div>
                  {(role.company || role.location) && (
                    <div
                      style={{
                        fontSize: `${10.5 * theme.fontScale}px`,
                        color: "#475569",
                        marginTop: "1px",
                        marginBottom: "3px",
                      }}
                    >
                      {role.company?.trim() || ""}
                      {role.company?.trim() && role.location?.trim()
                        ? " | "
                        : ""}
                      {role.location?.trim() || ""}
                    </div>
                  )}
                  {role.bullets.filter(Boolean).length > 0 && (
                    <ul
                      style={{
                        listStyleType: "disc",
                        paddingLeft: "14px",
                        margin: 0,
                      }}
                    >
                      {role.bullets
                        .filter(Boolean)
                        .map((bullet, i) => (
                          <li
                            key={i}
                            {...bulletLiProps(bullet, "14px", {
                              fontSize: `${10.5 * theme.fontScale}px`,
                              color: "#374151",
                              lineHeight: 1.5 * theme.lineScale,
                            })}
                          >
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

        {/* Education */}
        {hasEducation && (
          <section>
            <MainHeading theme={theme}>Education</MainHeading>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              {education.map((edu) => (
                <div
                  key={edu.id}
                  style={{
                    pageBreakInside: "avoid" as const,
                    breakInside: "avoid" as const,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                    }}
                  >
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: `${11 * theme.fontScale}px`,
                        color: "#0F172A",
                      }}
                    >
                      {educationTitle(edu.degree, edu.field, " \u2014 ")}
                    </span>
                    <span
                      style={{
                        fontSize: `${10 * theme.fontScale}px`,
                        color: "#64748B",
                        flexShrink: 0,
                        paddingLeft: "8px",
                        whiteSpace: "nowrap" as const,
                      }}
                    >
                      {formatDateRange(edu.startDate, edu.endDate)}
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      marginTop: "1px",
                    }}
                  >
                    <span
                      style={{
                        fontSize: `${10.5 * theme.fontScale}px`,
                        color: "#475569",
                      }}
                    >
                      {schoolLine(edu) || ""}
                    </span>
                    {edu.attested && (
                      <span
                        style={{
                          fontSize: `${8 * theme.fontScale}px`,
                          color: "#15803d",
                          border: "1px solid #BBF7D0",
                          borderRadius: "3px",
                          padding: "1px 4px",
                          lineHeight: 1.4 * theme.lineScale,
                          flexShrink: 0,
                        }}
                      >
                        {attestedLabel(edu.attestingBody)}
                      </span>
                    )}
                  </div>
                  {edu.notes?.trim() && (
                    <div
                      style={{
                        fontSize: `${10 * theme.fontScale}px`,
                        color: "#64748B",
                        marginTop: "1px",
                      }}
                    >
                      {edu.notes.trim()}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Projects */}
        {titledBlocks(data.board, projects).map(([blockTitle, projects]) => (
          <section key={blockTitle}>
            <MainHeading theme={theme}>{blockTitle}</MainHeading>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              {projects.map((project) => {
                const bullets = (project.bullets ?? []).filter(Boolean);
                const showLink = shouldShowProjectLink(project.link);
                return (
                  <div
                    key={project.id}
                    style={{
                      pageBreakInside: "avoid" as const,
                      breakInside: "avoid" as const,
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: `${11 * theme.fontScale}px`,
                        color: "#0F172A",
                      }}
                    >
                      {project.name?.trim() || "Project"}
                    </div>
                    {showLink && (
                      <div
                        style={{
                          fontSize: `${9.5 * theme.fontScale}px`,
                          color: "#64748B",
                          marginTop: "1px",
                        }}
                      >
                        <a
                          href={normalizeHref(project.link)}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            color: "#64748B",
                            textDecoration: "underline",
                          }}
                        >
                          {project.link!.trim()}
                        </a>
                      </div>
                    )}
                    {bullets.length > 0 && (
                      <ul
                        style={{
                          listStyleType: "disc",
                          paddingLeft: "14px",
                          margin: "2px 0 0 0",
                        }}
                      >
                        {bullets.map((bullet, i) => (
                          <li
                            key={i}
                            {...bulletLiProps(bullet, "14px", {
                              fontSize: `${10.5 * theme.fontScale}px`,
                              color: "#374151",
                              lineHeight: 1.5 * theme.lineScale,
                            })}
                          >
                            {bullet}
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

      {/* ── Right Sidebar (Dark) ── */}
      <div
        style={{
          width: "220px",
          flexShrink: 0,
          backgroundColor: theme.accent,
          minHeight: "100%",
          padding: "36px 20px",
          boxSizing: "border-box" as const,
        }}
      >
        {/* Photo */}
        {showPhoto && data.personal.photo && (
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              marginBottom: "16px",
            }}
          >
            <div
              style={{
                width: 80,
                height: 80,
                borderRadius:
                  data.settings.photoShape === "square" ? 8 : "50%",
                overflow: "hidden",
                border: "2.5px solid rgba(255,255,255,0.15)",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={data.personal.photo}
                alt={name}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  display: "block",
                }}
              />
            </div>
          </div>
        )}

        {/* Contact */}
        {contactItems.length > 0 && (
          <div>
            <SidebarHeading theme={theme}>Contact</SidebarHeading>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "4px",
              }}
            >
              {contactItems.map((item, i) => (
                <div key={i}>
                  <div
                    style={{
                      fontSize: `${8 * theme.fontScale}px`,
                      fontWeight: 600,
                      color: "rgba(255,255,255,0.4)",
                      textTransform: "uppercase" as const,
                      letterSpacing: "0.05em",
                      lineHeight: 1.4 * theme.lineScale,
                    }}
                  >
                    {item.label}
                  </div>
                  {item.href ? (
                    <a
                      href={item.href}
                      style={{
                        fontSize: `${10 * theme.fontScale}px`,
                        color: onAccentMuted,
                        lineHeight: 1.5 * theme.lineScale,
                        ...breakAtSeparators,
                        textDecoration: "underline",
                      }}
                    >
                      <Breakable text={item.value} />
                    </a>
                  ) : (
                    <div
                      style={{
                        fontSize: `${10 * theme.fontScale}px`,
                        color: onAccentMuted,
                        lineHeight: 1.5 * theme.lineScale,
                        ...breakAtSeparators,
                      }}
                    >
                      <Breakable text={item.value} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Personal */}
        {essentialChips.length > 0 && (
          <div>
            <SidebarHeading theme={theme}>Personal</SidebarHeading>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "4px",
              }}
            >
              {essentialChips.map((chip) => (
                <div key={chip.label}>
                  <div
                    style={{
                      fontSize: `${8 * theme.fontScale}px`,
                      fontWeight: 600,
                      color: "rgba(255,255,255,0.4)",
                      textTransform: "uppercase" as const,
                      letterSpacing: "0.05em",
                      lineHeight: 1.4 * theme.lineScale,
                    }}
                  >
                    {chip.label}
                  </div>
                  <div
                    style={{
                      fontSize: `${10 * theme.fontScale}px`,
                      color: onAccentMuted,
                      lineHeight: 1.5 * theme.lineScale,
                    }}
                  >
                    {chip.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Skills, then Technical Skills under their own heading (backlog F4) */}
        {hasSkills &&
          skillGroups(data.skills).map((group) => (
            <div key={group.key}>
              <SidebarHeading theme={theme}>{group.title}</SidebarHeading>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap" as const,
                  gap: "3px",
                }}
              >
                {group.skills.map((skill) => (
                  <span
                    key={skill.id}
                    style={{
                      fontSize: `${9 * theme.fontScale}px`,
                      color: onAccentMuted,
                      backgroundColor: "rgba(255,255,255,0.08)",
                      borderRadius: "3px",
                      padding: "2px 6px",
                      lineHeight: 1.5 * theme.lineScale,
                    }}
                  >
                    {skill.name}
                  </span>
                ))}
              </div>
            </div>
          ))}

        {/* Languages */}
        {hasLanguages && (
          <div>
            <SidebarHeading theme={theme}>Languages</SidebarHeading>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "2px",
              }}
            >
              {data.languages.map((lang) => (
                <div
                  key={lang.id}
                  style={{
                    fontSize: `${10 * theme.fontScale}px`,
                    color: onAccentMuted,
                    lineHeight: 1.6 * theme.lineScale,
                  }}
                >
                  <span style={{ fontWeight: 600 }}>{lang.name}</span>
                  {lang.level
                    ? ` — ${formatLanguageLevel(lang.level)}`
                    : ""}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Certifications */}
        {hasCertifications && (
          <div>
            <SidebarHeading theme={theme}>Certifications</SidebarHeading>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "5px",
              }}
            >
              {data.certifications.map((cert) => (
                <div key={cert.id}>
                  <div
                    style={{
                      fontSize: `${10 * theme.fontScale}px`,
                      fontWeight: 700,
                      color: onAccent,
                      lineHeight: 1.4 * theme.lineScale,
                    }}
                  >
                    {cert.name}
                  </div>
                  {(cert.issuer || cert.date) && (
                    <div
                      style={{
                        fontSize: `${9 * theme.fontScale}px`,
                        color: onAccentMuted,
                        lineHeight: 1.4 * theme.lineScale,
                      }}
                    >
                      {[cert.issuer?.trim(), cert.date?.trim()]
                        .filter(Boolean)
                        .join(" \u00B7 ")}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
