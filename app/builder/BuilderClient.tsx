"use client";

import FixQueuePanel from "../../components/builder/FixQueuePanel";
import { useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BuilderShell } from "../../components/builder/BuilderShell";
import ImportFromReportBanner from "../../components/builder/ImportFromReportBanner";
import { PersonalStep } from "../../components/builder/steps/PersonalStep";
import { UAEEssentialsStep } from "../../components/builder/steps/UAEEssentialsStep";
import { SummaryStep } from "../../components/builder/steps/SummaryStep";
import { ExperienceStep } from "../../components/builder/steps/ExperienceStep";
import { EducationStep } from "../../components/builder/steps/EducationStep";
import { SkillsStep } from "../../components/builder/steps/SkillsStep";
import { LanguagesStep } from "../../components/builder/steps/LanguagesStep";
import { CertificationsStep } from "../../components/builder/steps/CertificationsStep";
import { ProjectsStep } from "../../components/builder/steps/ProjectsStep";
import { ReviewStep } from "../../components/builder/steps/ReviewStep";
import { builderSteps } from "../../lib/utils/steps";

const stepIds = builderSteps.map((step) => step.id);

export const BuilderClient = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const current = searchParams.get("step") || "personal";
  const stepId = stepIds.includes(current as never) ? current : "personal";

  const stepIndex = useMemo(
    () => builderSteps.findIndex((step) => step.id === stepId),
    [stepId],
  );

  const goToStep = (id: string) => {
    router.push(`/builder?step=${id}`);
  };

  const nextStep = builderSteps[stepIndex + 1]?.id;
  const prevStep = builderSteps[stepIndex - 1]?.id;

  return (
    // One screen tall: what is drawn above the builder (the report banner,
    // the fix queue) takes its height and the builder gets the rest, so the
    // queue's buttons stay on screen while a field is edited.
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh" }}>
      <ImportFromReportBanner />
      {/* The report's fix queue (checker 3A): drawn only after a report's CV
          was imported in this tab. */}
      <FixQueuePanel stepId={stepId} onStepChange={goToStep} />
      <div style={{ flex: "1 1 0", minHeight: 0, ["--builder-h" as string]: "100%" }}>
      <BuilderShell stepId={stepId} onStepChange={goToStep}>
      {stepId === "personal" && (
        <PersonalStep onNext={() => goToStep(nextStep || "uaeEssentials")} />
      )}
      {stepId === "uaeEssentials" && (
        <UAEEssentialsStep
          onNext={() => goToStep(nextStep || "summary")}
          onBack={() => goToStep(prevStep || "personal")}
          onSkip={() => goToStep(nextStep || "summary")}
        />
      )}
      {stepId === "summary" && (
        <SummaryStep
          onNext={() => goToStep(nextStep || "experience")}
          onBack={() => goToStep(prevStep || "uaeEssentials")}
          onSkip={() => goToStep(nextStep || "experience")}
        />
      )}
      {stepId === "experience" && (
        <ExperienceStep
          onNext={() => goToStep(nextStep || "education")}
          onBack={() => goToStep(prevStep || "summary")}
          onSkip={() => goToStep(nextStep || "education")}
        />
      )}
      {stepId === "education" && (
        <EducationStep
          onNext={() => goToStep(nextStep || "skills")}
          onBack={() => goToStep(prevStep || "experience")}
          onSkip={() => goToStep(nextStep || "skills")}
        />
      )}
      {stepId === "skills" && (
        <SkillsStep
          onNext={() => goToStep(nextStep || "languages")}
          onBack={() => goToStep(prevStep || "education")}
          onSkip={() => goToStep(nextStep || "languages")}
        />
      )}
      {stepId === "languages" && (
        <LanguagesStep
          onNext={() => goToStep(nextStep || "certifications")}
          onBack={() => goToStep(prevStep || "skills")}
          onSkip={() => goToStep(nextStep || "certifications")}
        />
      )}
      {stepId === "certifications" && (
        <CertificationsStep
          onNext={() => goToStep(nextStep || "projects")}
          onBack={() => goToStep(prevStep || "languages")}
          onSkip={() => goToStep(nextStep || "projects")}
        />
      )}
      {stepId === "projects" && (
        <ProjectsStep
          onNext={() => goToStep(nextStep || "review")}
          onBack={() => goToStep(prevStep || "certifications")}
          onSkip={() => goToStep(nextStep || "review")}
        />
      )}
      {stepId === "review" && (
        <ReviewStep onBack={() => goToStep(prevStep || "projects")} onJump={goToStep} />
      )}
      </BuilderShell>
      </div>
    </div>
  );
};
