export interface ApiErrorLike {
  message?: string;
  status?: number;
}

export function getErrorMessage(error: unknown, fallback = "An error occurred"): string {
  if (error instanceof Error) {
    return error.message || fallback;
  }
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as ApiErrorLike).message;
    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }
  if (typeof error === "string" && error.length > 0) {
    return error;
  }
  return fallback;
}

export function getErrorStatus(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null && "status" in error) {
    const status = (error as ApiErrorLike).status;
    return typeof status === "number" ? status : undefined;
  }
  return undefined;
}

export function toErrorDetails(error: unknown): ApiErrorLike & { raw?: unknown } {
  return {
    message: getErrorMessage(error),
    status: getErrorStatus(error),
    raw: error,
  };
}
