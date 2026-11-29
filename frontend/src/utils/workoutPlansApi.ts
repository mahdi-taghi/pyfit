import { api } from './api';
import { Plan } from './workoutPlans';
import { PaginatedResponse, unwrapPaginated } from './pagination';

export interface PlanCreatePayload {
  name: string;
  title?: string;
  duration_days?: number;
  workoutDays?: Array<{
    name: string;
    exercises: Array<{
      name: string;
      sets: number;
      reps: number;
      weight: number;
      rest_seconds?: number;
      sets_range?: string;
      reps_range?: string;
    }>;
  }>;
  exercises?: Array<{
    name: string;
    sets: number;
    reps: number;
    weight: number;
    rest_seconds?: number;
    sets_range?: string;
    reps_range?: string;
  }>;
}

export const workoutPlansApi = {
  // Get all plans
  getAll: async (): Promise<Plan[]> => {
    const response = await api.get<Plan[] | PaginatedResponse<Plan>>('/plans/');
    return unwrapPaginated(response);
  },

  // Get a single plan
  getById: async (id: string): Promise<Plan> => {
    return api.get<Plan>(`/plans/${id}/`);
  },

  // Create a new plan
  create: async (plan: PlanCreatePayload): Promise<Plan> => {
    return api.post<Plan>('/plans/', plan);
  },

  // Update a plan
  update: async (id: string, plan: Partial<Plan>): Promise<Plan> => {
    return api.patch<Plan>(`/plans/${id}/`, plan);
  },

  // Delete a plan
  delete: async (id: string): Promise<void> => {
    return api.delete(`/plans/${id}/`);
  },
};
