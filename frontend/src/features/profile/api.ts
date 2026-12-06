/**
 * User health profile API calls (strictly scoped by backend JWT; never sends user_id).
 */
import { apiRequest } from "@/lib/api-client";
import type { ProfileResponse, ProfileUpdatePayload } from "@/features/profile/types";

export function fetchMyProfile(): Promise<ProfileResponse> {
  return apiRequest<ProfileResponse>("/api/v1/profiles/me", {
    method: "GET",
    authenticated: true,
  });
}

export function updateMyProfile(payload: ProfileUpdatePayload): Promise<ProfileResponse> {
  return apiRequest<ProfileResponse>("/api/v1/profiles/me", {
    method: "PATCH",
    body: payload,
    authenticated: true,
  });
}
