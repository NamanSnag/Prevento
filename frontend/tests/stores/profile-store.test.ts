import * as profileApi from "@/features/profile/api";
import { useProfileStore } from "@/stores/profile-store";

const SAMPLE_PROFILE = {
  id: "p-1",
  user_id: "u-1",
  display_name: "Alex",
  birth_year: 1995,
  gender: null,
  height_cm: 170,
  preferred_weight_unit: "kg" as const,
  preferred_hydration_unit: "ml" as const,
  activity_level: "moderate" as const,
  daily_water_goal_ml: 2500,
  daily_step_goal: 8000,
  daily_calorie_goal: 2000,
  period_tracking_enabled: false,
  created_at: "2026-12-06T00:00:00Z",
  updated_at: "2026-12-06T00:00:00Z",
};

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("useProfileStore (Zustand)", () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useProfileStore.getState().clearProfile();
  });

  it("fetches, updates, preserves/clears syncWarning, and clears profile cleanly", async () => {
    useProfileStore.getState().setSyncWarning("Initial preferences not synced.");
    jest.spyOn(profileApi, "fetchMyProfile").mockResolvedValue(SAMPLE_PROFILE);
    await useProfileStore.getState().fetchProfile();
    expect(useProfileStore.getState().profile?.display_name).toBe("Alex");
    expect(useProfileStore.getState().syncWarning).toBe("Initial preferences not synced.");

    jest.spyOn(profileApi, "updateMyProfile").mockResolvedValue({
      ...SAMPLE_PROFILE,
      display_name: "Alex Updated",
    });
    await useProfileStore.getState().updateProfile({ display_name: "Alex Updated" });
    expect(useProfileStore.getState().profile?.display_name).toBe("Alex Updated");
    expect(useProfileStore.getState().syncWarning).toBeNull();

    useProfileStore.getState().setSyncWarning("Warn before clear");
    useProfileStore.getState().clearProfile();
    expect(useProfileStore.getState().profile).toBeNull();
    expect(useProfileStore.getState().syncWarning).toBeNull();
  });

  it("sets error states and clears loading/saving flags when fetch or update fails", async () => {
    jest.spyOn(profileApi, "fetchMyProfile").mockRejectedValue(new Error("Fetch failed"));
    await expect(useProfileStore.getState().fetchProfile()).rejects.toThrow("Fetch failed");
    expect(useProfileStore.getState().loading).toBe(false);
    expect(useProfileStore.getState().error).toBe("Fetch failed");

    jest.spyOn(profileApi, "updateMyProfile").mockRejectedValue(new Error("Save failed"));
    await expect(
      useProfileStore.getState().updateProfile({ display_name: "Alex" })
    ).rejects.toThrow("Save failed");
    expect(useProfileStore.getState().saving).toBe(false);
    expect(useProfileStore.getState().error).toBe("Save failed");
  });

  it("ignores stale fetchProfile and updateProfile results after clearProfile", async () => {
    const deferredFetch = createDeferred<typeof SAMPLE_PROFILE>();
    const deferredUpdate = createDeferred<typeof SAMPLE_PROFILE>();
    jest.spyOn(profileApi, "fetchMyProfile").mockReturnValue(deferredFetch.promise);
    jest.spyOn(profileApi, "updateMyProfile").mockReturnValue(deferredUpdate.promise);

    const fetchPromise = useProfileStore.getState().fetchProfile();
    const updatePromise = useProfileStore.getState().updateProfile({ display_name: "Old User" });

    useProfileStore.getState().clearProfile();

    deferredFetch.resolve(SAMPLE_PROFILE);
    deferredUpdate.reject(new Error("Stale update error"));

    await fetchPromise;
    await expect(updatePromise).rejects.toThrow("Stale update error");

    expect(useProfileStore.getState().profile).toBeNull();
    expect(useProfileStore.getState().error).toBeNull();
    expect(useProfileStore.getState().loading).toBe(false);
    expect(useProfileStore.getState().saving).toBe(false);
  });
});
