import { Plan, WorkoutDay } from "./workoutPlans";
import { workoutSessionsApi } from "./workoutSessionsApi";
import { getErrorMessage, getErrorStatus } from "./errors";

export interface SetRecord {
  reps: number;
  weight: number;
  completed: boolean;
}

export interface ExerciseRecord {
  exerciseName: string;
  sets: SetRecord[];
  targetSets?: number;
  targetReps?: number;
  targetWeight?: number;
  targetRestSeconds?: number;
  targetSetsRange?: string;
  targetRepsRange?: string;
  note?: string;
}

export interface WorkoutSession {
  id: string;
  planId: string;
  planName: string;
  workoutDayId?: string;
  workoutDayName?: string;
  startTime: string;
  endTime?: string;
  date: string;
  exercises: ExerciseRecord[];
  notes?: string;
  score?: number;
}

// Get all workout sessions
export const getWorkoutSessions = async (): Promise<WorkoutSession[]> => {
  try {
    return await workoutSessionsApi.getAll();
  } catch (error: unknown) {
    console.error('Error fetching sessions:', {
      message: getErrorMessage(error),
      status: getErrorStatus(error),
      error,
    });
    return [];
  }
};

// Save a workout session
export const saveWorkoutSession = async (session: Omit<WorkoutSession, 'id'>): Promise<WorkoutSession> => {
  return await workoutSessionsApi.create(session);
};

// Update a workout session
export const updateWorkoutSession = async (sessionId: string, updates: Partial<WorkoutSession>): Promise<WorkoutSession> => {
  return await workoutSessionsApi.update(sessionId, updates);
};

// Get a workout session by ID
export const getWorkoutSession = async (sessionId: string): Promise<WorkoutSession | null> => {
  try {
    return await workoutSessionsApi.getById(sessionId);
  } catch (error: unknown) {
    console.error('Error fetching session:', {
      message: getErrorMessage(error),
      status: getErrorStatus(error),
      sessionId,
      error,
    });
    return null;
  }
};

// Get active workout session (not finished)
export const getActiveWorkoutSession = async (): Promise<WorkoutSession | null> => {
  try {
    const session = await workoutSessionsApi.getActive();

    // Backend may respond with an empty object when there's no active session.
    if (!session || !session.id || !session.startTime) {
      if (session && Object.keys(session).length > 0) {
        console.warn('Discarding invalid active session payload:', session);
      }
      return null;
    }

    return session;
  } catch (error: unknown) {
    console.error('Error fetching active session:', {
      message: getErrorMessage(error),
      status: getErrorStatus(error),
      error,
    });
    return null;
  }
};

// Initialize a workout session from a plan and workout day
export const initializeWorkoutSession = async (
  plan: Plan,
  workoutDay: WorkoutDay
): Promise<WorkoutSession> => {
  const now = new Date();

  // Initialize exercises from workout day with empty sets (user will add sets as they go)
  const exercises: ExerciseRecord[] = workoutDay.exercises.map((ex) => ({
    exerciseName: ex.name,
    sets: [], // Start with empty sets
    targetSets: ex.sets,
    targetReps: ex.reps,
    targetWeight: ex.weight,
    targetRestSeconds: ex.restSeconds,
    targetSetsRange: ex.setsRange,
    targetRepsRange: ex.repsRange,
  }));

  const sessionData = {
    planId: plan.id,
    planName: plan.name,
    workoutDayId: workoutDay.id,
    workoutDayName: workoutDay.name,
    startTime: now.toISOString(),
    date: now.toISOString().split("T")[0],
    exercises,
  };

  return await saveWorkoutSession(sessionData);
};

// Finish a workout session
export const finishWorkoutSession = async (
  sessionId: string,
  score?: number,
  notes?: string
): Promise<WorkoutSession> => {
  return await workoutSessionsApi.finish(sessionId, score, notes);
};

// Delete a workout session
export const deleteWorkoutSession = async (sessionId: string): Promise<void> => {
  return await workoutSessionsApi.delete(sessionId);
};
