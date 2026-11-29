const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

interface ApiError {
  message: string;
  status?: number;
}

type JsonRecord = Record<string, unknown>;

function isApiError(error: unknown): error is ApiError {
  return (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof (error as ApiError).message === "string"
  );
}

function parseJsonRecord(text: string): JsonRecord {
  if (!text) return {};
  return JSON.parse(text) as JsonRecord;
}

function getRecordMessage(data: JsonRecord, fallback: string): string {
  for (const key of ["error", "detail", "message"] as const) {
    const value = data[key];
    if (typeof value === "string" && value.length > 0) {
      return value;
    }
  }
  return fallback;
}

class ApiClient {
  private baseURL: string;
  private csrfToken: string | null = null;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  setCsrfToken(token: string | null): void {
    this.csrfToken = token;
  }

  getCachedCsrfToken(): string | null {
    return this.csrfToken;
  }

  private getCookie(name: string): string | null {
    if (typeof document === 'undefined') return null;

    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) {
      return parts.pop()?.split(';').shift() || null;
    }
    return null;
  }

  private async getCsrfToken(): Promise<string | null> {
    // Try to get CSRF token from cookie first (Django sets it as 'csrftoken')
    let cookieToken = this.getCookie('csrftoken');
    if (cookieToken) {
      return decodeURIComponent(cookieToken);
    }

    // If not in cookie, fetch it from the CSRF endpoint
    // This will set the cookie via @ensure_csrf_cookie decorator
    try {
      const response = await fetch(`${this.baseURL}/auth/csrf/`, {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        // Check cookie again after the request (it should be set now by Django)
        cookieToken = this.getCookie('csrftoken');
        if (cookieToken) {
          return decodeURIComponent(cookieToken);
        }
        // Fallback to token from response body
        if (data.csrfToken) {
          return data.csrfToken;
        }
      } else {
        console.warn('CSRF endpoint returned status:', response.status);
      }
    } catch (error) {
      console.warn('Could not fetch CSRF token:', error);
    }

    return null;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;

    // Get CSRF token for POST, PUT, PATCH, DELETE requests
    // Always fetch fresh token for state-changing requests to avoid stale tokens
    let csrfToken: string | null = null;
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(options.method || '')) {
      csrfToken = await this.getCsrfToken();
      if (csrfToken) {
        this.csrfToken = csrfToken; // Cache it for potential retries
      } else {
        console.error('CSRF token not available for', options.method, 'request to', endpoint);
        console.error('Available cookies:', typeof document !== 'undefined' ? document.cookie : 'N/A (server-side)');
      }
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> || {}),
    };

    // Add CSRF token to headers if available
    if (csrfToken) {
      headers['X-CSRFToken'] = csrfToken;
      // Debug logging (remove in production)
      if (process.env.NODE_ENV === 'development') {
        console.log('Sending CSRF token for', options.method, 'request to', endpoint);
      }
    } else if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(options.method || '')) {
      console.error('WARNING: No CSRF token available for', options.method, 'request to', endpoint);
    }

    const config: RequestInit = {
      ...options,
      headers,
      credentials: 'include', // Important for session cookies
    };

    try {
      const response = await fetch(url, config);

      // Handle CSRF errors - try to refresh token and retry once
      if (response.status === 403 && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(options.method || '')) {
        console.error('CSRF 403 error on', options.method, endpoint);
        console.error('CSRF token used:', csrfToken ? 'Present' : 'Missing');
        console.error('Cookies:', typeof document !== 'undefined' ? document.cookie : 'N/A');

        // Clear cached token and try to get a fresh one
        this.csrfToken = null;
        const freshToken = await this.getCsrfToken();

        console.error('Fresh CSRF token:', freshToken ? 'Obtained' : 'Failed to obtain');

        if (freshToken) {
          // Retry the request with fresh token
          const retryHeaders = { ...headers, 'X-CSRFToken': freshToken };
          const retryConfig = { ...config, headers: retryHeaders };
          const retryResponse = await fetch(url, retryConfig);

          if (retryResponse.status === 204 || retryResponse.body === null) {
            return {} as T;
          }

          // Try to parse JSON response
          let retryData: JsonRecord;
          try {
            const text = await retryResponse.text();
            retryData = text ? parseJsonRecord(text) : {};
          } catch {
            retryData = { detail: 'Failed to parse response' };
          }

          if (!retryResponse.ok) {
            const error: ApiError = {
              message: getRecordMessage(
                retryData,
                'CSRF validation failed. Please refresh the page and try again.'
              ),
              status: retryResponse.status,
            };
            throw error;
          }
          return retryData as T;
        } else {
          // If we still don't have a token, throw a helpful error
          const error: ApiError = {
            message: 'CSRF token could not be obtained. Please refresh the page and try again.',
            status: 403,
          };
          throw error;
        }
      }

      // Handle empty responses
      if (response.status === 204 || response.body === null) {
        return {} as T;
      }

      // Try to parse JSON response
      let data: JsonRecord;
      const contentType = response.headers.get('content-type');
      const isJson = contentType && contentType.includes('application/json');

      try {
        if (isJson) {
          const text = await response.text();
          data = text ? JSON.parse(text) : {};
        } else {
          // Handle HTML error responses (like Django debug pages)
          const text = await response.text();
          let errorMessage = 'An error occurred';

          // Try to extract meaningful error from HTML
          if (text.includes('<title>')) {
            // Extract error type from title tag
            const titleMatch = text.match(/<title>([^<]+)<\/title>/i);
            if (titleMatch) {
              const title = titleMatch[1];
              // Extract error type (e.g., "IntegrityError at /api/sessions/")
              if (title.includes('IntegrityError')) {
                errorMessage = 'Database integrity error. This usually means there\'s a conflict with existing data.';
              } else if (title.includes('DoesNotExist')) {
                errorMessage = 'The requested resource was not found.';
              } else if (title.includes('ValidationError')) {
                errorMessage = 'Validation error. Please check your input.';
              } else if (title.includes('PermissionDenied')) {
                errorMessage = 'You don\'t have permission to perform this action.';
              } else {
                // Extract just the error type
                const errorType = title.split(' at ')[0];
                errorMessage = `${errorType}. Please try again or contact support if the problem persists.`;
              }
            }

            // Try to extract more details from the error message in the HTML
            const errorDetailMatch = text.match(/<pre[^>]*>([^<]+)<\/pre>/i);
            if (errorDetailMatch) {
              const detail = errorDetailMatch[1].trim();
              if (detail.length < 200) { // Only use if it's not too long
                errorMessage += ` Details: ${detail}`;
              }
            }
          } else {
            // Not HTML, use the text as is (but limit length)
            errorMessage = text.length > 200 ? text.substring(0, 200) + '...' : text;
          }

          data = { detail: errorMessage };
        }
      } catch (parseError) {
        // If JSON parsing fails, create a meaningful error
        const error: ApiError = {
          message: `Failed to parse response: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`,
          status: response.status,
        };
        throw error;
      }

      if (!response.ok) {
        const error: ApiError = {
          message: getRecordMessage(data, 'An error occurred'),
          status: response.status,
        };
        throw error;
      }

      return data as T;
    } catch (error: unknown) {
      if (isApiError(error)) {
        throw error;
      }

      // Better error extraction for different error types
      let errorMessage = 'Network error. Please check your connection.';
      let errorStatus = 0;

      if (error instanceof Error) {
        errorMessage = error.message || errorMessage;
        // Check for network errors
        if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
          errorMessage = 'Cannot reach server. Please check your internet connection.';
        }
      } else if (typeof error === "object" && error !== null) {
        const record = error as JsonRecord;
        const messageValue = record.message ?? record.error ?? record.detail;
        if (typeof messageValue === "string") {
          errorMessage = messageValue;
        }
        const statusValue = record.status ?? record.statusCode;
        if (typeof statusValue === "number") {
          errorStatus = statusValue;
        }
      } else if (typeof error === 'string') {
        errorMessage = error;
      }

      // If it's a network error or other error, wrap it
      const apiError: ApiError = {
        message: errorMessage,
        status: errorStatus,
      };
      throw apiError;
    }
  }

  async get<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  async post<T>(endpoint: string, data?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async put<T>(endpoint: string, data?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async patch<T>(endpoint: string, data?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }

  /** POST with FormData (e.g. file upload). Do not set Content-Type so browser sets multipart boundary. */
  async postFormData<T>(endpoint: string, formData: FormData): Promise<T> {
    const csrfToken = await this.getCsrfToken();
    const headers: Record<string, string> = {};
    if (csrfToken) headers['X-CSRFToken'] = csrfToken;
    const url = `${this.baseURL}${endpoint}`;
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData,
      credentials: 'include',
    });
    if (response.status === 204 || response.body === null) return {} as T;
    const text = await response.text();
    const data = text ? parseJsonRecord(text) : {};
    if (!response.ok) {
      const err: ApiError = {
        message: getRecordMessage(data, 'Request failed'),
        status: response.status,
      };
      throw err;
    }
    return data as T;
  }
}

