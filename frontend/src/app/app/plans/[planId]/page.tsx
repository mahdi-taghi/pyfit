"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import {
  initializeWorkoutSession,
  getActiveWorkoutSession,
  type WorkoutSession,
} from "@/utils/workoutSessions";
import { Plan, WorkoutDay } from "@/utils/workoutPlans";
import { workoutPlansApi } from "@/utils/workoutPlansApi";
import { getErrorMessage, getErrorStatus } from "@/utils/errors";
import { Card, PageHeader, Button, LoadingSpinner } from "@/components/ui";
import WorkoutDayCard from "@/components/plans/WorkoutDayCard";

export default function PlanDetailPage() {
  const params = useParams();
  const router = useRouter();
  const planId = params.planId as string;
  const [plan, setPlan] = useState<Plan | null>(null);
  const [activeSession, setActiveSession] = useState<WorkoutSession | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [planData, activeSessionData] = await Promise.all([
        workoutPlansApi.getById(planId),
        getActiveWorkoutSession(),
      ]);
      setPlan(planData);
      setActiveSession(activeSessionData);
    } catch (error: unknown) {
      console.error('Error loading plan:', {
        message: getErrorMessage(error),
        status: getErrorStatus(error),
        planId,
        error,
      });
      router.push("/app/plans");
    } finally {
      setLoading(false);
    }
  }, [planId, router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleStartWorkout = async (workoutDay: WorkoutDay) => {
    if (!plan) return;

    const activeSessionData = await getActiveWorkoutSession();
    if (activeSessionData) {
      if (confirm(`You have an active workout session. Do you want to start a new one?`)) {
        try {
          const session = await initializeWorkoutSession(plan, workoutDay);
          router.push(`/app/workout/${session.id}`);
        } catch (error: unknown) {
          console.error('Error starting workout:', {
            message: getErrorMessage(error),
            status: getErrorStatus(error),
            planId: plan.id,
            error,
          });
          alert(`Failed to start workout: ${getErrorMessage(error)}`);
        }
      }
    } else {
      try {
        const session = await initializeWorkoutSession(plan, workoutDay);
        router.push(`/app/workout/${session.id}`);
      } catch (error: unknown) {
        console.error('Error starting workout:', {
          message: getErrorMessage(error),
          status: getErrorStatus(error),
          planId: plan.id,
          error,
        });
        alert(`Failed to start workout: ${getErrorMessage(error)}`);
      }
    }
  };

  if (loading || !plan) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const workoutDays = plan.workoutDays || [];

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <button
            onClick={() => router.back()}
            className="mb-4 text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors group"
          >
            <svg className="w-5 h-5 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Plans
          </button>
          <PageHeader
            title={plan.name}
            description={
              workoutDays.length > 0
                ? `${workoutDays.length} workout ${workoutDays.length === 1 ? 'day' : 'days'}`
                : "No workout days added yet"
            }
          />
        </div>

        {/* Active Workout Banner */}
        {activeSession && activeSession.planId === plan.id && (
          <Card variant="highlight" className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span className="px-3 py-1 rounded-lg bg-primary/20 text-primary text-xs font-semibold">
                    Active Workout
                  </span>
                </div>
                <h3 className="text-xl font-semibold text-foreground mb-1">
                  {activeSession.workoutDayName || activeSession.planName}
                </h3>
                <p className="text-sm text-muted-foreground">
                  Started: {new Date(activeSession.startTime).toLocaleTimeString()}
                </p>
              </div>
              <Button onClick={() => router.push(`/app/workout/${activeSession.id}`)}>
                Continue
              </Button>
            </div>
          </Card>
        )}

        {/* Workout Days */}
        {workoutDays.length > 0 ? (
          <div className="space-y-4">
            {workoutDays.map((workoutDay, index) => (
              <WorkoutDayCard
                key={workoutDay.id ?? `${workoutDay.name}-${index}`}
                workoutDay={workoutDay}
                dayIndex={index}
                onStart={() => handleStartWorkout(workoutDay)}
              />
            ))}
          </div>
        ) : (
          <Card className="p-6">
            <p className="text-sm text-muted-foreground">This plan has no workout days yet.</p>
          </Card>
        )}
      </div>
    </div>
  );
}
