"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { Plan } from "@/utils/workoutPlans";
import { WorkoutSession } from "@/utils/workoutSessions";
import AppHeader from "@/components/AppHeader";
import { PageHeader, LoadingSpinner } from "@/components/ui";
import { ChevronLeft } from "lucide-react";
import AnalysisTabs, { type AnalysisSection } from "./components/AnalysisTabs";
import PlansSection from "./components/PlansSection";
import OverviewSection from "./components/OverviewSection";
import ProgressSection from "./components/ProgressSection";
import AdherenceSection from "./components/AdherenceSection";

const VALID_SECTIONS: AnalysisSection[] = ["overview", "progress", "adherence"];

function isValidSection(s: string | null): s is AnalysisSection {
  return s !== null && VALID_SECTIONS.includes(s as AnalysisSection);
}

export default function AnalysisPage() {
  const searchParams = useSearchParams();
  const sectionParam = searchParams.get("section");
  const planParam = searchParams.get("plan");

  const initialSection = isValidSection(sectionParam) ? sectionParam : "overview";

  const [activeSection, setActiveSection] = useState<AnalysisSection>(initialSection);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(planParam);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [allSessions, setAllSessions] = useState<WorkoutSession[]>([]);
  const [loading, setLoading] = useState(true);

  // Update URL without navigation
  const updateUrl = useCallback(
    (planId: string | null, section: AnalysisSection) => {
      const url = new URL(window.location.href);
      if (planId) {
        url.searchParams.set("plan", planId);
        url.searchParams.set("section", section);
      } else {
        url.searchParams.delete("plan");
        url.searchParams.delete("section");
      }
      window.history.replaceState({}, "", url.toString());
    },
    []
  );

  const handleSectionChange = useCallback(
    (section: AnalysisSection) => {
      setActiveSection(section);
      updateUrl(selectedPlanId, section);
    },
    [selectedPlanId, updateUrl]
  );

  const handleSelectPlan = useCallback(
    (plan: Plan) => {
      setSelectedPlanId(plan.id);
      setActiveSection("overview");
      updateUrl(plan.id, "overview");
    },
    [updateUrl]
  );

  const handleBackToPlans = useCallback(() => {
    setSelectedPlanId(null);
    updateUrl(null, "overview");
  }, [updateUrl]);

  // Sync from URL params
  useEffect(() => {
    if (planParam) {
      setSelectedPlanId(planParam);
    }
    if (sectionParam && isValidSection(sectionParam)) {
      setActiveSection(sectionParam);
    }
  }, [planParam, sectionParam]);

  // Load plans and sessions
  useEffect(() => {
    const loadData = async () => {
      try {
        const [{ workoutPlansApi }, { getWorkoutSessions }] = await Promise.all([
          import("@/utils/workoutPlansApi"),
          import("@/utils/workoutSessions"),
        ]);

        const [plansData, sessionsData] = await Promise.all([
          workoutPlansApi.getAll(),
          getWorkoutSessions(),
        ]);

        setPlans(Array.isArray(plansData) ? plansData : []);
        setAllSessions(Array.isArray(sessionsData) ? sessionsData : []);
      } catch (error) {
        console.error("Error loading data:", error);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  // Session count by plan (for the plan selector)
  const sessionCountByPlan = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of allSessions) {
      counts[s.planId] = (counts[s.planId] || 0) + 1;
    }
    return counts;
  }, [allSessions]);

  // Get the selected plan object
  const selectedPlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) ?? null,
    [plans, selectedPlanId]
  );

  // Filter sessions for the selected plan
  const planSessions = useMemo(() => {
    if (!selectedPlanId) return [];
    return allSessions.filter((s) => s.planId === selectedPlanId);
  }, [allSessions, selectedPlanId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  // Plan selector view (no plan selected)
  if (!selectedPlan) {
    return (
      <div className="relative px-5 pt-12 pb-8 space-y-6">
        <AppHeader />
        <PageHeader
          title="Analysis"
          description="Select a plan to view insights"
          compact
        />
        <PlansSection
          plans={plans}
          sessionCountByPlan={sessionCountByPlan}
          onSelectPlan={handleSelectPlan}
        />
      </div>
    );
  }

  return (
    <div className="relative px-5 pt-12 pb-8 space-y-6">
      <button
        onClick={handleBackToPlans}
        className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors -mt-6 mb-2"
      >
        <ChevronLeft className="w-4 h-4" />
        Back
      </button>
      <PageHeader
        title={selectedPlan.name}
        description={`${selectedPlan.workoutDays?.length || 0} days · ${planSessions.length} session${planSessions.length !== 1 ? "s" : ""}`}
        compact
      />

        <AnalysisTabs
          activeSection={activeSection}
          onSectionChange={handleSectionChange}
        />

        <div className="min-h-[280px]">
          {activeSection === "overview" && (
            <OverviewSection plan={selectedPlan} sessions={planSessions} />
          )}
          {activeSection === "progress" && (
            <ProgressSection sessions={planSessions} />
          )}
          {activeSection === "adherence" && (
            <AdherenceSection sessions={planSessions} />
          )}
        </div>
    </div>
  );
}
