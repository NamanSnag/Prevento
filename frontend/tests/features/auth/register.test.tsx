import React from "react";
import { fireEvent, render, waitFor } from "@testing-library/react-native";

import RegisterScreen from "@/app/(auth)/register";
import { ApiError } from "@/lib/api-client";
import { useAuthStore } from "@/stores/auth-store";

describe("RegisterScreen (preva. UI + Zustand)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({
      status: "unauthenticated",
      user: null,
      signUpWithPassword: jest.fn().mockResolvedValue(undefined),
    });
  });

  it("validates birth year and password before calling signUpWithPassword", async () => {
    const signUpWithPassword = jest.fn();
    useAuthStore.setState({ signUpWithPassword });

    const { getByLabelText, getByRole, getByText } = await render(<RegisterScreen />);
    expect(getByText("Create Your Account")).toBeTruthy();

    await fireEvent.changeText(getByLabelText("Birth Year"), "19ab");
    await fireEvent.changeText(getByLabelText("Email Address"), "alice@example.com");
    await fireEvent.changeText(getByLabelText("Password"), "StrongPass123!");
    await fireEvent.press(getByRole("button", { name: "Create Account" }));
    expect(getByText("Enter a valid 4-digit birth year (e.g. 1995).")).toBeTruthy();
    expect(signUpWithPassword).not.toHaveBeenCalled();

    await fireEvent.changeText(getByLabelText("Birth Year"), "1995");
    await fireEvent.changeText(getByLabelText("Password"), "short");
    await fireEvent.press(getByRole("button", { name: "Create Account" }));
    expect(getByText("Password must be at least 8 characters.")).toBeTruthy();
    expect(signUpWithPassword).not.toHaveBeenCalled();
  });

  it("submits profile fields, optional gender, and unit preference and surfaces 409 conflicts", async () => {
    const signUpWithPassword = jest
      .fn()
      .mockRejectedValueOnce(new ApiError(409, "An account with this email already exists."))
      .mockResolvedValueOnce(undefined);
    useAuthStore.setState({ signUpWithPassword });

    const { getByLabelText, getByRole, getByText } = await render(<RegisterScreen />);
    await fireEvent.changeText(getByLabelText("Full Name"), "  Alex Rivera ");
    await fireEvent.changeText(getByLabelText("Birth Year"), "1994");
    await fireEvent.changeText(getByLabelText("Email Address"), "alice@example.com");
    await fireEvent.changeText(getByLabelText("Password"), "StrongPass123!");

    // Toggle Female on, then off, then select Non-binary.
    await fireEvent.press(getByText("Female"));
    expect(getByRole("button", { name: "Female" }).props.accessibilityState).toEqual({
      selected: true,
    });
    await fireEvent.press(getByText("Female"));
    expect(getByRole("button", { name: "Female" }).props.accessibilityState).toEqual({
      selected: false,
    });
    await fireEvent.press(getByText("Non-binary"));
    await fireEvent.press(getByText("Imperial (lb, oz)"));
    await fireEvent.press(getByRole("button", { name: "Create Account" }));

    await waitFor(() => {
      expect(getByText("An account with this email already exists.")).toBeTruthy();
    });
    expect(signUpWithPassword).toHaveBeenCalledWith({
      email: "alice@example.com",
      password: "StrongPass123!",
      fullName: "Alex Rivera",
      birthYear: 1994,
      gender: "non_binary",
      unitSystem: "imperial",
    });

    // Clearing selection submits gender: null cleanly.
    await fireEvent.press(getByText("Non-binary"));
    await fireEvent.press(getByRole("button", { name: "Create Account" }));
    await waitFor(() => {
      expect(signUpWithPassword).toHaveBeenCalledTimes(2);
    });
    expect(signUpWithPassword).toHaveBeenLastCalledWith({
      email: "alice@example.com",
      password: "StrongPass123!",
      fullName: "Alex Rivera",
      birthYear: 1994,
      gender: null,
      unitSystem: "imperial",
    });
  });
});
