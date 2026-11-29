import { api } from './api';

export type AiWorkoutGenerateRequest = {
  age: number;
  gender: 'male' | 'female';
  height: number;
  weight: number;
  goal: 'hypertrophy' | 'strength' | 'fat_loss' | 'general_health' | 'endurance';
  experience: 'beginner' | 'intermediate' | 'advanced';
  training_days: number;
  currently_training: boolean;
  current_program?: string;
  notes?: string;
};

export type AiGeneratedExercise = {
  name: string;
  sets: number;
  reps: number;
  weight: number;
  rest_seconds: number;
  sets_range: string;
  reps_range: string;
};

export type AiGeneratedWorkoutDay = {
  name: string;
  exercises: AiGeneratedExercise[];
};

export type AiGeneratedPlan = {
  name: string;
  title?: string;
  duration_days: number;
  workoutDays: AiGeneratedWorkoutDay[];
  notes?: string[];
};

export const aiWorkoutApi = {
  generate: async (payload: AiWorkoutGenerateRequest): Promise<AiGeneratedPlan> => {
    return api.post<AiGeneratedPlan>('/ai/workout-plans/generate/', payload);
  },
};
