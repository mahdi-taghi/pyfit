"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  getWorkoutSession,
  updateWorkoutSession,
  type WorkoutSession,
  type SetRecord,
} from "@/utils/workoutSessions";
import { Card, PageHeader, Button, LoadingSpinner } from "@/components/ui";
import {
  getExerciseCompletedSets,
  calculateDuration,
  calculateTotalVolume,
  getCompletedSets,
  getTotalSets,
  getTargetTotalSets,
} from "@/utils/workoutCalculations";

export default function HistoryDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = params.sessionId as string;
  const [session, setSession] = useState<WorkoutSession | null>(null);
  const [expandedExercises, setExpandedExercises] = useState<Set<number>>(new Set());
  const [editingSet, setEditingSet] = useState<{ exerciseIndex: number; setIndex: number } | null>(null);
  const [tempReps, setTempReps] = useState<string>("");
  const [tempWeight, setTempWeight] = useState<string>("");
  const [isEditingFeedback, setIsEditingFeedback] = useState(false);
  const [scoreInput, setScoreInput] = useState<string>("");
  const [notesInput, setNotesInput] = useState("");
  const [isSavingFeedback, setIsSavingFeedback] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const fetchSession = async () => {
      const workoutSession = await getWorkoutSession(sessionId);
      if (!workoutSession) {
        router.push("/app/history");
        return;
      }

      if (!isMounted) return;

      setSession(workoutSession);
      if (workoutSession.exercises.length > 0) {
        setExpandedExercises(new Set([0]));
      }
    };

    fetchSession();

    return () => {
      isMounted = false;
    };
  }, [sessionId, router]);

  const toggleExercise = (index: number) => {
    const newExpanded = new Set(expandedExercises);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedExercises(newExpanded);
  };

  const updateSessionExercises = (exercises: WorkoutSession["exercises"]) => {
    if (!session) return;
    const updatedSession = { ...session, exercises };
    setSession(updatedSession);
    updateWorkoutSession(session.id, { exercises });
  };

  const addSet = (exerciseIndex: number) => {
    if (!session) return;
    const updatedExercises = [...session.exercises];
    updatedExercises[exerciseIndex] = {
      ...updatedExercises[exerciseIndex],
      sets: [
        ...updatedExercises[exerciseIndex].sets,
        {
          reps: 0,
          weight: 0,
          completed: false,
        },
      ],
    };

    updateSessionExercises(updatedExercises);

    const newSetIndex = updatedExercises[exerciseIndex].sets.length - 1;
    setEditingSet({ exerciseIndex, setIndex: newSetIndex });
    setTempReps("");
    setTempWeight("");
  };

  const updateSet = (
    exerciseIndex: number,
    setIndex: number,
    updates: Partial<SetRecord>
  ) => {
    if (!session) return;

    const updatedExercises = [...session.exercises];
    updatedExercises[exerciseIndex] = {
      ...updatedExercises[exerciseIndex],
      sets: updatedExercises[exerciseIndex].sets.map((set, idx) =>
        idx === setIndex ? { ...set, ...updates } : set
      ),
    };

    updateSessionExercises(updatedExercises);
  };

  const saveSet = (exerciseIndex: number, setIndex: number) => {
    const reps = parseInt(tempReps) || 0;
    const weight = parseFloat(tempWeight) || 0;

    if (reps > 0 || weight > 0) {
      updateSet(exerciseIndex, setIndex, {
        reps,
        weight,
        completed: true,
      });
    } else {
      updateSet(exerciseIndex, setIndex, {
        reps: 0,
        weight: 0,
        completed: false,
      });
    }

    setEditingSet(null);
    setTempReps("");
    setTempWeight("");
  };

  const deleteSet = (exerciseIndex: number, setIndex: number) => {
    if (!session) return;

    const updatedExercises = [...session.exercises];
    updatedExercises[exerciseIndex] = {
      ...updatedExercises[exerciseIndex],
      sets: updatedExercises[exerciseIndex].sets.filter((_, idx) => idx !== setIndex),
    };

    updateSessionExercises(updatedExercises);
  };

  const startEditingSet = (exerciseIndex: number, setIndex: number) => {
    const set = session?.exercises[exerciseIndex].sets[setIndex];
    setEditingSet({ exerciseIndex, setIndex });
    setTempReps(set?.reps.toString() || "");
    setTempWeight(set?.weight.toString() || "");
  };

  const startEditingFeedback = () => {
    if (!session) return;
    setScoreInput(
      typeof session.score === "number" ? session.score.toString() : ""
    );
    setNotesInput(session.notes || "");
    setIsEditingFeedback(true);
  };

  const cancelEditingFeedback = () => {
    if (isSavingFeedback) return;
    setIsEditingFeedback(false);
    setScoreInput("");
    setNotesInput("");
  };

  const saveFeedback = () => {
    if (!session || isSavingFeedback) return;
    setIsSavingFeedback(true);

    const trimmedNotes = notesInput.trim();
    const notesValue = trimmedNotes.length > 0 ? trimmedNotes : undefined;

    const parsedScore = parseInt(scoreInput, 10);
    const isScoreValid = Number.isFinite(parsedScore) && parsedScore >= 1 && parsedScore <= 10;
    const scoreValue = isScoreValid ? parsedScore : undefined;

    updateWorkoutSession(session.id, {
      score: scoreValue,
      notes: notesValue,
    });

    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        score: scoreValue,
        notes: notesValue,
      };
    });

    setIsSavingFeedback(false);
    setIsEditingFeedback(false);
  };

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const duration = calculateDuration(session.startTime, session.endTime);
  const completedSets = getCompletedSets(session);
  const totalSets = getTotalSets(session);
  const targetTotalSets = getTargetTotalSets(session);
  const denominator = targetTotalSets > 0 ? targetTotalSets : totalSets;
  const totalVolume = calculateTotalVolume(session);
  const completionRate = denominator > 0 ? Math.round((completedSets / denominator) * 100) : 0;
  const goalReached = completionRate >= 100;
  const notesText = session.notes?.trim();
  const sessionScore = typeof session.score === "number" ? session.score : null;
  const statsGridCols = sessionScore ? "sm:grid-cols-4" : "sm:grid-cols-3";
  const hasExistingReflection = sessionScore !== null || !!notesText;

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <PageHeader
          title={session.workoutDayName || session.planName}
          description={
            <>
              {session.workoutDayName && (
                <span className="block text-muted-foreground text-sm mt-1">{session.planName}</span>
              )}
              <span className="block text-muted-foreground text-sm sm:text-base mt-1">
                {new Date(session.startTime).toLocaleString()}
              </span>
              {duration && (
                <span className="block text-muted-foreground text-xs mt-1">
                  Duration: {duration} minutes
                </span>
              )}
            </>
          }
        >
          <Button variant="secondary" onClick={() => router.push("/app/history")}>
            Back to History
          </Button>
        </PageHeader>

        {/* Program completion – progress bar & goal (based on all planned sets) */}
        {denominator > 0 && (
          <Card className="p-6">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-foreground/90">Program completion</span>
              <span className="text-lg font-bold text-foreground">{completionRate}%</span>
            </div>
            <div className="h-3 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500 ease-out"
                style={{
                  width: `${completionRate}%`,
                  background: goalReached
                    ? "var(--primary)"
                    : "var(--primary)",
                }}
              />
            </div>
            <div className="flex items-center justify-between mt-2">
              <span className="text-xs text-muted-foreground">
                {completedSets} of {denominator} sets completed
              </span>
              {goalReached && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/20 text-primary text-sm font-semibold">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  Goal reached
                </span>
              )}
            </div>
          </Card>
        )}

        <Card className="p-6">
          <div className={`grid grid-cols-1 ${statsGridCols} gap-4`}>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Sets</p>
              <p className="text-lg font-semibold text-foreground">
                {completedSets}/{totalSets}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Volume</p>
              <p className="text-lg font-semibold text-foreground">{Math.round(totalVolume)} kg</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Exercises</p>
              <p className="text-lg font-semibold text-foreground">{session.exercises.length}</p>
            </div>
            {sessionScore !== null && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Score</p>
                <p className="text-lg font-semibold text-foreground">{sessionScore}/10</p>
              </div>
            )}
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-lg font-semibold text-foreground">Workout Reflection</h3>
              <p className="text-sm text-muted-foreground">
                Keep track of how the workout felt with a quick score or note.
              </p>
            </div>
            {!isEditingFeedback && (
              <Button
                variant="secondary"
                onClick={startEditingFeedback}
              >
                {hasExistingReflection ? "Edit details" : "Add details"}
              </Button>
            )}
          </div>

          {isEditingFeedback ? (
            <div className="space-y-4">
              <div>
                <label className="text-sm font-semibold text-foreground mb-2 block">
                  Workout score (optional)
                </label>
                <select
                  value={scoreInput}
                  onChange={(e) => setScoreInput(e.target.value)}
                  className="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-foreground focus:border-primary/50 focus:outline-none"
                >
                  <option value="">No score</option>
                  {Array.from({ length: 10 }, (_, idx) => idx + 1).map((scoreOption) => (
                    <option key={scoreOption} value={scoreOption}>
                      {scoreOption}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground mt-2">
                  Choose a number between 1 and 10 to rate how challenging the session felt.
                </p>
              </div>
              <div>
                <label className="text-sm font-semibold text-foreground mb-2 block">
                  Notes
                </label>
                <textarea
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  rows={4}
                  placeholder="How did the workout go? Any wins or things to improve next time?"
                  className="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-foreground placeholder:text-foreground/30 focus:border-primary/50 focus:outline-none"
                />
                <p className="text-xs text-muted-foreground mt-2">
                  Leave it blank if you don&apos;t want to add notes.
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  onClick={saveFeedback}
                  disabled={isSavingFeedback}
                  className="flex-1"
                >
                  {isSavingFeedback ? "Saving..." : "Save feedback"}
                </Button>
                <Button
                  variant="secondary"
                  onClick={cancelEditingFeedback}
                  disabled={isSavingFeedback}
                  className="flex-1 sm:flex-none"
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <p className="text-xs text-muted-foreground mb-1">Score</p>
                {sessionScore !== null ? (
                  <p className="text-lg font-semibold text-foreground">{sessionScore}/10</p>
                ) : (
                  <p className="text-sm text-muted-foreground/70">No score recorded yet.</p>
                )}
              </div>
              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <p className="text-xs text-muted-foreground mb-1">Notes</p>
                {notesText ? (
                  <p className="text-muted-foreground whitespace-pre-line">{notesText}</p>
                ) : (
                  <p className="text-sm text-muted-foreground/70">No notes added for this session.</p>
                )}
              </div>
            </div>
          )}
        </Card>

        {/* Exercises List */}
        <div className="space-y-4">
          {session.exercises.map((exercise, exerciseIndex) => {
            const isExpanded = expandedExercises.has(exerciseIndex);
            const completed = getExerciseCompletedSets(exercise);
            const total = exercise.sets.length;
            const infoPieces: string[] = [
              `${completed} set${completed !== 1 ? "s" : ""} completed`,
            ];
            if (total > 0) {
              infoPieces.push(`${total} total`);
            }

            return (
              <Card key={exerciseIndex}>
                <button
                  onClick={() => toggleExercise(exerciseIndex)}
                  className="w-full p-6 text-left flex items-center justify-between hover:bg-muted/40 transition-colors"
                >
                  <div className="flex-1">
                    <h2 className="text-xl font-semibold text-foreground mb-1">
                      {exercise.exerciseName}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {infoPieces.join(" • ")}
                    </p>
                  </div>
                  <svg
                    className={`w-6 h-6 text-muted-foreground transition-transform ${
                      isExpanded ? "rotate-180" : ""
                    }`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {isExpanded && (
                  <div className="px-6 pb-6 space-y-4">
                    {exercise.sets.length > 0 && (
                      <div className="space-y-3">
                        {exercise.sets.map((set, setIndex) => {
                          const isEditing =
                            editingSet?.exerciseIndex === exerciseIndex &&
                            editingSet?.setIndex === setIndex;
                          const isCompleted = set.completed;

                          return (
                            <div
                              key={setIndex}
                              className={`rounded-xl border p-4 ${
                                isCompleted
                                  ? "border-primary bg-primary/10"
                                  : isEditing
                                  ? "border-info bg-info/10"
                                  : "border-border bg-muted/40"
                              }`}
                            >
                              {isEditing ? (
                                <div className="space-y-3">
                                  <div className="flex items-center justify-between mb-2">
                                    <span className="text-sm font-medium text-foreground">
                                      Set {setIndex + 1}
                                    </span>
                                    <button
                                      onClick={() => {
                                        setEditingSet(null);
                                        setTempReps("");
                                        setTempWeight("");
                                      }}
                                      className="text-muted-foreground hover:text-foreground"
                                    >
                                      <svg
                                        className="w-5 h-5"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth={2}
                                          d="M6 18L18 6M6 6l12 12"
                                        />
                                      </svg>
                                    </button>
                                  </div>
                                  <div className="grid grid-cols-2 gap-3">
                                    <div>
                                      <label className="block text-xs text-muted-foreground mb-1">
                                        Reps
                                      </label>
                                      <input
                                        type="number"
                                        value={tempReps}
                                        onChange={(e) => setTempReps(e.target.value)}
                                        placeholder="0"
                                        className="w-full rounded-lg border border-border bg-muted/40 px-3 py-2 text-foreground placeholder:text-foreground/30 focus:border-primary/50 focus:outline-none"
                                        autoFocus
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-xs text-muted-foreground mb-1">
                                        Weight (kg)
                                      </label>
                                      <input
                                        type="number"
                                        step="0.5"
                                        value={tempWeight}
                                        onChange={(e) => setTempWeight(e.target.value)}
                                        placeholder="0"
                                        className="w-full rounded-lg border border-border bg-muted/40 px-3 py-2 text-foreground placeholder:text-foreground/30 focus:border-primary/50 focus:outline-none"
                                      />
                                    </div>
                                  </div>
                                  <div className="flex gap-2">
                                    <Button
                                      onClick={() => saveSet(exerciseIndex, setIndex)}
                                      size="sm"
                                      className="flex-1"
                                    >
                                      Save
                                    </Button>
                                    {isCompleted && (
                                      <Button
                                        onClick={() => deleteSet(exerciseIndex, setIndex)}
                                        variant="danger"
                                        size="sm"
                                      >
                                        Delete
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-4">
                                    <span className="text-sm font-medium text-muted-foreground">
                                      Set {setIndex + 1}
                                    </span>
                                    {isCompleted ? (
                                      <div>
                                        <span className="text-lg font-semibold text-foreground">
                                          {set.reps} reps
                                        </span>
                                        {set.weight > 0 && (
                                          <span className="text-sm text-muted-foreground ml-2">
                                            @ {set.weight} kg
                                          </span>
                                        )}
                                      </div>
                                    ) : (
                                      <span className="text-muted-foreground/70">Not logged</span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {isCompleted && <span className="text-xs text-primary">✓</span>}
                                    <button
                                      onClick={() => startEditingSet(exerciseIndex, setIndex)}
                                      className="px-3 py-1 rounded-lg bg-muted/40 hover:bg-muted text-foreground text-sm transition-colors"
                                    >
                                      {isCompleted ? "Edit" : "Log"}
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <button
                      onClick={() => addSet(exerciseIndex)}
                      className="w-full rounded-xl border-2 border-dashed border-border bg-muted/40 hover:border-primary/50 hover:bg-primary/10 px-6 py-4 text-foreground font-semibold transition-all flex items-center justify-center gap-2"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                      Add Set {exercise.sets.length + 1}
                    </button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
