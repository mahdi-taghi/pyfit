"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, ChevronRight, Trash2 } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { type Plan } from "@/utils/workoutPlans";
import {
  getActiveWorkoutSession,
  type WorkoutSession,
} from "@/utils/workoutSessions";
import { workoutPlansApi } from "@/utils/workoutPlansApi";
import { Card, PageHeader, EmptyState, Button, LoadingSpinner } from "@/components/ui";

export default function PlansPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [activeSession, setActiveSession] = useState<WorkoutSession | null>(null);
  const [showCreateMenu, setShowCreateMenu] = useState(false);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [plansData, activeSessionData] = await Promise.all([
        workoutPlansApi.getAll(),
        getActiveWorkoutSession(),
      ]);
      setPlans(Array.isArray(plansData) ? plansData : []);
      setActiveSession(activeSessionData);
    } catch (error) {
      console.error("Error loading data:", error);
      setPlans([]);
    } finally {
      setLoading(false);
    }
  };

  const deletePlan = async (id: string) => {
    if (confirm("Are you sure you want to delete this plan?")) {
      try {
        await workoutPlansApi.delete(id);
        await loadData();
      } catch (error) {
        console.error("Error deleting plan:", error);
        alert("Failed to delete plan");
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const creationOptions = [
    {
      id: "manual",
      title: "Build Manually",
      description: "Create step by step",
      path: "/app/create/manual",
    },
    {
      id: "ai",
      title: "Create with AI",
      description: "Let AI build your plan",
      path: "/app/create/ai",
    },
    {
      id: "import",
      title: "Import Plan",
      description: "Upload notes or photos",
      path: "/app/create/import",
    },
  ];

  return (
    <div className="relative px-5 pt-12 pb-8 space-y-6">
      <AppHeader />

      <div className="flex items-center justify-between">
        <PageHeader
          title="My Plans"
          description="Manage and start training"
          compact
        />
        <div className="relative">
          <Button size="sm" onClick={() => setShowCreateMenu(!showCreateMenu)}>
            <Plus className="w-4 h-4 mr-1" />
            New
          </Button>

          {showCreateMenu && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShowCreateMenu(false)}
              />
              <div className="absolute right-0 top-full mt-2 z-50 w-56 rounded-2xl border border-border bg-surface-elevated shadow-2xl overflow-hidden">
                <div className="p-1.5 space-y-0.5">
                  {creationOptions.filter((option) => option.id !== "import" || process.env.NEXT_PUBLIC_PLAN_IMPORT === "true").map((option) => (
                    <Link
                      key={option.id}
                      href={option.path}
                      onClick={() => setShowCreateMenu(false)}
                      className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted transition-colors group"
                    >
                      <div className="flex-1">
                        <div className="text-sm font-semibold">{option.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {option.description}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                    </Link>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {activeSession && (
        <Card
          variant="highlight"
          className="p-4 cursor-pointer"
          onClick={() => router.push(`/app/workout/${activeSession.id}`)}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-medium bg-primary-foreground/10 border border-primary-foreground/20 px-2 py-0.5 rounded-full">
                Active
              </span>
              <h3 className="font-semibold mt-2">{activeSession.planName}</h3>
              <p className="text-xs opacity-70 mt-0.5">
                Started{" "}
                {new Date(activeSession.startTime).toLocaleTimeString()}
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              className="bg-primary-foreground/10 text-primary-foreground border-0"
            >
              Continue
            </Button>
          </div>
        </Card>
      )}

      {plans.length === 0 ? (
        <EmptyState
          title="No plans yet"
          description="Create your first workout plan to get started"
          action={
            <Button onClick={() => router.push("/app/create")}>
              Create Plan
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {plans.map((plan) => (
            <Card key={plan.id} className="p-4">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold truncate">{plan.name}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {new Date(plan.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </p>
                </div>
                <button
                  onClick={() => deletePlan(plan.id)}
                  className="rounded-full p-2 text-destructive hover:bg-destructive/10 transition-colors shrink-0"
                  aria-label="Delete plan"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {plan.workoutDays && plan.workoutDays.length > 0 ? (
                <div className="space-y-1.5 mb-3">
                  {plan.workoutDays.slice(0, 3).map((day, index) => (
                    <div
                      key={day.id}
                      className="flex items-center justify-between rounded-xl border border-border bg-background/50 px-3 py-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[10px] font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full shrink-0">
                          Day {index + 1}
                        </span>
                        <span className="text-sm truncate">{day.name}</span>
                      </div>
                      <span className="text-xs text-muted-foreground shrink-0">
                        {day.exercises.length} ex
                      </span>
                    </div>
                  ))}
                  {plan.workoutDays.length > 3 && (
                    <p className="text-xs text-muted-foreground text-center pt-1">
                      +{plan.workoutDays.length - 3} more days
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground mb-3">
                  No workout days yet.
                </p>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-border">
                <span className="text-xs text-muted-foreground">
                  {plan.workoutDays?.length || 0} days
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => router.push(`/app/plans/${plan.id}`)}
                >
                  View Details
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
