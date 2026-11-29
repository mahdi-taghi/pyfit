"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProgressSteps } from "@/components/ProgressSteps";
import { workoutPlansApi } from "@/utils/workoutPlansApi";
import { ExerciseNameInput } from "@/components/workout/ExerciseNameInput";

interface Exercise {
  name: string;
  sets: number;
  reps: number;
  weight: number;
  description?: string;
  restSeconds?: number;
  setsRange?: string;
  repsRange?: string;
}

interface PlanBasics {
  name: string;
  title: string;
  days: number;
}

interface DayPlan {
  id: string;
  name: string;
  exercises: Exercise[];
}

const stepLabels = ["Basics", "Days", "Build", "Save"];
const initialBasics: PlanBasics = {
  name: "",
  title: "",
  days: 3,
};
const defaultExercise: Exercise = {
  name: "",
  sets: 3,
  reps: 10,
  weight: 0,
  description: "",
  // Rest time is disabled for now; keep property undefined for future use
  restSeconds: undefined,
  setsRange: "",
  repsRange: "",
};

const createDayPlan = (index: number): DayPlan => ({
  id: `manual-day-${index + 1}-${Math.random().toString(36).slice(2, 7)}`,
  name: `Day ${index + 1}`,
  exercises: [],
});

const buildRangeString = (baseValue: number, rangeInput?: string): string | undefined => {
  const trimmed = rangeInput?.trim();
  if (!trimmed) return undefined;
  if (/^\d+$/.test(trimmed) && baseValue > 0) {
    const upper = parseInt(trimmed, 10);
    if (!Number.isNaN(upper) && upper > 0) {
      if (upper === baseValue) {
        return `${baseValue}`;
      }
      const lower = Math.min(baseValue, upper);
      const higher = Math.max(baseValue, upper);
      return `${lower}-${higher}`;
    }
  }
  return trimmed;
};

const extractRangeUpperInput = (range: string | undefined, baseValue: number): string => {
  if (!range) return "";
  const normalized = range.replace(/\s+/g, "");
  const parts = normalized.split("-");
  const lastPart = parts[parts.length - 1];
  const parsed = parseInt(lastPart, 10);
  if (Number.isNaN(parsed) || parsed === baseValue) {
    return "";
  }
  return parsed.toString();
};

const prepareExerciseForSave = (exercise: Exercise): Exercise => {
  return {
    ...exercise,
    setsRange: buildRangeString(exercise.sets, exercise.setsRange),
    repsRange: buildRangeString(exercise.reps, exercise.repsRange),
  };
};

