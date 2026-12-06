import React from "react";
import { fireEvent, render, waitFor } from "@testing-library/react-native";

import LoginScreen from "@/app/(auth)/login";
import { ApiError } from "@/lib/api-client";
import { useAuthStore } from "@/stores/auth-store";

describe("LoginScreen (preva. UI + Zustand)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({
      status: "unauthenticated",
      user: null,
      signInWithPassword: jest.fn().mockResolvedValue(undefined),
      signInWithGoogle: jest.fn().mockResolvedValue("success"),
    });
  });

  it("triggers Google sign-in from the Welcome Back sheet", async () => {
    const signInWithGoogle = jest.fn().mockResolvedValue("success");
    useAuthStore.setState({ signInWithGoogle });

    const { getByText } = await render(<LoginScreen />);
    expect(getByText("preva.")).toBeTruthy();
    expect(getByText("Welcome Back")).toBeTruthy();

    await fireEvent.press(getByText("Continue with Google"));
    await waitFor(() => {
      expect(signInWithGoogle).toHaveBeenCalledTimes(1);
    });
  });

  it("expands email login form, validates fields, toggles password, and handles 429", async () => {
    const signInWithPassword = jest
      .fn()
      .mockRejectedValueOnce(new ApiError(429, "Too many requests", 30))
      .mockResolvedValueOnce(undefined);
    useAuthStore.setState({ signInWithPassword });

    const { getByLabelText, getByText } = await render(<LoginScreen />);
    await fireEvent.press(getByText("Sign in with Email"));

    await fireEvent.press(getByText("Sign In"));
    expect(getByText("Enter both your email and password.")).toBeTruthy();
    expect(signInWithPassword).not.toHaveBeenCalled();

    await fireEvent.changeText(getByLabelText("Email"), "  alice@example.com ");
    await fireEvent.changeText(getByLabelText("Password"), "StrongPass123!");
    await fireEvent.press(getByLabelText("Show Password"));
    expect(getByLabelText("Hide Password")).toBeTruthy();

    await fireEvent.press(getByText("Sign In"));
    await waitFor(() => {
      expect(getByText("Too many attempts. Try again in 30s.")).toBeTruthy();
    });
    expect(signInWithPassword).toHaveBeenCalledWith("alice@example.com", "StrongPass123!");
  });
});
