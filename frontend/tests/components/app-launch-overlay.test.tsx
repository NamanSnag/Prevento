import React from "react";
import { AccessibilityInfo, Animated } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
import * as SplashScreen from "expo-splash-screen";

import { AppLaunchOverlay } from "@/components/AppLaunchOverlay";
import IndexScreen from "@/app/index";
import RootLayout from "@/app/_layout";
import { useAuthStore } from "@/stores/auth-store";

describe("AppLaunchOverlay and root startup flow", () => {
  const originalAuthState = useAuthStore.getState();

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    useAuthStore.setState({
      status: originalAuthState.status,
      user: originalAuthState.user,
      bootstrap: originalAuthState.bootstrap,
    });
    jest
      .spyOn(AccessibilityInfo, "isReduceMotionEnabled")
      .mockResolvedValue(false);
  });

  afterEach(() => {
    useAuthStore.setState({
      status: originalAuthState.status,
      user: originalAuthState.user,
      bootstrap: originalAuthState.bootstrap,
    });
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("hides native splash on layout, holds during bootstrap, sets pointerEvents none on exit, and unmounts", async () => {
    const view = await render(<AppLaunchOverlay isBootstrapping={true} />);

    expect(view.getByText("preva.")).toBeTruthy();
    expect(view.getByText("Prevent today. Live better.")).toBeTruthy();

    const overlay = view.getByTestId("app-launch-overlay");
    expect(overlay.props.pointerEvents).toBe("auto");

    await fireEvent(overlay, "layout", {
      nativeEvent: { layout: { width: 390, height: 844 } },
    });
    expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);

    // Flush mount AccessibilityInfo check and minimum entrance beat while still bootstrapping.
    await act(async () => {
      await jest.advanceTimersByTimeAsync(700);
    });
    expect(view.queryByTestId("app-launch-overlay")).toBeTruthy();

    // Flip bootstrap to finished -> pointerEvents immediately switches to "none", then overlay fades out.
    await view.rerender(<AppLaunchOverlay isBootstrapping={false} />);
    expect(view.getByTestId("app-launch-overlay").props.pointerEvents).toBe("none");

    await act(async () => {
      await jest.advanceTimersByTimeAsync(400);
    });

    expect(view.queryByTestId("app-launch-overlay")).toBeNull();
  });

  it("honors OS Reduce Motion accessibility setting without invoking spring or loop", async () => {
    jest
      .spyOn(AccessibilityInfo, "isReduceMotionEnabled")
      .mockResolvedValue(true);
    const springSpy = jest.spyOn(Animated, "spring");
    const loopSpy = jest.spyOn(Animated, "loop");

    const view = await render(<AppLaunchOverlay isBootstrapping={false} />);
    expect(view.getByTestId("app-launch-overlay")).toBeTruthy();

    await act(async () => {
      await jest.advanceTimersByTimeAsync(200);
    });
    expect(springSpy).not.toHaveBeenCalled();
    expect(loopSpy).not.toHaveBeenCalled();

    await act(async () => {
      await jest.advanceTimersByTimeAsync(300);
    });

    expect(view.queryByTestId("app-launch-overlay")).toBeNull();
  });

  it("handles native SplashScreen and AccessibilityInfo errors and unmounts via fallback timer", async () => {
    jest
      .spyOn(AccessibilityInfo, "isReduceMotionEnabled")
      .mockRejectedValue(new Error("Accessibility unavailable"));
    (SplashScreen.hideAsync as jest.Mock).mockImplementationOnce(() => {
      throw new Error("Splash unavailable");
    });
    jest.spyOn(Animated, "timing").mockImplementation(() => ({
      start: jest.fn(),
      stop: jest.fn(),
      reset: jest.fn(),
    }));

    const view = await render(<AppLaunchOverlay isBootstrapping={false} />);

    // Exit should invoke hideNativeSplashSafely without throwing even before onLayout fires.
    await act(async () => {
      await jest.advanceTimersByTimeAsync(700);
    });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(400);
    });

    expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
    expect(view.queryByTestId("app-launch-overlay")).toBeNull();
  });

  it("runs bootstrap in RootLayout and renders clean IndexScreen loading surface without spinner", async () => {
    const bootstrapMock = jest.fn().mockResolvedValue(undefined);
    useAuthStore.setState({
      status: "loading",
      user: null,
      bootstrap: bootstrapMock,
    });

    const rootView = await render(<RootLayout />);
    expect(bootstrapMock).toHaveBeenCalledTimes(1);
    expect(rootView.getByTestId("app-launch-overlay")).toBeTruthy();

    const indexView = await render(<IndexScreen />);
    expect(indexView.getByTestId("index-loading")).toBeTruthy();
  });
});
