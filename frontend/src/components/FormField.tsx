import React, { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";

import { colors, radii, spacing, typography } from "@/theme";

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

interface FormFieldProps extends TextInputProps {
  label: string;
  showLabel?: boolean;
  leftIcon?: IoniconName;
  helperText?: string;
  enablePasswordToggle?: boolean;
}

export function FormField({
  label,
  showLabel = true,
  leftIcon,
  helperText,
  enablePasswordToggle = false,
  secureTextEntry,
  style,
  onFocus,
  onBlur,
  ...rest
}: FormFieldProps) {
  const [focused, setFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);

  const isSecure = Boolean(secureTextEntry) && !passwordVisible;

  return (
    <View style={styles.container}>
      {showLabel ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.inputWrapper,
          focused && styles.inputWrapperFocused,
        ]}
      >
        {leftIcon ? (
          <Ionicons
            name={leftIcon}
            size={19}
            color={focused ? colors.brandPrimary : colors.textSecondary}
            style={styles.leftIcon}
          />
        ) : null}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={isSecure}
          style={[styles.input, style]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />
        {enablePasswordToggle && secureTextEntry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={passwordVisible ? `Hide ${label}` : `Show ${label}`}
            hitSlop={8}
            onPress={() => setPasswordVisible((prev) => !prev)}
            style={styles.toggleButton}
          >
            <Ionicons
              name={passwordVisible ? "eye-off-outline" : "eye-outline"}
              size={19}
              color={colors.textSecondary}
            />
          </Pressable>
        ) : null}
      </View>
      {helperText ? <Text style={styles.helper}>{helperText}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  label: {
    ...typography.label,
    color: colors.textPrimary,
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceField,
    paddingHorizontal: spacing.md,
    minHeight: 50,
  },
  inputWrapperFocused: {
    borderColor: colors.borderFocused,
    backgroundColor: colors.surface,
  },
  leftIcon: {
    marginRight: spacing.sm,
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.textPrimary,
  },
  toggleButton: {
    paddingLeft: spacing.sm,
    paddingVertical: spacing.xs,
  },
  helper: {
    marginTop: 4,
    ...typography.caption,
    color: colors.textSecondary,
  },
});
