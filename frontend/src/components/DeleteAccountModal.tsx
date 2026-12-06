import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { ErrorBanner } from "@/components/ErrorBanner";
import { colors, radii, spacing, typography } from "@/theme";

interface DeleteAccountModalProps {
  visible: boolean;
  submitting: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteAccountModal({
  visible,
  submitting,
  errorMessage = null,
  onCancel,
  onConfirm,
}: DeleteAccountModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!submitting) {
          onCancel();
        }
      }}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Delete your account?</Text>
          <Text style={styles.body}>
            Your account will be deactivated immediately, all active sessions across devices will be
            revoked, and your personal health data will be permanently purged after the retention
            window.
          </Text>
          <ErrorBanner message={errorMessage} />
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              disabled={submitting}
              onPress={onCancel}
              style={[styles.button, styles.cancelButton]}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={submitting}
              onPress={onConfirm}
              style={[styles.button, styles.deleteButton]}
            >
              <Text style={styles.deleteText}>
                {submitting ? "Deleting..." : "Confirm Delete"}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: "center",
    padding: spacing.xl,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.xl,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.sm,
  },
  button: {
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 11,
  },
  cancelButton: {
    backgroundColor: colors.surfaceDisabled,
  },
  cancelText: {
    color: colors.textPrimary,
    ...typography.label,
  },
  deleteButton: {
    backgroundColor: colors.danger,
  },
  deleteText: {
    color: colors.textOnBrand,
    ...typography.label,
  },
});
