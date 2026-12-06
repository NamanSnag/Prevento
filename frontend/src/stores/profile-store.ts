/**
 * Zustand global store for the authenticated user's wellness profile.
 */
import { create } from "zustand";

import { fetchMyProfile, updateMyProfile } from "@/features/profile/api";
import type { ProfileResponse, ProfileUpdatePayload } from "@/features/profile/types";

export interface ProfileStoreState {
  profile: ProfileResponse | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  syncWarning: string | null;
  profileGeneration: number;
  fetchProfile: () => Promise<ProfileResponse>;
  updateProfile: (payload: ProfileUpdatePayload) => Promise<ProfileResponse>;
  setError: (message: string | null) => void;
  setSyncWarning: (message: string | null) => void;
  clearProfile: () => void;
}

export const useProfileStore = create<ProfileStoreState>((set, get) => ({
  profile: null,
  loading: false,
  saving: false,
  error: null,
  syncWarning: null,
  profileGeneration: 0,

  fetchProfile: async () => {
    const opGeneration = get().profileGeneration;
    set({ loading: true, error: null });
    try {
      const profile = await fetchMyProfile();
      if (get().profileGeneration === opGeneration) {
        set({ profile, loading: false, error: null });
      }
      return profile;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load profile.";
      if (get().profileGeneration === opGeneration) {
        set({ loading: false, error: message });
      }
      throw err;
    }
  },

  updateProfile: async (payload) => {
    const opGeneration = get().profileGeneration;
    set({ saving: true, error: null });
    try {
      const profile = await updateMyProfile(payload);
      if (get().profileGeneration === opGeneration) {
        set({ profile, saving: false, error: null, syncWarning: null });
      }
      return profile;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to save profile.";
      if (get().profileGeneration === opGeneration) {
        set({ saving: false, error: message });
      }
      throw err;
    }
  },

  setError: (message) => set({ error: message }),

  setSyncWarning: (message) => set({ syncWarning: message }),

  clearProfile: () =>
    set((state) => ({
      profile: null,
      loading: false,
      saving: false,
      error: null,
      syncWarning: null,
      profileGeneration: state.profileGeneration + 1,
    })),
}));
