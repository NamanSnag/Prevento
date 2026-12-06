import { getApiBaseUrl } from "@/lib/config";

describe("getApiBaseUrl", () => {
  const originalEnv = process.env.EXPO_PUBLIC_API_URL;
  const originalDev = (globalThis as { __DEV__?: boolean }).__DEV__;

  afterEach(() => {
    process.env.EXPO_PUBLIC_API_URL = originalEnv;
    (globalThis as { __DEV__?: boolean }).__DEV__ = originalDev;
  });

  it("allows http://localhost in dev and rejects non-https in production", () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = true;
    delete process.env.EXPO_PUBLIC_API_URL;
    expect(getApiBaseUrl()).toBe("http://localhost:8000");

    process.env.EXPO_PUBLIC_API_URL = "http://192.168.1.10:8000/";
    expect(getApiBaseUrl()).toBe("http://192.168.1.10:8000");

    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    process.env.EXPO_PUBLIC_API_URL = "http://api.healthtrack.example";
    expect(() => getApiBaseUrl()).toThrow("https://");

    process.env.EXPO_PUBLIC_API_URL = "https://api.healthtrack.example/";
    expect(getApiBaseUrl()).toBe("https://api.healthtrack.example");
  });
});
