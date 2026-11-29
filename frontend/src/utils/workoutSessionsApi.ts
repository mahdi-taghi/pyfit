import { api } from './api';
import { getErrorStatus } from './errors';
import { WorkoutSession } from './workoutSessions';
import { PaginatedResponse, unwrapPaginated } from './pagination';

type RawWorkoutSession = Partial<WorkoutSession> & {
  plan_id?: string;
  plan_name?: string;
  workout_day_id?: string;
  workout_day_name?: string;
  start_time?: string;
  end_time?: string;
};

const normalizeSession = (session: RawWorkoutSession): WorkoutSession => {
  return {
    ...(session as WorkoutSession),
    planId: session.planId ?? session.plan_id ?? '',
    planName: session.planName ?? session.plan_name ?? '',
    workoutDayId: session.workoutDayId ?? session.workout_day_id,
    workoutDayName: session.workoutDayName ?? session.workout_day_name,
    startTime: session.startTime ?? session.start_time ?? '',
    endTime: session.endTime ?? session.end_time,
  };
};

export const workoutSessionsApi = {
  getAll: async (): Promise<WorkoutSession[]> => {
    const response = await api.get<WorkoutSession[] | PaginatedResponse<RawWorkoutSession>>('/sessions/');
    return unwrapPaginated(response).map(normalizeSession);
  },

  getActive: async (): Promise<WorkoutSession | null> => {
    try {
      const response = await api.get<WorkoutSession | null>('/sessions/active/');
      return response ? normalizeSession(response) : response;
    } catch (error: unknown) {
      const status = getErrorStatus(error);
      if (status === 404 || !status) {
        return null;
      }
      throw error;
    }
  },

  getById: async (id: string): Promise<WorkoutSession> => {
    const response = await api.get<RawWorkoutSession>(`/sessions/${id}/`);
    return normalizeSession(response);
  },

  create: async (session: Omit<WorkoutSession, 'id'>): Promise<WorkoutSession> => {
    const response = await api.post<RawWorkoutSession>('/sessions/', session);
    return normalizeSession(response);
  },

  update: async (id: string, updates: Partial<WorkoutSession>): Promise<WorkoutSession> => {
    const response = await api.patch<RawWorkoutSession>(`/sessions/${id}/`, updates);
    return normalizeSession(response);
  },

  finish: async (id: string, score?: number, notes?: string): Promise<WorkoutSession> => {
    const response = await api.post<RawWorkoutSession>(`/sessions/${id}/finish/`, {
      score,
      notes,
    });
    return normalizeSession(response);
  },

  delete: async (id: string): Promise<void> => {
    return api.delete(`/sessions/${id}/`);
  },
};
