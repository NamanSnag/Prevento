import React from "react";
import { StyleSheet, View } from "react-native";

import { colors } from "@/theme";

interface BotanicalBackdropProps {
  variant: "hero" | "topRight" | "bottomCorners";
}

export function BotanicalBackdrop({ variant }: BotanicalBackdropProps) {
  if (variant === "topRight") {
    return (
      <View pointerEvents="none" style={styles.container}>
        <View style={[styles.leaf, styles.topRightLeafLarge]} />
        <View style={[styles.leaf, styles.topRightLeafSmall]} />
      </View>
    );
  }

  if (variant === "bottomCorners") {
    return (
      <View pointerEvents="none" style={styles.container}>
        <View style={[styles.leaf, styles.bottomLeftLeaf]} />
        <View style={[styles.leaf, styles.bottomRightLeaf]} />
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={styles.container}>
      <View style={styles.heroGlowPrimary} />
      <View style={styles.heroGlowSecondary} />
      <View style={[styles.leaf, styles.heroLeafAccent]} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
  },
  leaf: {
    position: "absolute",
    backgroundColor: colors.brandLeafSoft,
  },
  heroGlowPrimary: {
    position: "absolute",
    top: -40,
    right: -30,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: colors.brandSage,
    opacity: 0.9,
  },
  heroGlowSecondary: {
    position: "absolute",
    top: 20,
    left: -60,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: colors.brandMint,
    opacity: 0.85,
  },
  heroLeafAccent: {
    top: 24,
    right: 28,
    width: 96,
    height: 128,
    borderTopLeftRadius: 80,
    borderBottomRightRadius: 80,
    borderTopRightRadius: 14,
    borderBottomLeftRadius: 14,
    opacity: 0.25,
    transform: [{ rotate: "18deg" }],
  },
  topRightLeafLarge: {
    top: -18,
    right: -24,
    width: 140,
    height: 170,
    borderTopLeftRadius: 110,
    borderBottomRightRadius: 110,
    borderTopRightRadius: 18,
    borderBottomLeftRadius: 18,
    opacity: 0.24,
    transform: [{ rotate: "-18deg" }],
  },
  topRightLeafSmall: {
    top: 32,
    right: 48,
    width: 72,
    height: 92,
    borderTopLeftRadius: 64,
    borderBottomRightRadius: 64,
    borderTopRightRadius: 10,
    borderBottomLeftRadius: 10,
    opacity: 0.18,
    transform: [{ rotate: "24deg" }],
  },
  bottomLeftLeaf: {
    bottom: -24,
    left: -18,
    width: 112,
    height: 112,
    borderTopRightRadius: 90,
    borderBottomLeftRadius: 90,
    borderTopLeftRadius: 16,
    borderBottomRightRadius: 16,
    opacity: 0.22,
    transform: [{ rotate: "-14deg" }],
  },
  bottomRightLeaf: {
    bottom: -28,
    right: -12,
    width: 120,
    height: 120,
    borderTopLeftRadius: 96,
    borderBottomRightRadius: 96,
    borderTopRightRadius: 16,
    borderBottomLeftRadius: 16,
    opacity: 0.2,
    transform: [{ rotate: "16deg" }],
  },
});
