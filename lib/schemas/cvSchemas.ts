import { z } from "zod";
import { ROLE_FAMILIES } from "../data/roleFamily";

export const personalSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  headline: z.string().optional().or(z.literal("")),
  email: z.string().email("Enter a valid email"),
  phone: z.string().optional().or(z.literal("")),
  location: z.string().optional().or(z.literal("")),
  website: z.string().optional().or(z.literal("")),
  linkedin: z.string().optional().or(z.literal("")),
  summary: z.string().optional().or(z.literal("")),
  photo: z.string().optional(),
  showPhoto: z.boolean().optional(),
  nationality: z.string().optional(),
  country: z.string().optional(),
  dateOfBirth: z.string().optional(),
  dateOfBirthHeld: z.string().optional(),
  nationalityHeld: z.string().optional(),
  drivingLicense: z.string().optional(),
  visaStatus: z.string().optional(),
  availability: z.string().optional(),
});

export const summarySchema = z.object({
  summary: z.string().min(30, "Aim for 30+ characters").optional().or(z.literal("")),
});

export const experienceSchema = z.object({
  experience: z
    .array(
      z.object({
        id: z.string(),
        company: z.string().min(1, "Company is required"),
        role: z.string().min(1, "Role is required"),
        location: z.string().optional().or(z.literal("")),
        startDate: z.string().min(1, "Start date is required"),
        endDate: z.string().optional().or(z.literal("")),
        isCurrent: z.boolean(),
        bullets: z.array(z.string().min(3, "Bullet is too short")).min(1, "Add at least one bullet"),
      })
    )
    .min(1, "Add at least one role"),
});

export const educationSchema = z.object({
  education: z
    .array(
      z.object({
        id: z.string(),
        school: z.string().min(1, "School is required"),
        degree: z.string().min(1, "Degree is required"),
        field: z.string().optional().or(z.literal("")),
        startDate: z.string().optional().or(z.literal("")),
        endDate: z.string().optional().or(z.literal("")),
        notes: z.string().optional().or(z.literal("")),
        location: z.string().optional().or(z.literal("")),
        attested: z.boolean().optional(),
        attestingBody: z.string().optional(),
      })
      // One year is enough, in either box (same rule as cvRequirements):
      // a degree with only its graduation year is a complete entry.
      .refine((e) => Boolean(e.startDate?.trim()) || Boolean(e.endDate?.trim()), {
        message: "Add a start or an end year",
        path: ["startDate"],
      })
    )
    .min(1, "Add at least one entry"),
});

export const skillsSchema = z.object({
  skills: z
    .array(
      z.object({
        id: z.string(),
        name: z.string().min(1, "Skill is required"),
        level: z.enum(["beginner", "intermediate", "advanced"]).optional(),
        category: z.enum(["technical", "general"]).optional(),
      })
    )
    .min(1, "Add at least one skill"),
});

export const languagesSchema = z.object({
  languages: z.array(
    z.object({
      id: z.string(),
      name: z.string().min(1, "Language is required"),
      level: z
        .enum([
          "elementary",
          "conversational",
          "professional",
          "full_professional",
          "native",
          "beginner",
          "intermediate",
          "advanced",
          // v1→v2 migration output (see lib/types/cv.ts LanguageLevel) —
          // without it, migrated users failed languages validation.
          "fluent",
        ])
        .optional(),
    })
  ),
});

export const certificationsSchema = z.object({
  certifications: z.array(
    z.object({
      id: z.string(),
      name: z.string().min(1, "Certification is required"),
      issuer: z.string().min(1, "Issuer is required"),
      date: z.string().optional().or(z.literal("")),
    })
  ),
});

export const projectsSchema = z.object({
  projects: z.array(
    z.object({
      id: z.string(),
      name: z.string().min(1, "Project name is required"),
      link: z.string().optional().or(z.literal("")),
      bullets: z.array(z.string().min(3, "Bullet is too short")).min(1, "Add at least one bullet"),
    })
  ),
});

export const boardSchema = z.object({
  board: z.array(
    z.object({
      id: z.string(),
      organisation: z.string(),
      role: z.string(),
      startDate: z.string().optional().or(z.literal("")),
      endDate: z.string().optional().or(z.literal("")),
      isCurrent: z.boolean().optional(),
      bullets: z.array(z.string()),
    }),
  ),
});

export const settingsSchema = z.object({
  templateId: z.string().min(1),
  accentColor: z.string().optional(),
  domain: z.enum(ROLE_FAMILIES).optional(),
  domainSource: z.enum(["inferred", "user"]).optional(),
  seniority: z.enum(["entry", "mid", "senior"]).optional(),
  fontScale: z.number().optional(),
  pageMargins: z.number().optional(),
  fontSize: z.number().optional(),
  lineHeight: z.number().optional(),
  sectionSpacing: z.number().optional(),
  sectionOrder: z.array(z.string()).optional(),
});

export const cvSchema = z.object({
  personal: personalSchema,
  experience: experienceSchema.shape.experience,
  education: educationSchema.shape.education,
  skills: skillsSchema.shape.skills,
  languages: languagesSchema.shape.languages,
  certifications: certificationsSchema.shape.certifications,
  projects: projectsSchema.shape.projects,
  board: boardSchema.shape.board.optional(),
  settings: settingsSchema,
});
