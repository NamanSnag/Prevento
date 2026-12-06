import React from "react";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";

import { colors, spacing, typography } from "@/theme";

interface BrandHeaderProps {
  variant?: "hero" | "compact";
  showTagline?: boolean;
}

export function BrandHeader({
  variant = "compact",
  showTagline = false,
}: BrandHeaderProps) {
  const isHero = variant === "hero";

  return (
    <View style={styles.container}>
      <View style={isHero ? styles.heroLockup : styles.compactLockup}>
        <View style={isHero ? styles.heroLeafBadge : styles.compactLeafBadge}>
          <Ionicons
            name="leaf"
            size={isHero ? 26 : 16}
            color={colors.textOnBrand}
          />
        </View>
        <Text style={isHero ? styles.heroWordmark : styles.compactWordmark}>
          preva.
        </Text>
      </View>
      {showTagline ? (
        <Text style={styles.tagline}>{"Prevent today.\nLive better."}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "flex-start",
  },
  heroLockup: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  compactLockup: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  heroLeafBadge: {
    width: 44,
    height: 44,
    borderTopLeftRadius: 22,
    borderBottomRightRadius: 22,
    borderTopRightRadius: 8,
    borderBottomLeftRadius: 8,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  compactLeafBadge: {
    width: 28,
    height: 28,
    borderTopLeftRadius: 14,
    borderBottomRightRadius: 14,
    borderTopRightRadius: 5,
    borderBottomLeftRadius: 5,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  heroWordmark: {
    ...typography.brandHero,
    color: colors.brandDeep,
  },
  compactWordmark: {
    ...typography.brandCompact,
    color: colors.brandDeep,
  },
  tagline: {
    marginTop: spacing.md,
    ...typography.section,
    fontWeight: "600",
    color: colors.brandDeep,
  },
});
