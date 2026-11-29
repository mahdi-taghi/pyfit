"use client";

import { ChangeEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProgressSteps } from "@/components/ProgressSteps";
import { ocrApi, type OcrPlanResponse } from "@/utils/api";
import { workoutPlansApi } from "@/utils/workoutPlansApi";
import { ExerciseNameInput } from "@/components/workout/ExerciseNameInput";

interface Exercise {
  name: string;
  sets: number;
  reps: number;
  weight: number;
  setsRange?: string;
  repsRange?: string;
  sets_range?: string;
  reps_range?: string;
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

const defaultExercise: Exercise = {
  name: "",
  sets: 3,
  reps: 10,
  weight: 0,
  setsRange: "",
  repsRange: "",
};

function createDayPlan(index: number, name: string, exercises: Exercise[]): DayPlan {
  return {
    id: `import-day-${index}-${Math.random().toString(36).slice(2, 7)}`,
    name: name || `Day ${index + 1}`,
    exercises: exercises.map((ex) => ({
      name: ex.name,
      sets: ex.sets ?? 3,
      reps: ex.reps ?? 10,
      weight: ex.weight ?? 0,
      setsRange: ex.sets_range ?? ex.setsRange ?? "",
      repsRange: ex.reps_range ?? ex.repsRange ?? "",
    })),
  };
}

function ocrResponseToFormState(parsed: OcrPlanResponse): { basics: PlanBasics; days: DayPlan[] } {
  const daysCount = parsed.workoutDays?.length ?? 0;
  const basics: PlanBasics = {
    name: parsed.name?.trim() || "Imported Plan",
    title: (parsed.title ?? "").trim(),
    days: parsed.duration_days ?? (daysCount || 1),
  };
  const days: DayPlan[] = (parsed.workoutDays ?? []).map((d, i) =>
    createDayPlan(i, d.name, d.exercises ?? [])
  );
  return { basics, days };
}

export default function ImportPlanPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'file' | 'text'>('file');
  const [ocrMethod, setOcrMethod] = useState<'landingai' | 'llm'>('llm');
  const [textInput, setTextInput] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parsedPlan, setParsedPlan] = useState<OcrPlanResponse | null>(null);

  const [planBasics, setPlanBasics] = useState<PlanBasics>({ name: "", title: "", days: 0 });
  const [dayPlans, setDayPlans] = useState<DayPlan[]>([]);
  const [activeDayIndex, setActiveDayIndex] = useState(0);
  const [newExercise, setNewExercise] = useState<Exercise>({ ...defaultExercise });
  const [editingExercise, setEditingExercise] = useState<{
    dayIndex: number;
    exerciseIndex: number;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!parsedPlan) return;
    const { basics, days } = ocrResponseToFormState(parsedPlan);
    setPlanBasics(basics);
    setDayPlans(days);
    setActiveDayIndex(0);
  }, [parsedPlan]);

  useEffect(() => {
    if (planBasics.days > 0 && dayPlans.length !== planBasics.days) {
      setDayPlans((prev) => {
        const desired = planBasics.days;
        if (prev.length >= desired) return prev.slice(0, desired);
        return [
          ...prev,
          ...Array.from({ length: desired - prev.length }, (_, i) =>
            createDayPlan(prev.length + i, `Day ${prev.length + i + 1}`, [])
          ),
        ];
      });
    }
  }, [planBasics.days, dayPlans.length]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    setFile(f || null);
    setError(null);
  };

  const handleExtract = async () => {
    if (mode === 'file' && !file) {
      setError("Please select a file.");
      return;
    }
    if (mode === 'text' && !textInput.trim()) {
      setError("Please enter workout plan text.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      let result: OcrPlanResponse;
      if (mode === 'text') {
        result = await ocrApi.extractPlanFromText(textInput);
      } else if (ocrMethod === 'llm') {
        result = await ocrApi.extractPlanLLM(file!);
      } else {
        result = await ocrApi.extractPlan(file!);
      }
      setParsedPlan(result);
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: string }).message)
          : "Extraction failed. Please try again.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const updateDayName = (index: number, name: string) => {
    setDayPlans((prev) =>
      prev.map((day, i) => (i === index ? { ...day, name } : day))
    );
  };

  const addExercise = () => {
    if (!newExercise.name.trim()) return;
    setDayPlans((prev) =>
      prev.map((day, i) =>
        i === activeDayIndex
          ? { ...day, exercises: [...day.exercises, { ...newExercise }] }
          : day
      )
    );
    setNewExercise({ ...defaultExercise });
  };

  const startEdit = (dayIndex: number, exerciseIndex: number) => {
    const ex = dayPlans[dayIndex]?.exercises[exerciseIndex];
    if (!ex) return;
    setNewExercise({ ...ex, setsRange: ex.setsRange ?? "", repsRange: ex.repsRange ?? "" });
    setEditingExercise({ dayIndex, exerciseIndex });
  };

  const saveEdit = () => {
    if (!editingExercise || !newExercise.name.trim()) return;
    const { dayIndex, exerciseIndex } = editingExercise;
    setDayPlans((prev) =>
      prev.map((day, i) =>
        i !== dayIndex
          ? day
          : {
              ...day,
              exercises: day.exercises.map((ex, j) =>
                j === exerciseIndex ? { ...newExercise } : ex
              ),
            }
      )
    );
    setNewExercise({ ...defaultExercise });
    setEditingExercise(null);
  };

  const removeExercise = (dayIndex: number, exerciseIndex: number) => {
    setDayPlans((prev) =>
      prev.map((day, i) =>
        i !== dayIndex
          ? day
          : { ...day, exercises: day.exercises.filter((_, j) => j !== exerciseIndex) }
      )
    );
    if (editingExercise?.dayIndex === dayIndex && editingExercise.exerciseIndex === exerciseIndex) {
      setEditingExercise(null);
      setNewExercise({ ...defaultExercise });
    }
  };

  const saveAsPlan = async () => {
    if (!planBasics.name.trim()) {
      setError("Please enter a plan name.");
      return;
    }
    if (dayPlans.length === 0 || dayPlans.every((d) => d.exercises.length === 0)) {
      setError("Add at least one day with at least one exercise.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const workoutDays = dayPlans.map((day) => ({
        name: day.name.trim() || "Day",
        exercises: day.exercises.map((ex) => ({
          name: ex.name,
          sets: ex.sets,
          reps: ex.reps,
          weight: ex.weight,
          ...(ex.setsRange?.trim() && { sets_range: ex.setsRange.trim() }),
          ...(ex.repsRange?.trim() && { reps_range: ex.repsRange.trim() }),
        })),
      }));
      await workoutPlansApi.create({
        name: planBasics.name.trim(),
        title: planBasics.title.trim(),
        duration_days: dayPlans.length,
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
    setParsedPlan(null);
    setFile(null);
    setTextInput('');
    setPlanBasics({ name: "", title: "", days: 0 });
    setDayPlans([]);
    setError(null);
    setEditingExercise(null);
    setNewExercise({ ...defaultExercise });
  };

  const showEditForm = parsedPlan !== null && dayPlans.length > 0;
  const totalExercises = dayPlans.reduce((s, d) => s + d.exercises.length, 0);

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-primary">Import Plan</p>
            <h1 className="text-3xl font-extrabold tracking-tight">
              <span className="bg-primary bg-clip-text text-transparent">
                {showEditForm ? "Edit & Save Plan" : "Upload Plan"}
              </span>
              <span className="text-muted-foreground/70">.</span>
            </h1>
            <p className="text-muted-foreground text-sm">
              {showEditForm
                ? "Edit as needed, then save to add this plan to your plans."
                : "Upload an image or PDF of your workout plan to extract it automatically."}
            </p>
          </div>
          <Link
            href="/app/create"
            className="text-sm text-muted-foreground hover:text-foreground transition"
          >
            ← Back
          </Link>
        </div>

        {!showEditForm ? (
          <>
            <ProgressSteps steps={["Upload", "Extract", "Save"]} activeIndex={0} />
            <div className="relative overflow-hidden rounded-3xl border border-border bg-surface p-6 sm:p-8 shadow-lg">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(47,236,124,0.08),transparent_55%),radial-gradient(circle_at_bottom,rgba(31,182,255,0.06),transparent_50%)]" />
              <div className="relative space-y-6">
                {/* Mode Selection */}
                <div className="flex gap-3 mb-6">
                  <button
                    type="button"
                    onClick={() => setMode('file')}
                    disabled={loading}
                    className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-medium transition-all ${
                      mode === 'file'
                        ? 'bg-primary/20 text-primary border border-primary/30 shadow-[var(--shadow-glow)]'
                        : 'bg-muted/40 text-muted-foreground border border-border hover:bg-muted'
                    } disabled:opacity-50`}
                  >
                    📁 Upload File
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('text')}
                    disabled={loading}
                    className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-medium transition-all ${
                      mode === 'text'
                        ? 'bg-primary/20 text-primary border border-primary/30 shadow-[var(--shadow-glow)]'
                        : 'bg-muted/40 text-muted-foreground border border-border hover:bg-muted'
                    } disabled:opacity-50`}
                  >
                    ✍️ Enter Text
                  </button>
                </div>

                {mode === 'file' ? (
                  <>
                    {/* OCR Method Selection */}
                    <div className="mb-4">
                      <label className="mb-2 block text-sm font-medium text-foreground/90">
                        Extraction Method
                      </label>
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={() => setOcrMethod('llm')}
                          disabled={loading}
                          className={`flex-1 rounded-lg px-4 py-2 text-sm transition-all ${
                            ocrMethod === 'llm'
                              ? 'bg-info/20 text-info border border-info/30'
                              : 'bg-muted/40 text-muted-foreground border border-border hover:bg-muted'
                          } disabled:opacity-50`}
                        >
                          🤖 AI Vision
                        </button>
                        <button
                          type="button"
                          onClick={() => setOcrMethod('landingai')}
                          disabled={loading}
                          className={`flex-1 rounded-lg px-4 py-2 text-sm transition-all ${
                            ocrMethod === 'landingai'
                              ? 'bg-info/20 text-info border border-info/30'
                              : 'bg-muted/40 text-muted-foreground border border-border hover:bg-muted'
                          } disabled:opacity-50`}
                        >
                          📄 Document OCR
                        </button>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {ocrMethod === 'llm'
                          ? '✨ Recommended: Uses AI to understand workout plans from images'
                          : '📋 Specialized OCR for PDFs and documents (requires LandingAI setup)'}
                      </p>
                    </div>

                    <label className="block text-sm font-medium text-foreground/90">
                      Plan file (image{ocrMethod === 'landingai' ? ' or PDF' : ''})
                    </label>
                    <input
                      type="file"
                      accept={ocrMethod === 'llm' ? 'image/*' : 'image/*,application/pdf'}
                      onChange={handleFileChange}
                      disabled={loading}
                      className="w-full cursor-pointer rounded-xl border border-dashed border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground file:mr-4 file:rounded-lg file:border-0 file:bg-primary file:px-4 file:py-2 file:font-semibold file:text-primary-foreground disabled:opacity-60"
                    />
                    {file && (
                      <p className="text-sm text-muted-foreground">Selected: {file.name}</p>
                    )}
                  </>
                ) : (
                  <>
                    <label className="block text-sm font-medium text-foreground/90">
                      Workout Plan Text
                    </label>
                    <textarea
                      value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      disabled={loading}
                      placeholder="Example:&#10;&#10;Upper Body Day:&#10;- Bench Press: 4 sets x 8-10 reps&#10;- Pull-ups: 3 sets x 10 reps&#10;- Shoulder Press: 3 sets x 12 reps&#10;&#10;Lower Body Day:&#10;- Squats: 4 sets x 8-10 reps&#10;- Deadlifts: 3 sets x 6-8 reps&#10;- Leg Press: 3 sets x 12 reps"
                      className="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-foreground placeholder:text-muted-foreground/70 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 min-h-[300px] resize-y disabled:opacity-60"
                    />
                    <p className="text-xs text-muted-foreground">
                      💡 Paste or type your workout plan. The AI will extract the structure and exercises automatically.
                    </p>
                  </>
                )}

                {error && (
                  <p className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-2 text-sm text-red-300">
                    {error}
                  </p>
                )}

                <button
                  onClick={handleExtract}
                  disabled={(mode === 'file' && !file) || (mode === 'text' && !textInput.trim()) || loading}
                  className="w-full rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground shadow-[var(--shadow-glow)] hover:shadow-[var(--shadow-glow)] transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                >
                  {loading ? (mode === 'text' ? "Processing..." : "Extracting...") : (mode === 'text' ? "Extract Plan from Text" : "Extract Plan")}
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <ProgressSteps steps={["Upload", "Extract", "Save"]} activeIndex={2} />
            <div className="relative overflow-hidden rounded-3xl border border-border bg-surface p-6 sm:p-8 shadow-lg">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(47,236,124,0.08),transparent_55%),radial-gradient(circle_at_bottom,rgba(31,182,255,0.06),transparent_50%)]" />
              <div className="relative space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-muted-foreground mb-1">Plan name</label>
                    <input
                      type="text"
                      value={planBasics.name}
                      onChange={(e) =>
                        setPlanBasics({ ...planBasics, name: e.target.value })
                      }
                      className="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-foreground placeholder:text-muted-foreground/70 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20"
                      placeholder="Plan name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-muted-foreground mb-1">Title / short description</label>
                    <input
                      type="text"
                      value={planBasics.title}
                      onChange={(e) =>
                        setPlanBasics({ ...planBasics, title: e.target.value })
                      }
                      className="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-foreground placeholder:text-muted-foreground/70 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20"
                      placeholder="Optional"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-muted-foreground mb-2">Workout days</label>
                  <div className="flex flex-wrap gap-2 mb-4">
                    {dayPlans.map((day, index) => (
                      <button
                        key={day.id}
                        type="button"
                        onClick={() => setActiveDayIndex(index)}
                        className={`rounded-2xl border px-4 py-2 text-sm transition ${
                          index === activeDayIndex
                            ? "border-primary/70 bg-primary/10 text-foreground"
                            : "border-border bg-muted/40 text-muted-foreground hover:border-white/30"
                        }`}
                      >
                        {day.name || `Day ${index + 1}`} ({day.exercises.length})
                      </button>
                    ))}
                  </div>
                  {dayPlans[activeDayIndex] && (
                    <>
                      <div className="mb-2">
                        <label className="block text-xs text-muted-foreground mb-1">
                          Day name: {dayPlans[activeDayIndex].name}
                        </label>
                        <input
                          type="text"
                          value={dayPlans[activeDayIndex].name}
                          onChange={(e) =>
                            updateDayName(activeDayIndex, e.target.value)
                          }
                          className="w-full rounded-xl border border-border bg-muted/40 px-4 py-2 text-foreground text-sm focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20"
                          placeholder="Day name"
                        />
                      </div>
                      <div className="space-y-3 mb-4">
                        <p className="text-xs text-muted-foreground">Exercises</p>
                        {dayPlans[activeDayIndex].exercises.map((ex, idx) => (
                          <div
                            key={`${activeDayIndex}-${idx}`}
                            className="flex items-center justify-between rounded-xl border border-border bg-muted/40 p-3"
                          >
                            <div>
                              <p className="font-medium text-foreground text-sm">{ex.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {ex.sets} sets × {ex.reps} reps
                                {ex.setsRange || ex.repsRange
                                  ? ` (${[ex.setsRange, ex.repsRange].filter(Boolean).join(" / ")})`
                                  : ""}
                              </p>
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => startEdit(activeDayIndex, idx)}
                                className="rounded-lg p-2 text-muted-foreground hover:text-foreground hover:bg-muted"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5h2m-1-1v2m5.121 1.121l-7.5 7.5A2 2 0 019 14.5V13h-1.5a2 2 0 01-1.414-.586l-.5-.5a2 2 0 010-2.828l7.5-7.5a2 2 0 012.828 0l.5.5a2 2 0 010 2.828L14 8" />
                                </svg>
                              </button>
                              <button
                                type="button"
                                onClick={() => removeExercise(activeDayIndex, idx)}
                                className="rounded-lg p-2 text-red-400 hover:bg-red-500/10"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                      {editingExercise?.dayIndex === activeDayIndex ? (
                        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-3">
                          <p className="text-xs text-primary">Edit exercise</p>
                          <input
                            type="text"
                            value={newExercise.name}
                            onChange={(e) =>
                              setNewExercise({ ...newExercise, name: e.target.value })
                            }
                            placeholder="Exercise name"
                            className="w-full rounded-xl border border-border bg-muted/40 px-4 py-2 text-foreground text-sm"
                          />
                          <div className="flex gap-3">
                            <input
                              type="number"
                              min={1}
                              value={newExercise.sets}
                              onChange={(e) =>
                                setNewExercise({
                                  ...newExercise,
                                  sets: parseInt(e.target.value, 10) || 0,
                                })
                              }
                              placeholder="Sets"
                              className="w-20 rounded-xl border border-border bg-muted/40 px-3 py-2 text-foreground text-sm"
                            />
                            <input
                              type="number"
                              min={1}
                              value={newExercise.reps}
                              onChange={(e) =>
                                setNewExercise({
                                  ...newExercise,
                                  reps: parseInt(e.target.value, 10) || 0,
                                })
                              }
                              placeholder="Reps"
                              className="w-20 rounded-xl border border-border bg-muted/40 px-3 py-2 text-foreground text-sm"
                            />
                            <input
                              type="number"
                              min={0}
                              step={0.5}
                              value={newExercise.weight}
                              onChange={(e) =>
                                setNewExercise({
                                  ...newExercise,
                                  weight: parseFloat(e.target.value) || 0,
                                })
                              }
                              placeholder="Weight"
                              className="w-20 rounded-xl border border-border bg-muted/40 px-3 py-2 text-foreground text-sm"
                            />
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={saveEdit}
                              className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-black"
                            >
                              Save changes
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingExercise(null);
                                setNewExercise({ ...defaultExercise });
                              }}
                              className="rounded-xl border border-border px-4 py-2 text-sm text-foreground/90"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-border p-3 space-y-2">
                          <ExerciseNameInput
                            value={newExercise.name}
                            onChange={(value) => setNewExercise({ ...newExercise, name: value })}
                            placeholder="New exercise name"
                            inputClassName="w-full rounded-xl border border-border bg-muted/40 px-4 py-2 text-foreground text-sm"
                          />
                          <div className="flex gap-2">
                            <input
                              type="number"
                              min={1}
                              value={newExercise.sets}
                              onChange={(e) =>
                                setNewExercise({
                                  ...newExercise,
                                  sets: parseInt(e.target.value, 10) || 0,
                                })
                              }
                              className="w-16 rounded-lg border border-border bg-muted/40 px-2 py-1 text-foreground text-sm"
                              placeholder="Sets"
                            />
                            <input
                              type="number"
                              min={1}
                              value={newExercise.reps}
                              onChange={(e) =>
                                setNewExercise({
                                  ...newExercise,
                                  reps: parseInt(e.target.value, 10) || 0,
                                })
                              }
                              className="w-16 rounded-lg border border-border bg-muted/40 px-2 py-1 text-foreground text-sm"
                              placeholder="Reps"
                            />
                            <button
                              type="button"
                              onClick={addExercise}
                              className="rounded-lg bg-primary/20 text-primary px-3 py-1 text-sm font-medium hover:bg-primary/30"
                            >
                              Add exercise
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {error && (
                  <p className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-2 text-sm text-red-300">
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={saveAsPlan}
                    disabled={saving || totalExercises === 0}
                    className="rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground shadow-[var(--shadow-glow)] hover:shadow-[var(--shadow-glow)] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {saving ? "Saving..." : "Save to My Plans"}
                  </button>
                  <button
                    type="button"
                    onClick={startOver}
                    className="rounded-xl border border-border px-6 py-3 font-semibold text-foreground/90 hover:bg-muted/40"
                  >
                    Upload again
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
