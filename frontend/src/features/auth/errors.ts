/**
 * Shared authentication error formatting for mobile auth screens.
 */
import { ApiError } from "@/lib/api-client";

export function formatAuthError(err: unknown, fallback = "Authentication failed."): string {
  if (err instanceof ApiError) {
    if (err.status === 429 && err.retryAfterSeconds) {
      return `Too many attempts. Try again in ${err.retryAfterSeconds}s.`;
    }
    return err.message;
  }
  return err instanceof Error ? err.message : fallback;
}
