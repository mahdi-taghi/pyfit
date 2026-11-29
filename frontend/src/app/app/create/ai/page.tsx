"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  aiWorkoutApi,
  type AiGeneratedPlan,
  type AiWorkoutGenerateRequest,
} from "@/utils/aiWorkoutApi";
import { workoutPlansApi } from "@/utils/workoutPlansApi";

type GoalOption = "hypertrophy" | "strength" | "fat_loss" | "general_health" | "endurance";
type ExperienceOption = "beginner" | "intermediate" | "advanced";
type GenderOption = "male" | "female";

type FormData = {
  age: string;
  gender: GenderOption;
  height: string;
  weight: string;
  goal: GoalOption;
  experience: ExperienceOption;
  currentlyTraining: "yes" | "no";
  currentProgram: string;
  trainingDays: string;
  notes: string;
};

const steps = ["Personal Info", "Training Profile", "Final Notes"];

function buildGeneratePayload(formData: FormData): AiWorkoutGenerateRequest {
  return {
    age: Number(formData.age),
    gender: formData.gender,
    height: Number(formData.height),
    weight: Number(formData.weight),
    goal: formData.goal,
    experience: formData.experience,
    training_days: Number(formData.trainingDays),
    currently_training: formData.currentlyTraining === "yes",
    current_program:
      formData.currentlyTraining === "yes" ? formData.currentProgram.trim() : undefined,
    notes: formData.notes.trim() || undefined,
  };
}