export default function ManualPlanPage() {
  const router = useRouter();
  const [planBasics, setPlanBasics] = useState<PlanBasics>(initialBasics);
  const [dayPlans, setDayPlans] = useState<DayPlan[]>([]);
  const [activeDayIndex, setActiveDayIndex] = useState(0);
  const [newExercise, setNewExercise] = useState<Exercise>({ ...defaultExercise });
  const [currentStep, setCurrentStep] = useState(0);
  const [editingExercise, setEditingExercise] = useState<{ dayIndex: number; exerciseIndex: number } | null>(
    null
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDayPlans((prev) => {
      const desired = Math.max(0, planBasics.days);
      if (desired === prev.length) return prev;
      if (desired > prev.length) {
        const additions = Array.from({ length: desired - prev.length }, (_, idx) =>
          createDayPlan(prev.length + idx)
        );
        return [...prev, ...additions];
      }
      return prev.slice(0, desired);
    });
  }, [planBasics.days]);

  useEffect(() => {
    if (activeDayIndex >= dayPlans.length) {
      setActiveDayIndex(dayPlans.length > 0 ? dayPlans.length - 1 : 0);
    }
  }, [dayPlans.length, activeDayIndex]);

  useEffect(() => {
    if (!editingExercise) return;
    const { dayIndex, exerciseIndex } = editingExercise;
    if (dayIndex >= dayPlans.length || !dayPlans[dayIndex]?.exercises[exerciseIndex]) {
      setEditingExercise(null);
      setNewExercise({ ...defaultExercise });
    }
  }, [editingExercise, dayPlans]);

  useEffect(() => {
    if (editingExercise && editingExercise.dayIndex !== activeDayIndex) {
      setEditingExercise(null);
      setNewExercise({ ...defaultExercise });
    }
  }, [activeDayIndex, editingExercise]);

  const basicsComplete =
    planBasics.name.trim().length > 0 && planBasics.title.trim().length > 0 && planBasics.days > 0;
  const dayNamesComplete =
    basicsComplete &&
    planBasics.days > 0 &&
    dayPlans.length === planBasics.days &&
    dayPlans.every((day) => day.name.trim().length > 0);
  const daysHaveExercises = dayNamesComplete && dayPlans.every((day) => day.exercises.length > 0);
  const totalExercises = dayPlans.reduce((sum, day) => sum + day.exercises.length, 0);
  const totalSets = useMemo(
    () =>
      dayPlans.reduce(
        (sum, day) => sum + day.exercises.reduce((sets, exercise) => sets + exercise.sets, 0),
        0
      ),
    [dayPlans]
  );

  useEffect(() => {
    if (!basicsComplete && currentStep !== 0) {
      setCurrentStep(0);
    } else if (basicsComplete && !dayNamesComplete && currentStep > 1) {
      setCurrentStep(1);
    } else if (dayNamesComplete && !daysHaveExercises && currentStep > 2) {
      setCurrentStep(2);
    }
  }, [basicsComplete, dayNamesComplete, daysHaveExercises, currentStep]);

  const goToNextStep = () => {
    setCurrentStep((prev) => Math.min(prev + 1, stepLabels.length - 1));
  };

  const goToPreviousStep = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  };

  const updateDayName = (index: number, name: string) => {
    setDayPlans((prev) =>
      prev.map((day, i) => (i === index ? { ...day, name } : day))
    );
  };

  const addExerciseToActiveDay = () => {
    const targetDay = dayPlans[activeDayIndex];
    if (!targetDay) return;
    if (!newExercise.name.trim()) return;
    const formattedExercise = prepareExerciseForSave(newExercise);

    setDayPlans((prev) =>
      prev.map((day, index) =>
        index === activeDayIndex ? { ...day, exercises: [...day.exercises, formattedExercise] } : day
      )
    );
    setNewExercise({ ...defaultExercise });
  };

  const startEditingExercise = (dayIndex: number, exerciseIndex: number) => {
    const exercise = dayPlans[dayIndex]?.exercises[exerciseIndex];
    if (!exercise) return;
    const editableExercise: Exercise = {
      ...exercise,
      setsRange: extractRangeUpperInput(exercise.setsRange, exercise.sets),
      repsRange: extractRangeUpperInput(exercise.repsRange, exercise.reps),
    };
    setNewExercise(editableExercise);
    setEditingExercise({ dayIndex, exerciseIndex });
  };

  const saveExerciseEdit = () => {
    if (!editingExercise) return;
    const { dayIndex, exerciseIndex } = editingExercise;
    if (!newExercise.name.trim()) return;
    const formattedExercise = prepareExerciseForSave(newExercise);

    setDayPlans((prev) =>
      prev.map((day, dIndex) => {
        if (dIndex !== dayIndex) return day;
        return {
          ...day,
          exercises: day.exercises.map((exercise, eIndex) =>
            eIndex === exerciseIndex ? formattedExercise : exercise
          ),
        };
      })
    );
    setNewExercise({ ...defaultExercise });
    setEditingExercise(null);
  };

  const cancelExerciseEdit = () => {
    setEditingExercise(null);
    setNewExercise({ ...defaultExercise });
  };

  const removeExercise = (dayIndex: number, exerciseIndex: number) => {
    setDayPlans((prev) =>
      prev.map((day, index) =>
        index === dayIndex
          ? { ...day, exercises: day.exercises.filter((_, i) => i !== exerciseIndex) }
          : day
      )
    );
  };

  const savePlan = async () => {
    if (!basicsComplete) {
      alert("Complete the plan basics first.");
      return;
    }

    if (!dayNamesComplete) {
      alert("Name each workout day before saving.");
      return;
    }

    if (!daysHaveExercises) {
      alert("Add at least one exercise to each day before saving.");
      return;
    }

    try {
      setSaving(true);

      // Prepare workout days data
      const workoutDays = dayPlans.map((day, index) => ({
        name: day.name.trim() || `Day ${index + 1}`,
        exercises: day.exercises.map(ex => ({
          name: ex.name,
          sets: ex.sets,
          reps: ex.reps,
          weight: ex.weight,
          ...(ex.restSeconds !== undefined && { rest_seconds: ex.restSeconds }),
          ...(ex.setsRange && ex.setsRange.trim() && { sets_range: ex.setsRange.trim() }),
          ...(ex.repsRange && ex.repsRange.trim() && { reps_range: ex.repsRange.trim() }),
        })),
      }));

      // Prepare plan data (remove id and createdAt as backend will set them)
      const planData = {
        name: planBasics.name.trim(),
        title: planBasics.title.trim(),
        duration_days: planBasics.days,
        workoutDays: workoutDays,
      };

      // Save to backend via API
      await workoutPlansApi.create(planData);

      alert("Plan saved successfully!");

      // Reset form
      setPlanBasics(initialBasics);
      setDayPlans([]);
      setActiveDayIndex(0);
      setNewExercise({ ...defaultExercise });
      setCurrentStep(0);

      // Navigate back to plans page
      router.push("/app/plans");
    } catch (error) {
      console.error('Error saving plan:', error);
      alert('Failed to save plan. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-primary">Step Guide</p>
            <h1 className="text-3xl font-extrabold tracking-tight">
              <span className="bg-primary bg-clip-text text-transparent">
                Build Manually
              </span>
              <span className="text-muted-foreground/70">.</span>
            </h1>
            <p className="text-muted-foreground text-sm">Complete these steps to add a new plan from scratch.</p>
          </div>
          <Link href="/app/create" className="text-sm text-muted-foreground hover:text-foreground transition">
            ← Back to options
          </Link>
        </div>

        <ProgressSteps steps={stepLabels} activeIndex={currentStep} />

        {currentStep === 0 && (
          <div className="relative overflow-hidden rounded-3xl border border-border bg-surface p-6 sm:p-8 shadow-lg">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(47,236,124,0.08),transparent_55%),radial-gradient(circle_at_bottom,rgba(31,182,255,0.06),transparent_50%)]" />

            <div className="relative space-y-6">
              <div className="space-y-2">
                <p className="text-xs uppercase tracking-[0.3em] text-primary">Step 1 • Plan Basics</p>
                <h2 className="text-xl font-semibold text-foreground">How should we describe this plan?</h2>
                <p className="text-muted-foreground text-sm">
                  Give your manual plan a clear name, a short title, and let us know how many unique days it covers.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-foreground/90">
                    Plan Name
                  </label>
                  <input
                    type="text"
                    value={planBasics.name}
                    onChange={(e) => setPlanBasics({ ...planBasics, name: e.target.value })}
                    placeholder="e.g., Push / Pull Split"
                    className="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-foreground placeholder:text-muted-foreground/70 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-foreground/90">
                    Plan Title or Focus
                  </label>
                  <input
                    type="text"
                    value={planBasics.title}
                    onChange={(e) => setPlanBasics({ ...planBasics, title: e.target.value })}
                    placeholder="e.g., Strength building phase"
                    className="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-foreground placeholder:text-muted-foreground/70 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-foreground/90">
                  How many workout days does this plan include?
                </label>
                <div className="flex items-center gap-4">
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={planBasics.days || ""}
                    onChange={(e) => {
                      const parsed = parseInt(e.target.value, 10);
                      setPlanBasics({
                        ...planBasics,
                        days: Number.isNaN(parsed) ? 0 : Math.max(0, parsed),
                      });
                    }}
                    placeholder="4"
                    className="w-full sm:w-40 rounded-xl border border-border bg-muted/40 px-4 py-3 text-foreground placeholder:text-muted-foreground/70 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                  />
                  <p className="text-sm text-muted-foreground">
                    Tell us how many unique training days you&apos;ll program. Most lifters choose 3-5.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground flex flex-wrap gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-1">Plan</p>
                  <p className="font-semibold text-foreground">{planBasics.name || "Not set"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-1">Title</p>
                  <p className="font-semibold text-foreground">{planBasics.title || "Not set"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-1">Days</p>
                  <p className="font-semibold text-foreground">
                    {planBasics.days > 0 ? `${planBasics.days} day${planBasics.days === 1 ? "" : "s"}` : "Not set"}
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={goToNextStep}
                  disabled={!basicsComplete}
                  className="rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground shadow-[var(--shadow-glow)] disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:shadow-[var(--shadow-glow)]"
                >
                  Next: Name Days
                </button>
              </div>
            </div>
          </div>
        )}

        {currentStep === 1 && (
          <div className="relative overflow-hidden rounded-3xl border border-border bg-surface p-6 sm:p-8 shadow-lg">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(47,236,124,0.08),transparent_55%),radial-gradient(circle_at_bottom,rgba(31,182,255,0.06),transparent_50%)]" />

            <div className="relative space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-primary mb-2">Step 2</p>
                  <h2 className="text-xl font-semibold text-foreground">Name Your Workout Days</h2>
                </div>
                <div className="rounded-full border border-border bg-muted/40 px-3 py-1 text-xs text-muted-foreground">
                  {planBasics.days} day{planBasics.days === 1 ? "" : "s"} planned
                </div>
              </div>

              {planBasics.days === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-transparent p-6 text-center text-muted-foreground text-sm">
                  Set a number of days in Step 1 to get started.
                </div>
              ) : (
                <div className="space-y-4">
                  {dayPlans.map((day, index) => (
                    <div
                      key={day.id}
                      className="rounded-2xl border border-border bg-muted/40 p-4 text-sm text-foreground/90 space-y-2"
                    >
                      <label className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
                        Day {index + 1}
                      </label>
                      <input
                        type="text"
                        value={day.name}
                        onChange={(e) => updateDayName(index, e.target.value)}
                        placeholder={`e.g., Day ${index + 1} - Push`}
                        className="w-full rounded-xl border border-border bg-surface-elevated px-4 py-3 text-foreground placeholder:text-muted-foreground/70 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                      />
                      <p className="text-xs text-muted-foreground">
                        {day.exercises.length} exercise{day.exercises.length === 1 ? "" : "s"} planned
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  onClick={goToPreviousStep}
                  className="text-muted-foreground hover:text-foreground transition text-sm"
                >
                  ← Back to Basics
                </button>
                <button
                  onClick={goToNextStep}
                  disabled={!dayNamesComplete}
                  className="rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground shadow-[var(--shadow-glow)] disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:shadow-[var(--shadow-glow)]"
                >
                  Next: Build Exercises
                </button>
              </div>
            </div>
          </div>
        )}

        {currentStep === 2 && (
          <div className="relative overflow-hidden rounded-3xl border border-border bg-surface p-6 sm:p-8 shadow-lg">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(47,236,124,0.08),transparent_55%),radial-gradient(circle_at_bottom,rgba(31,182,255,0.06),transparent_50%)]" />

            <div className="relative space-y-6">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-primary mb-1">Step 3</p>
                  <h2 className="text-xl font-semibold text-foreground">Build Each Day</h2>
                </div>
                <div className="rounded-full border border-border bg-muted/40 px-3 py-1 text-xs text-muted-foreground">
                  {totalExercises} exercise{totalExercises === 1 ? "" : "s"} total
                </div>
              </div>

              {dayPlans.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-transparent p-6 text-center text-muted-foreground text-sm">
                  Add at least one day to start planning exercises.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    {dayPlans.map((day, index) => {
                      const isActive = index === activeDayIndex;
                      return (
                        <button
                          key={day.id}
                          onClick={() => setActiveDayIndex(index)}
                          className={`rounded-2xl border px-4 py-2 text-sm transition ${
                            isActive
                              ? "border-primary/70 bg-primary/10 text-foreground"
                              : "border-border bg-muted/40 text-muted-foreground hover:border-white/30"
                          }`}
                        >
                          <div className="font-semibold">{day.name || `Day ${index + 1}`}</div>
                          <div className="text-xs text-muted-foreground">
                            {day.exercises.length} exercise{day.exercises.length === 1 ? "" : "s"}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {dayPlans[activeDayIndex] && (
                    <div className="space-y-6">
                      <div className="rounded-2xl border border-border bg-muted/40 p-4">
                        <p className="text-sm font-semibold text-foreground">
                          {dayPlans[activeDayIndex].name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Build out the sets and reps for this session.
                        </p>
                      </div>

                      <div className="space-y-4">
                        <ExerciseNameInput
                          value={newExercise.name}
                          onChange={(value) => setNewExercise({ ...newExercise, name: value })}
                          placeholder="Exercise name"
                          inputClassName="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-foreground placeholder:text-muted-foreground/70 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                        />

                        <textarea
                          value={newExercise.description || ""}
                          onChange={(e) => setNewExercise({ ...newExercise, description: e.target.value })}
                          placeholder="Optional description or coaching cues"
                          className="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-foreground placeholder:text-muted-foreground/70 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all resize-none"
                          rows={3}
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                          <div>
                            <label className="block text-xs text-muted-foreground mb-1">Sets</label>
                            <input
                              type="number"
                              min="1"
                              value={newExercise.sets}
                              onChange={(e) =>
                                setNewExercise({
                                  ...newExercise,
                                  sets: parseInt(e.target.value, 10) || 0,
                                })
                              }
                              className="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-foreground focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-muted-foreground mb-1">Reps</label>
                            <input
                              type="number"
                              min="1"
                              value={newExercise.reps}
                              onChange={(e) =>
                                setNewExercise({
                                  ...newExercise,
                                  reps: parseInt(e.target.value, 10) || 0,
                                })
                              }
                              className="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-foreground focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-muted-foreground mb-1">Weight (kg)</label>
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              value={newExercise.weight}
                              onChange={(e) =>
                                setNewExercise({
                                  ...newExercise,
                                  weight: parseFloat(e.target.value) || 0,
                                })
                              }
                              className="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-foreground focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                            />
                          </div>
                          {/* Rest time input intentionally disabled for this release */}
                          {/*
                          <div>
                            <label className="block text-xs text-muted-foreground mb-1">Rest (sec)</label>
                            <input
                              type="number"
                              min="0"
                              value={newExercise.restSeconds ?? ""}
                              onChange={(e) => {
                                const value = e.target.value;
                                setNewExercise({
                                  ...newExercise,
                                  restSeconds:
                                    value === "" ? undefined : Math.max(0, parseInt(value, 10) || 0),
                                });
                              }}
                              className="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-foreground focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                            />
                            <p className="text-[11px] text-muted-foreground/70 mt-1">Optional rest between sets</p>
                          </div>
                          */}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs text-muted-foreground mb-1">Sets Range (optional)</label>
                            <input
                              type="number"
                              min="0"
                              value={newExercise.setsRange || ""}
                              onChange={(e) =>
                                setNewExercise({
                                  ...newExercise,
                                  setsRange: e.target.value,
                                })
                              }
                              placeholder="Enter top number e.g., 4"
                              className="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-foreground placeholder:text-muted-foreground/70 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                            />
                            <p className="text-[11px] text-muted-foreground/70 mt-1">
                              Leave blank for fixed sets, or just add the upper number (e.g., 4 → 3-4 sets).
                            </p>
                          </div>
                          <div>
                            <label className="block text-xs text-muted-foreground mb-1">Reps Range (optional)</label>
                            <input
                              type="number"
                              min="0"
                              value={newExercise.repsRange || ""}
                              onChange={(e) =>
                                setNewExercise({
                                  ...newExercise,
                                  repsRange: e.target.value,
                                })
                              }
                              placeholder="Enter top number e.g., 12"
                              className="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-foreground placeholder:text-muted-foreground/70 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                            />
                            <p className="text-[11px] text-muted-foreground/70 mt-1">
                              Provide only the second number (e.g., 12 → 8-12 reps). Leave blank for fixed reps.
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-3">
                          <button
                            onClick={editingExercise ? saveExerciseEdit : addExerciseToActiveDay}
                            className="flex-1 rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground shadow-[var(--shadow-glow)] hover:shadow-[var(--shadow-glow)] transition-all hover:scale-[1.02] active:scale-[0.98]"
                          >
                            {editingExercise ? "Save Changes" : `Add Exercise to ${dayPlans[activeDayIndex].name}`}
                          </button>
                          {editingExercise && (
                            <button
                              onClick={cancelExerciseEdit}
                              className="flex-none rounded-xl border border-border px-6 py-3 font-semibold text-foreground/90 hover:text-foreground hover:border-border transition-all"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>

                      {dayPlans[activeDayIndex].exercises.length > 0 && (
                        <div className="space-y-3">
                          {dayPlans[activeDayIndex].exercises.map((exercise, index) => (
                            <div
                              key={`${dayPlans[activeDayIndex].id}-${index}`}
                              className="flex items-center justify-between rounded-xl border border-border bg-muted/40 p-4"
                            >
                              <div className="flex-1">
                                <h3 className="font-semibold text-foreground">{exercise.name}</h3>
                                <p className="text-sm text-muted-foreground">
                                  {(exercise.setsRange?.trim() || `${exercise.sets}`)} sets × {(exercise.repsRange?.trim() || `${exercise.reps}`)} reps
                                  {exercise.weight > 0 && ` @ ${exercise.weight}kg`}
                                </p>
                                {exercise.description?.trim() && (
                                  <p className="mt-1 text-xs text-muted-foreground">{exercise.description}</p>
                                )}
                                {/* Rest messaging hidden until rest feature returns */}
                                {/*
                                {typeof exercise.restSeconds === "number" && exercise.restSeconds > 0 && (
                                  <p className="mt-1 text-xs text-primary">
                                    Rest {exercise.restSeconds} sec between sets
                                  </p>
                                )}
                                */}
                              </div>
                              <div className="ml-4 flex items-center gap-2">
                                <button
                                  onClick={() => startEditingExercise(activeDayIndex, index)}
                                  className="rounded-lg p-2 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                                >
                                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5h2m-1-1v2m5.121 1.121l-7.5 7.5A2 2 0 019 14.5V13h-1.5a2 2 0 01-1.414-.586l-.5-.5a2 2 0 010-2.828l7.5-7.5a2 2 0 012.828 0l.5.5a2 2 0 010 2.828L14 8" />
                                  </svg>
                                </button>
                                <button
                                  onClick={() => removeExercise(activeDayIndex, index)}
                                  className="rounded-lg p-2 text-red-400 hover:bg-red-500/10 transition-colors"
                                >
                                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                  </svg>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  onClick={goToPreviousStep}
                  className="text-muted-foreground hover:text-foreground transition text-sm"
                >
                  ← Back to Days
                </button>
                <button
                  onClick={goToNextStep}
                  disabled={!daysHaveExercises}
                  className="rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground shadow-[var(--shadow-glow)] disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:shadow-[var(--shadow-glow)]"
                >
                  Next: Review Plan
                </button>
              </div>
            </div>
          </div>
        )}

        {currentStep === 3 && (
          <div className="relative overflow-hidden rounded-3xl border border-border bg-surface p-6 sm:p-8 shadow-lg">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(47,236,124,0.08),transparent_55%),radial-gradient(circle_at_bottom,rgba(31,182,255,0.06),transparent_50%)]" />

            <div className="relative space-y-6">
              <p className="text-xs uppercase tracking-[0.3em] text-primary">Step 4 • Review & Save</p>
              <div className="rounded-2xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground space-y-4">
                <div>
                  <p className="font-semibold text-foreground mb-1">{planBasics.name}</p>
                  <p className="mb-2">{planBasics.title}</p>
                  <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                    <span>{planBasics.days} day plan</span>
                    <span>{totalExercises} exercises</span>
                    <span>{totalSets} total sets</span>
                  </div>
                </div>

                <div className="space-y-3">
                  {dayPlans.map((day) => (
                    <div key={day.id} className="rounded-xl border border-border bg-surface-elevated p-3">
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-foreground text-sm">{day.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {day.exercises.length} exercise{day.exercises.length === 1 ? "" : "s"}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <button
                  onClick={goToPreviousStep}
                  className="text-muted-foreground hover:text-foreground transition text-sm"
                >
                  ← Back to Build
                </button>
                <button
                  onClick={savePlan}
                  disabled={saving}
                  className="rounded-xl bg-primary px-6 py-4 font-semibold text-primary-foreground shadow-[var(--shadow-glow)] hover:shadow-[var(--shadow-glow)] transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {saving ? "Saving..." : "Save Plan"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
