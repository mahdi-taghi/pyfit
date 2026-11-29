"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import {
  getWorkoutSession,
  updateWorkoutSession,
  finishWorkoutSession,
  getWorkoutSessions,
  type WorkoutSession,
  type SetRecord,
  type ExerciseRecord,
} from "@/utils/workoutSessions";
import { LoadingSpinner } from "@/components/ui";
import { WorkoutHeader } from "./components/WorkoutHeader";
import { ExerciseManagementCard } from "./components/ExerciseManagementCard";
import { ExerciseList } from "./components/ExerciseList";
import { FinishWorkoutModal } from "./components/FinishWorkoutModal";
import type {
  PreviousExerciseInfo,
  NoteEditorState,
  EditingSetState,
  ExerciseUIState,
  ExerciseActions,
} from "./types";
import { normalizeExerciseName } from "./utils";
import { getErrorMessage, getErrorStatus } from "@/utils/errors";

/* Rest timer feature disabled for this version. Keep constants for future reference.
const DEFAULT_REST_SECONDS = 60;
const MIN_REST_SECONDS = 10;
*/

export default function WorkoutPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = params.sessionId as string;
  const [session, setSession] = useState<WorkoutSession | null>(null);
  const [expandedExercises, setExpandedExercises] = useState<Set<number>>(new Set());
  const [editingSet, setEditingSet] = useState<EditingSetState>(null);
  const [tempReps, setTempReps] = useState<string>("");
  const [tempWeight, setTempWeight] = useState<string>("");
  const [newExerciseName, setNewExerciseName] = useState<string>("");
  const [editingExerciseIndex, setEditingExerciseIndex] = useState<number | null>(null);
  const [tempExerciseName, setTempExerciseName] = useState<string>("");
  const [isFinishModalOpen, setIsFinishModalOpen] = useState(false);
  const [overallScore, setOverallScore] = useState<number | null>(null);
  const [sessionNotes, setSessionNotes] = useState("");
  const [isFinishingWorkout, setIsFinishingWorkout] = useState(false);
  const [noteEditor, setNoteEditor] = useState<NoteEditorState>(null);
  const [previousExerciseData, setPreviousExerciseData] = useState<Record<string, PreviousExerciseInfo>>({});
  const [previousDetailsOpen, setPreviousDetailsOpen] = useState<Set<number>>(new Set());
  const [openExerciseMenu, setOpenExerciseMenu] = useState<number | null>(null);
  /*
  // Rest timer state - preserved for future use
  const [restDurationInputs, setRestDurationInputs] = useState<Record<number, string>>({});
  const [restTimer, setRestTimer] = useState({
    exerciseIndex: null as number | null,
    remaining: 0,
    duration: 0,
    isRunning: false,
  });
  const restTimerRef = useRef<NodeJS.Timeout | null>(null);
  */

  useEffect(() => {
    const loadSession = async () => {
      try {
        const workoutSession = await getWorkoutSession(sessionId);
        if (!workoutSession) {
          router.push("/app/plans");
          return;
        }
        setSession(workoutSession);
        // Expand first exercise by default
        if (workoutSession.exercises.length > 0) {
          setExpandedExercises(new Set([0]));
        }
      } catch (error: unknown) {
        console.error('Error loading session:', {
          message: getErrorMessage(error),
          status: getErrorStatus(error),
          sessionId,
          error,
        });
        router.push("/app/plans");
      }
    };
    loadSession();
  }, [sessionId, router]);

  useEffect(() => {
    if (!session) {
      return;
    }

    const loadPreviousData = async () => {
      const neededNames = new Set(
        session.exercises.map((exercise) => normalizeExerciseName(exercise.exerciseName))
      );
      if (neededNames.size === 0) {
        setPreviousExerciseData({});
        return;
      }

      try {
        const allSessions = await getWorkoutSessions();
        const currentStart = new Date(session.startTime).getTime();
        const previousSessions = allSessions
          .filter(
            (s) => s.id !== session.id && new Date(s.startTime).getTime() < currentStart
          )
          .sort(
            (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
          );

        const lookup: Record<string, PreviousExerciseInfo> = {};
        for (const previousSession of previousSessions) {
          for (const exercise of previousSession.exercises) {
            const key = normalizeExerciseName(exercise.exerciseName);
            if (!neededNames.has(key) || lookup[key]) {
              continue;
            }
            lookup[key] = {
              sessionId: previousSession.id,
              sessionStartTime: previousSession.startTime,
              planName: previousSession.planName,
              workoutDayName: previousSession.workoutDayName,
              completedSets: exercise.sets.filter((set) => set.completed),
              totalSets: exercise.sets.length,
            };
          }
          if (Object.keys(lookup).length === neededNames.size) {
            break;
          }
        }

        setPreviousExerciseData(lookup);
      } catch (error: unknown) {
        console.error('Error loading previous exercise data:', {
          message: getErrorMessage(error),
          status: getErrorStatus(error),
          error,
        });
      }
    };

    loadPreviousData();
  }, [session]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest("[data-exercise-menu]")) {
        return;
      }
      setOpenExerciseMenu(null);
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleExercise = (index: number) => {
    const newExpanded = new Set(expandedExercises);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedExercises(newExpanded);
  };

  const togglePreviousDetails = (index: number) => {
    setPreviousDetailsOpen((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const toggleExerciseMenu = (index: number) => {
    setOpenExerciseMenu((prev) => (prev === index ? null : index));
  };

  const persistExercises = async (updatedExercises: ExerciseRecord[]) => {
    if (!session || !sessionId) {
      console.error('Cannot persist exercises: missing session or sessionId', { session: !!session, sessionId });
      return;
    }

    // Validate exercises data before sending
    const validatedExercises = updatedExercises.map((exercise, index) => {
      if (!exercise.exerciseName || exercise.exerciseName.trim() === '') {
        console.warn(`Exercise at index ${index} has no name, skipping`);
        return null;
      }

      // Ensure sets array exists and is valid
      const validatedSets = (exercise.sets || []).map((set) => ({
        reps: typeof set.reps === 'number' ? set.reps : 0,
        weight: typeof set.weight === 'number' ? set.weight : 0,
        completed: typeof set.completed === 'boolean' ? set.completed : false,
      }));

      return {
        ...exercise,
        sets: validatedSets,
      };
    }).filter((ex): ex is ExerciseRecord => ex !== null);

    // Store original session for rollback
    const originalSession = session;

    try {
      const updatedSession = {
        ...session,
        exercises: validatedExercises,
      };
      setSession(updatedSession);

      // Log what we're sending (in development only)
      if (process.env.NODE_ENV === 'development') {
        console.log('Updating session with exercises:', {
          sessionId,
          exerciseCount: validatedExercises.length,
          totalSets: validatedExercises.reduce((sum, ex) => sum + ex.sets.length, 0),
        });
      }

      await updateWorkoutSession(sessionId, { exercises: validatedExercises });
    } catch (error: unknown) {
      console.error('Error updating session:', {
        message: getErrorMessage(error),
        status: getErrorStatus(error),
        sessionId,
        error,
      });

      alert(`Failed to save workout: ${getErrorMessage(error, 'Unknown error. Please refresh the page.')}`);

      // Revert session state on error
      setSession(originalSession);
    }
  };

  const toggleNoteEditor = (exerciseIndex: number) => {
    setNoteEditor((prev) => {
      if (prev && prev.exerciseIndex === exerciseIndex) {
        return null;
      }
      const existingNote = session?.exercises[exerciseIndex]?.note || "";
      return {
        exerciseIndex,
        value: existingNote,
      };
    });
  };

  const updateNoteDraft = (value: string) => {
    setNoteEditor((prev) => (prev ? { ...prev, value } : prev));
  };

  const saveExerciseNote = () => {
    if (!session || !noteEditor) return;
    const trimmedNote = noteEditor.value.trim();
    const updatedExercises = [...session.exercises];
    updatedExercises[noteEditor.exerciseIndex] = {
      ...updatedExercises[noteEditor.exerciseIndex],
      note: trimmedNote.length > 0 ? trimmedNote : undefined,
    };
    persistExercises(updatedExercises);
    setNoteEditor(null);
  };

  const addExercise = () => {
    if (!session) return;
    const trimmedName = newExerciseName.trim();
    if (!trimmedName) return;

    const updatedExercises = [
      ...session.exercises,
      {
        exerciseName: trimmedName,
        sets: [],
      },
    ];

    persistExercises(updatedExercises);
    setNewExerciseName("");
    setExpandedExercises((prev) => {
      const next = new Set(prev);
      next.add(updatedExercises.length - 1);
      return next;
    });
  };

  const startEditingExercise = (exerciseIndex: number) => {
    const exercise = session?.exercises[exerciseIndex];
    setEditingExerciseIndex(exerciseIndex);
    setTempExerciseName(exercise?.exerciseName || "");
  };

  const cancelExerciseEdit = () => {
    setEditingExerciseIndex(null);
    setTempExerciseName("");
  };

  const saveExerciseEdit = () => {
    if (!session || editingExerciseIndex === null) return;
    const trimmedName = tempExerciseName.trim();
    if (!trimmedName) return;

    const updatedExercises = [...session.exercises];
    updatedExercises[editingExerciseIndex] = {
      ...updatedExercises[editingExerciseIndex],
      exerciseName: trimmedName,
    };

    persistExercises(updatedExercises);
    setEditingExerciseIndex(null);
    setTempExerciseName("");
  };

  const deleteExercise = (exerciseIndex: number) => {
    if (!session) return;
    if (!confirm("Remove this exercise from today's session?")) return;

    const updatedExercises = session.exercises.filter((_, idx) => idx !== exerciseIndex);
    persistExercises(updatedExercises);

    setExpandedExercises((prev) => {
      const next = new Set<number>();
      prev.forEach((idx) => {
        if (idx === exerciseIndex) return;
        next.add(idx > exerciseIndex ? idx - 1 : idx);
      });
      return next;
    });

    setPreviousDetailsOpen((prev) => {
      const next = new Set<number>();
      prev.forEach((idx) => {
        if (idx === exerciseIndex) return;
        next.add(idx > exerciseIndex ? idx - 1 : idx);
      });
      return next;
    });

    setEditingSet((prev) => {
      if (!prev) return null;
      if (prev.exerciseIndex === exerciseIndex) return null;
      if (prev.exerciseIndex > exerciseIndex) {
        return {
          ...prev,
          exerciseIndex: prev.exerciseIndex - 1,
        };
      }
      return prev;
    });

    setEditingExerciseIndex((prev) => {
      if (prev === null) return null;
      if (prev === exerciseIndex) return null;
      if (prev > exerciseIndex) return prev - 1;
      return prev;
    });

    setNoteEditor((prev) => {
      if (!prev) return null;
      if (prev.exerciseIndex === exerciseIndex) return null;
      if (prev.exerciseIndex > exerciseIndex) {
        return {
          ...prev,
          exerciseIndex: prev.exerciseIndex - 1,
        };
      }
      return prev;
    });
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

    persistExercises(updatedExercises);

    // Start editing the new set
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

    persistExercises(updatedExercises);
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

    persistExercises(updatedExercises);
  };

  const startEditingSet = (exerciseIndex: number, setIndex: number) => {
    const set = session?.exercises[exerciseIndex].sets[setIndex];
    setEditingSet({ exerciseIndex, setIndex });
    setTempReps(set?.reps.toString() || "");
    setTempWeight(set?.weight.toString() || "");
  };

  const cancelEditingSet = () => {
    setEditingSet(null);
    setTempReps("");
    setTempWeight("");
  };

  const closeNoteEditor = () => {
    setNoteEditor(null);
  };

  const handleFinishWorkout = () => {
    if (!session) return;
    const existingScore = typeof session.score === "number" ? session.score : null;
    setOverallScore(
      typeof existingScore === "number"
        ? Math.min(10, Math.max(1, existingScore))
        : null
    );
    setSessionNotes(session.notes || "");
    setIsFinishModalOpen(true);
  };

  const closeFinishModal = () => {
    if (isFinishingWorkout) return;
    setIsFinishModalOpen(false);
    setSessionNotes("");
  };

  const finalizeWorkout = async () => {
    if (!session) return;
    setIsFinishingWorkout(true);

    const trimmedNotes = sessionNotes.trim();
    const notesValue = trimmedNotes.length > 0 ? trimmedNotes : undefined;
    const scoreValue = typeof overallScore === "number" ? overallScore : undefined;

    try {
      const finishedSession = await finishWorkoutSession(sessionId, scoreValue, notesValue);
      setSession(finishedSession);
      setIsFinishModalOpen(false);
      router.push("/app/plans");
    } catch (error: unknown) {
      console.error('Error finishing workout:', {
        message: getErrorMessage(error),
        status: getErrorStatus(error),
        sessionId,
        error,
      });
      alert(`Failed to finish workout: ${getErrorMessage(error)}`);
      setIsFinishingWorkout(false);
    }
  };

  /*
  // Rest timer helpers retained for future use
  const formatRestTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
      .toString()
      .padStart(2, "0");
    const secs = Math.max(0, seconds % 60)
      .toString()
      .padStart(2, "0");
    return `${minutes}:${secs}`;
  };

  const handleRestDurationChange = (exerciseIndex: number, value: string) => {
    setRestDurationInputs((prev) => ({
      ...prev,
      [exerciseIndex]: value,
    }));
  };

  const startRestTimer = (exerciseIndex: number) => {
    const planRest = session?.exercises?.[exerciseIndex]?.targetRestSeconds;
    const fallbackValue =
      typeof planRest === "number" && planRest > 0
        ? planRest.toString()
        : DEFAULT_REST_SECONDS.toString();
    const storedValue = restDurationInputs[exerciseIndex];
    const rawValue =
      storedValue && storedValue !== "" ? storedValue : fallbackValue;
    const parsed = parseInt(rawValue, 10);
    const sanitized = Number.isFinite(parsed)
      ? Math.max(MIN_REST_SECONDS, parsed)
      : DEFAULT_REST_SECONDS;

    if (restTimerRef.current) {
      clearInterval(restTimerRef.current);
      restTimerRef.current = null;
    }

    setRestDurationInputs((prev) => ({
      ...prev,
      [exerciseIndex]: sanitized.toString(),
    }));

    setRestTimer({
      exerciseIndex,
      remaining: sanitized,
      duration: sanitized,
      isRunning: true,
    });
  };

  const stopRestTimer = () => {
    if (restTimerRef.current) {
      clearInterval(restTimerRef.current);
      restTimerRef.current = null;
    }
    setRestTimer({
      exerciseIndex: null,
      remaining: 0,
      duration: 0,
      isRunning: false,
    });
  };

  useEffect(() => {
    if (!restTimer.isRunning || restTimer.exerciseIndex === null) {
      if (restTimerRef.current) {
        clearInterval(restTimerRef.current);
        restTimerRef.current = null;
      }
      return;
    }

    restTimerRef.current = setInterval(() => {
      setRestTimer((prev) => {
        if (!prev.isRunning) {
          return prev;
        }
        if (prev.remaining <= 1) {
          if (restTimerRef.current) {
            clearInterval(restTimerRef.current);
            restTimerRef.current = null;
          }
          return {
            ...prev,
            remaining: 0,
            isRunning: false,
          };
        }
        return {
          ...prev,
          remaining: prev.remaining - 1,
        };
      });
    }, 1000);

    return () => {
      if (restTimerRef.current) {
        clearInterval(restTimerRef.current);
        restTimerRef.current = null;
      }
    };
  }, [restTimer.isRunning, restTimer.exerciseIndex]);

  useEffect(() => {
    return () => {
      if (restTimerRef.current) {
        clearInterval(restTimerRef.current);
      }
    };
  }, []);
  */

  const exerciseUiState: ExerciseUIState = {
    expandedExercises,
    editingExerciseIndex,
    editingSet,
    tempReps,
    tempWeight,
    tempExerciseName,
    noteEditor,
    previousDetailsOpen,
    openExerciseMenu,
  };

  const exerciseActions: ExerciseActions = {
    toggleExercise,
    togglePreviousDetails,
    toggleExerciseMenu,
    startEditingExercise,
    saveExerciseEdit,
    cancelExerciseEdit,
    deleteExercise,
    toggleNoteEditor,
    closeNoteEditor,
    updateNoteDraft,
    saveExerciseNote,
    addSet,
    startEditingSet,
    cancelEditingSet,
    saveSet,
    deleteSet,
    setTempReps,
    setTempWeight,
    setTempExerciseName,
  };

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh px-4 pb-8 sm:px-6">
      <div className="mx-auto max-w-lg space-y-4">
        <WorkoutHeader session={session} onFinish={handleFinishWorkout} />
        <ExerciseManagementCard
          newExerciseName={newExerciseName}
          onExerciseNameChange={setNewExerciseName}
          onAddExercise={addExercise}
          workoutLabel={session.workoutDayName || "this session"}
        />
        <ExerciseList
          exercises={session.exercises}
          previousExerciseData={previousExerciseData}
          uiState={exerciseUiState}
          actions={exerciseActions}
        />
      </div>
      <FinishWorkoutModal
        isOpen={isFinishModalOpen}
        session={session}
        overallScore={overallScore}
        onScoreChange={setOverallScore}
        sessionNotes={sessionNotes}
        onNotesChange={setSessionNotes}
        onClose={closeFinishModal}
        onFinalize={finalizeWorkout}
        isFinishing={isFinishingWorkout}
      />
    </div>
  );
}