export default function AiPlanPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [formData, setFormData] = useState<FormData>({
    age: "",
    gender: "male",
    height: "",
    weight: "",
    goal: "hypertrophy",
    experience: "beginner",
    currentlyTraining: "no",
    currentProgram: "",
    trainingDays: "",
    notes: "",
  });
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedPlan, setGeneratedPlan] = useState<AiGeneratedPlan | null>(null);

  const bmi = useMemo(() => {
    const weight = Number(formData.weight);
    const heightCm = Number(formData.height);
    if (!weight || !heightCm) return null;
    const heightM = heightCm / 100;
    if (heightM <= 0) return null;
    return (weight / (heightM * heightM)).toFixed(1);
  }, [formData.weight, formData.height]);

  const updateField = <K extends keyof FormData>(key: K, value: FormData[K]) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const canGoNext = useMemo(() => {
    if (step === 0) {
      return !!formData.age && !!formData.height && !!formData.weight;
    }
    if (step === 1) {
      if (!formData.trainingDays) return false;
      if (formData.currentlyTraining === "yes" && !formData.currentProgram.trim()) return false;
      return true;
    }
    return true;
  }, [step, formData]);

  const totalExercises = useMemo(() => {
    if (!generatedPlan?.workoutDays) return 0;
    return generatedPlan.workoutDays.reduce((sum, day) => sum + day.exercises.length, 0);
  }, [generatedPlan]);

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    try {
      const plan = await aiWorkoutApi.generate(buildGeneratePayload(formData));
      setGeneratedPlan(plan);
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: string }).message)
          : "Failed to generate workout plan. Please try again.";
      setError(message);
    } finally {
      setGenerating(false);
    }
  };

  const handleSavePlan = async () => {
    if (!generatedPlan) return;
    setSaving(true);
    setError(null);
    try {
      const workoutDays = generatedPlan.workoutDays.map((day) => ({
        name: day.name,
        exercises: day.exercises.map((ex) => ({
          name: ex.name,
          sets: ex.sets,
          reps: ex.reps,
          weight: ex.weight ?? 0,
          rest_seconds: ex.rest_seconds,
          sets_range: ex.sets_range,
          reps_range: ex.reps_range,
        })),
      }));
      await workoutPlansApi.create({
        name: generatedPlan.name,
        title: generatedPlan.title,
        duration_days: generatedPlan.duration_days,
        workoutDays,
      });
      router.push("/app/plans");
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: string }).message)
          : "Failed to save plan.";
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  const startOver = () => {
    setGeneratedPlan(null);
    setError(null);
    setStep(0);
  };

  const pageTitle = generatedPlan ? "Preview AI Plan" : "Create with AI";
  const pageSubtitle = generatedPlan ? "Review & Save" : "AI Assist";

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-4xl space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-primary">{pageSubtitle}</p>
            <h1 className="text-3xl font-extrabold tracking-tight">
              <span className="bg-primary bg-clip-text text-transparent">
                {pageTitle}
              </span>
              <span className="text-muted-foreground/70">.</span>
            </h1>
          </div>
          <Link href="/app/create" className="text-sm text-muted-foreground hover:text-foreground transition">
            ← Back to options
          </Link>
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-border bg-surface p-6 sm:p-8 shadow-lg">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(47,236,124,0.08),transparent_55%),radial-gradient(circle_at_bottom,rgba(31,182,255,0.06),transparent_50%)]" />

          <div className="relative space-y-6">
            {generatedPlan ? (
              <>
                <div className="space-y-2">
                  <h2 className="text-xl font-semibold text-foreground">{generatedPlan.name}</h2>
                  {generatedPlan.title && (
                    <p className="text-sm text-foreground/65">{generatedPlan.title}</p>
                  )}
                  <p className="text-sm text-muted-foreground">
                    {generatedPlan.duration_days} days · {totalExercises} exercises
                  </p>
                </div>

                <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-1">
                  {generatedPlan.workoutDays.map((day, dayIndex) => (
                    <div
                      key={`${day.name}-${dayIndex}`}
                      className="rounded-xl border border-border bg-black/20 p-4"
                    >
                      <h3 className="font-semibold text-foreground mb-3">{day.name}</h3>
                      <ul className="space-y-2">
                        {day.exercises.map((ex, exIndex) => (
                          <li
                            key={`${ex.name}-${exIndex}`}
                            className="flex flex-wrap items-baseline justify-between gap-2 text-sm border-b border-border/60 pb-2 last:border-0 last:pb-0"
                          >
                            <span className="text-foreground">{ex.name}</span>
                            <span className="text-muted-foreground">
                              {ex.sets_range || ex.sets} × {ex.reps_range || ex.reps}
                              {ex.rest_seconds ? ` · ${ex.rest_seconds}s rest` : ""}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                {generatedPlan.notes && generatedPlan.notes.length > 0 && (
                  <div className="rounded-xl border border-border bg-white/[0.03] p-4">
                    <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Coach notes</p>
                    <ul className="list-disc space-y-1 pl-5 text-sm text-foreground/75">
                      {generatedPlan.notes.map((note, i) => (
                        <li key={i}>{note}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {error && (
                  <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={startOver}
                    className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-muted-foreground hover:bg-muted/40 transition"
                  >
                    Start Over
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleGenerate}
                      disabled={generating || saving}
                      className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground/90 transition disabled:opacity-40 hover:bg-muted/40"
                    >
                      {generating ? "Regenerating…" : "Regenerate"}
                    </button>
                    <button
                      type="button"
                      onClick={handleSavePlan}
                      disabled={saving || generating}
                      className="rounded-xl border border-primary/50 bg-primary/15 px-4 py-2.5 text-sm font-semibold text-[#8dfab8] transition disabled:opacity-40 hover:bg-primary/25"
                    >
                      {saving ? "Saving…" : "Save as Plan"}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  {steps.map((label, index) => {
                    const isActive = index === step;
                    const isDone = index < step;
                    return (
                      <div
                        key={label}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                          isActive
                            ? "border-primary/70 bg-primary/15 text-[#80f7af]"
                            : isDone
                            ? "border-info/40 bg-info/10 text-[#84d8ff]"
                            : "border-border bg-muted/40 text-muted-foreground"
                        }`}
                      >
                        {index + 1}. {label}
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-2xl border border-border bg-black/20 p-5 sm:p-6">
                  {step === 0 && (
                    <div className="space-y-4">
                      <h2 className="text-lg font-semibold text-foreground">Personal Info</h2>
                      <p className="text-sm text-foreground/55">
                        Share your basic body profile so the AI can tailor intensity and volume
                        better.
                      </p>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <label className="space-y-2">
                          <span className="text-sm text-foreground/90">Age</span>
                          <input
                            value={formData.age}
                            onChange={(e) => updateField("age", e.target.value)}
                            type="number"
                            min={10}
                            max={100}
                            placeholder="18"
                            className="w-full rounded-xl border border-border bg-muted/40 px-3 py-2 text-foreground outline-none transition focus:border-primary/60"
                          />
                        </label>

                        <label className="space-y-2">
                          <span className="text-sm text-foreground/90">Gender</span>
                          <select
                            value={formData.gender}
                            onChange={(e) =>
                              updateField("gender", e.target.value as GenderOption)
                            }
                            className="w-full rounded-xl border border-border bg-muted/40 px-3 py-2 text-foreground outline-none transition focus:border-primary/60"
                          >
                            <option value="male">Male</option>
                            <option value="female">Female</option>
                          </select>
                        </label>

                        <label className="space-y-2">
                          <span className="text-sm text-foreground/90">Height (cm)</span>
                          <input
                            value={formData.height}
                            onChange={(e) => updateField("height", e.target.value)}
                            type="number"
                            min={100}
                            max={250}
                            placeholder="175"
                            className="w-full rounded-xl border border-border bg-muted/40 px-3 py-2 text-foreground outline-none transition focus:border-primary/60"
                          />
                        </label>

                        <label className="space-y-2">
                          <span className="text-sm text-foreground/90">Weight (kg)</span>
                          <input
                            value={formData.weight}
                            onChange={(e) => updateField("weight", e.target.value)}
                            type="number"
                            min={30}
                            max={300}
                            placeholder="72"
                            className="w-full rounded-xl border border-border bg-muted/40 px-3 py-2 text-foreground outline-none transition focus:border-primary/60"
                          />
                        </label>
                      </div>

                      <div className="rounded-xl border border-border bg-white/[0.03] px-3 py-2 text-sm text-foreground/65">
                        Estimated BMI:{" "}
                        <span className="font-semibold text-foreground">{bmi ?? "--"}</span>
                      </div>
                    </div>
                  )}

                  {step === 1 && (
                    <div className="space-y-4">
                      <h2 className="text-lg font-semibold text-foreground">Training Profile</h2>
                      <p className="text-sm text-foreground/55">
                        Select your goal, experience level, and available schedule.
                      </p>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <label className="space-y-2">
                          <span className="text-sm text-foreground/90">Primary Goal</span>
                          <select
                            value={formData.goal}
                            onChange={(e) => updateField("goal", e.target.value as GoalOption)}
                            className="w-full rounded-xl border border-border bg-muted/40 px-3 py-2 text-foreground outline-none transition focus:border-primary/60"
                          >
                            <option value="hypertrophy">Muscle Growth (Hypertrophy)</option>
                            <option value="strength">Max Strength</option>
                            <option value="fat_loss">Fat Loss</option>
                            <option value="general_health">General Fitness & Health</option>
                            <option value="endurance">Muscular Endurance</option>
                          </select>
                        </label>

                        <label className="space-y-2">
                          <span className="text-sm text-foreground/90">Experience Level</span>
                          <select
                            value={formData.experience}
                            onChange={(e) =>
                              updateField("experience", e.target.value as ExperienceOption)
                            }
                            className="w-full rounded-xl border border-border bg-muted/40 px-3 py-2 text-foreground outline-none transition focus:border-primary/60"
                          >
                            <option value="beginner">Beginner (&lt; 6 months)</option>
                            <option value="intermediate">
                              Intermediate (6 months to 2 years)
                            </option>
                            <option value="advanced">Advanced (2+ years)</option>
                          </select>
                        </label>

                        <label className="space-y-2">
                          <span className="text-sm text-foreground/90">Currently Training?</span>
                          <select
                            value={formData.currentlyTraining}
                            onChange={(e) =>
                              updateField("currentlyTraining", e.target.value as "yes" | "no")
                            }
                            className="w-full rounded-xl border border-border bg-muted/40 px-3 py-2 text-foreground outline-none transition focus:border-primary/60"
                          >
                            <option value="yes">Yes</option>
                            <option value="no">No</option>
                          </select>
                        </label>

                        <label className="space-y-2">
                          <span className="text-sm text-foreground/90">Training Days / Week</span>
                          <input
                            value={formData.trainingDays}
                            onChange={(e) => updateField("trainingDays", e.target.value)}
                            type="number"
                            min={2}
                            max={7}
                            placeholder="4"
                            className="w-full rounded-xl border border-border bg-muted/40 px-3 py-2 text-foreground outline-none transition focus:border-primary/60"
                          />
                        </label>
                      </div>

                      {formData.currentlyTraining === "yes" && (
                        <label className="space-y-2 block">
                          <span className="text-sm text-foreground/90">
                            Current Program (short description)
                          </span>
                          <textarea
                            value={formData.currentProgram}
                            onChange={(e) => updateField("currentProgram", e.target.value)}
                            rows={4}
                            placeholder="Push/Pull/Legs, 4 days a week..."
                            className="w-full rounded-xl border border-border bg-muted/40 px-3 py-2 text-foreground outline-none transition focus:border-primary/60"
                          />
                        </label>
                      )}
                    </div>
                  )}

                  {step === 2 && (
                    <div className="space-y-4">
                      <h2 className="text-lg font-semibold text-foreground">Final Notes</h2>
                      <p className="text-sm text-foreground/55">
                        Add anything else you want the AI to consider (injuries, equipment limits,
                        preferences, etc.).
                      </p>

                      <label className="space-y-2 block">
                        <span className="text-sm text-foreground/90">Extra Notes</span>
                        <textarea
                          value={formData.notes}
                          onChange={(e) => updateField("notes", e.target.value)}
                          rows={5}
                          placeholder="I have mild shoulder discomfort and prefer machines..."
                          className="w-full rounded-xl border border-border bg-muted/40 px-3 py-2 text-foreground outline-none transition focus:border-primary/60"
                        />
                      </label>

                      <div className="rounded-xl border border-border bg-white/[0.03] p-4">
                        <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Summary</p>
                        <p className="text-sm text-foreground/75">
                          {formData.age || "--"} y/o {formData.gender}, {formData.height || "--"}{" "}
                          cm, {formData.weight || "--"} kg, goal:{" "}
                          {formData.goal.replace("_", " ")}, level: {formData.experience},{" "}
                          {formData.trainingDays || "--"} days/week.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {error && (
                  <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Link
                    href="/app/create"
                    className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-muted-foreground hover:bg-muted/40 hover:text-foreground transition-all"
                  >
                    Choose Another Method
                  </Link>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setStep((prev) => Math.max(prev - 1, 0))}
                      disabled={step === 0}
                      className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground/90 transition disabled:cursor-not-allowed disabled:opacity-40 hover:bg-muted/40"
                    >
                      Back
                    </button>
                    {step < steps.length - 1 ? (
                      <button
                        type="button"
                        onClick={() => setStep((prev) => Math.min(prev + 1, steps.length - 1))}
                        disabled={!canGoNext}
                        className="rounded-xl border border-primary/50 bg-primary/15 px-4 py-2.5 text-sm font-semibold text-[#8dfab8] transition disabled:cursor-not-allowed disabled:opacity-40 hover:bg-primary/25"
                      >
                        Next Step
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleGenerate}
                        disabled={generating || !canGoNext}
                        className="rounded-xl border border-info/50 bg-info/15 px-4 py-2.5 text-sm font-semibold text-info transition disabled:cursor-not-allowed disabled:opacity-40 hover:bg-info/25"
                      >
                        {generating ? "Generating…" : "Generate Plan"}
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