export const api = new ApiClient(API_BASE_URL);

/** OCR: upload PDF or image, get extracted workout plan JSON */
export interface OcrPlanResponse {
  name: string;
  title?: string;
  duration_days: number;
  workoutDays: Array<{
    name: string;
    exercises: Array<{
      name: string;
      sets: number;
      reps: number;
      weight: number;
      sets_range?: string;
      reps_range?: string;
    }>;
  }>;
}

export const ocrApi = {
  extractPlan: async (file: File): Promise<OcrPlanResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    return api.postFormData<OcrPlanResponse>('/plans/ocr/', formData);
  },

  extractPlanLLM: async (file: File): Promise<OcrPlanResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    return api.postFormData<OcrPlanResponse>('/plans/ocr-llm/', formData);
  },

  extractPlanFromText: async (text: string): Promise<OcrPlanResponse> => {
    return api.post<OcrPlanResponse>('/plans/text/', { text });
  },
};

// Auth API
export const authApi = {
  // Get CSRF token before login
  getCsrfToken: async () => {
    try {
      // Get CSRF token from the dedicated endpoint
      const response = await api.get<{ csrfToken: string }>('/auth/csrf/');
      if (response.csrfToken) {
        api.setCsrfToken(response.csrfToken);
      }
    } catch (error) {
      // Ignore errors - this is just to get CSRF token
      console.warn('Could not get CSRF token:', error);
    }
  },

  login: async (email: string, password: string) => {
    // Ensure we have CSRF token before login
    if (!api.getCachedCsrfToken()) {
      await authApi.getCsrfToken();
    }

    const response = await api.post<{
      success: boolean;
      user: {
        id: number;
        username: string;
        email: string;
        first_name?: string;
        last_name?: string;
        role?: string;
      };
    }>(
      '/auth/login/',
      { email, password }
    );

    if (response.success) {
      api.setCsrfToken(null);
      await authApi.getCsrfToken();
    }

    return response;
  },

  register: async (payload: {
    email: string;
    password: string;
    username?: string;
    first_name?: string;
    last_name?: string;
  }) => {
    if (!api.getCachedCsrfToken()) {
      await authApi.getCsrfToken();
    }

    return api.post<{ success: boolean; message: string }>(
      '/auth/register/',
      payload
    );
  },

  verifyEmail: async (uid: string, token: string) => {
    return api.post<{ success: boolean; message: string }>(
      '/auth/verify-email/',
      { uid, token }
    );
  },

  resendVerificationEmail: async (email: string) => {
    if (!api.getCachedCsrfToken()) {
      await authApi.getCsrfToken();
    }

    return api.post<{ success: boolean; message: string }>(
      '/auth/resend-verification/',
      { email: email.trim().toLowerCase() }
    );
  },

  logout: async () => {
    return api.post<{ success: boolean }>('/auth/logout/');
  },

  getCurrentUser: async () => {
    return api.get<{
      id: number;
      username: string;
      email: string;
      first_name?: string;
      last_name?: string;
      role?: string;
    }>('/auth/me/');
  },
};

