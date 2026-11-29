import { api } from "./api";

export type ExerciseSuggestionsResponse = {
  suggestions: string[];
};

export const exerciseSuggestionsApi = {
  get: async (query: string, limit = 20): Promise<ExerciseSuggestionsResponse> => {
    const params = new URLSearchParams();
    if (query.trim()) {
      params.set("q", query.trim());
    }
    params.set("limit", `${limit}`);
    const suffix = params.toString();
    return api.get<ExerciseSuggestionsResponse>(`/exercises/suggestions/?${suffix}`);
  },
};
