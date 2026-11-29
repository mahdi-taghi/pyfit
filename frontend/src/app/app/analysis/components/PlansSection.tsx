"use client";

import { ChevronRight } from "lucide-react";
import { Plan } from "@/utils/workoutPlans";
import { Card, EmptyState } from "@/components/ui";

const getPlanExercises = (plan: Plan) => {
  if (plan.workoutDays && plan.workoutDays.length > 0) {
    return plan.workoutDays.flatMap((day) => day.exercises);
  }
  return [];
};

interface PlansSectionProps {
  plans: Plan[];
  sessionCountByPlan: Record<string, number>;
  onSelectPlan: (plan: Plan) => void;
}

export default function PlansSection({
  plans,
  sessionCountByPlan,
  onSelectPlan,
}: PlansSectionProps) {
  if (plans.length === 0) {
    return (
      <EmptyState
        title="No plans yet"
        description="Create workout plans to see them analyzed here"
      />
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Select a plan to view detailed analysis
      </p>
      {plans.map((plan) => {
        const planExercises = getPlanExercises(plan);
        const workoutDaysCount = plan.workoutDays?.length || 0;
        const sessionCount = sessionCountByPlan[plan.id] || 0;

        return (
          <Card
            key={plan.id}
            className="p-4 cursor-pointer hover:border-primary/40"
            onClick={() => onSelectPlan(plan)}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold truncate">{plan.name}</h3>
              <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-border bg-background/50 p-2.5 text-center">
                <p className="text-[10px] text-muted-foreground mb-0.5">Days</p>
                <p className="text-lg font-bold">{workoutDaysCount}</p>
              </div>
              <div className="rounded-xl border border-border bg-background/50 p-2.5 text-center">
                <p className="text-[10px] text-muted-foreground mb-0.5">Exercises</p>
                <p className="text-lg font-bold">{planExercises.length}</p>
              </div>
              <div className="rounded-xl border border-border bg-background/50 p-2.5 text-center">
                <p className="text-[10px] text-muted-foreground mb-0.5">Sessions</p>
                <p className="text-lg font-bold">{sessionCount}</p>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