export async function verifyEmail(uid: string, token: string) {
  return api.post<{ success: boolean; message: string }>(
    '/auth/verify-email/',
    { uid, token }
  );
}

export async function resendVerificationEmail(email: string) {
  if (!api.getCachedCsrfToken()) {
    await authApi.getCsrfToken();
  }

  return api.post<{ success: boolean; message: string }>(
    '/auth/resend-verification/',
    { email: email.trim().toLowerCase() }
  );
}

// Admin API
export interface AdminUser {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: 'coach' | 'trainer' | 'user';
  profile_id: number | null;
  ai_quotas: AiQuotas;
  ai_usage: AiQuotas;
  is_staff: boolean;
  is_active: boolean;
  date_joined: string;
  last_login: string | null;
}

export interface AiQuotas {
  workout_plan: number;
  ocr_landingai: number;
  ocr_llm: number;
  text_plan: number;
}

export interface CreateUserData {
  username: string;
  email?: string;
  password: string;
  first_name?: string;
  last_name?: string;
  role?: 'coach' | 'trainer' | 'user';
  ai_quotas?: AiQuotas;
}

export interface UpdateUserData {
  username?: string;
  email?: string;
  password?: string;
  first_name?: string;
  last_name?: string;
  role?: 'coach' | 'trainer' | 'user';
  ai_quotas?: AiQuotas;
  is_active?: boolean;
  is_staff?: boolean;
}

export const adminApi = {
  checkPermission: async () => {
    return api.get<{ is_admin: boolean; is_superuser: boolean }>('/admin/check/');
  },

  listUsers: async () => {
    return api.get<AdminUser[]>('/admin/users/');
  },

  createUser: async (userData: CreateUserData) => {
    return api.post<AdminUser>('/admin/users/create/', userData);
  },

  getUser: async (userId: number) => {
    return api.get<AdminUser>(`/admin/users/${userId}/`);
  },

  updateUser: async (userId: number, userData: UpdateUserData) => {
    return api.put<AdminUser>(`/admin/users/${userId}/`, userData);
  },

  deleteUser: async (userId: number) => {
    return api.delete<{ success: boolean }>(`/admin/users/${userId}/`);
  },
};
