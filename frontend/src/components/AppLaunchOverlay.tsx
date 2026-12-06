/**
 * Full-screen botanical startup overlay bridging native SplashScreen to the first route.
 * Renders zero user/health data and honors OS Reduce Motion accessibility preferences.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import * as SplashScreen from "expo-splash-screen";
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from "react-native";

import { BotanicalBackdrop } from "@/components/BotanicalBackdrop";
import { colors, shadows, spacing, typography } from "@/theme";

const ENTRANCE_MIN_MS = 650;
const REDUCE_MOTION_MIN_MS = 120;
const EXIT_FADE_MS = 240;
const REDUCE_MOTION_FADE_MS = 140;

interface AppLaunchOverlayProps {
  isBootstrapping: boolean;
}

export function AppLaunchOverlay({ isBootstrapping }: AppLaunchOverlayProps) {
  const [visible, setVisible] = useState(true);
  const [minBeatDone, setMinBeatDone] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  const [anim] = useState(() => {
    const overlayOpacity = new Animated.Value(1);
    const leafOpacity = new Animated.Value(0);
    const leafScale = new Animated.Value(0.86);
    const leafRotate = new Animated.Value(-8);
    const pulseScale = new Animated.Value(1);
    const copyOpacity = new Animated.Value(0);
    const copyTranslateY = new Animated.Value(12);

    return {
      overlayOpacity,
      leafOpacity,
      leafScale,
      leafRotate,
      pulseScale,
      copyOpacity,
      copyTranslateY,
      leafRotateDeg: leafRotate.interpolate({
        inputRange: [-8, 0],
        outputRange: ["-8deg", "0deg"],
      }),
      combinedLeafScale: Animated.multiply(leafScale, pulseScale),
    };
  });

  const splashHiddenRef = useRef(false);
  const exitStartedRef = useRef(false);
  const pulseLoopRef = useRef<Animated.CompositeAnimation | null>(null);

  const hideNativeSplashSafely = useCallback(() => {
    if (splashHiddenRef.current) return;
    splashHiddenRef.current = true;
    try {
      void SplashScreen.hideAsync().catch(() => {
        // Ignore native splash errors in headless, web, or test environments.
      });
    } catch {
      // Ignore synchronous native module errors.
    }
  }, []);

  useEffect(() => {
    let active = true;
    let beatTimer: ReturnType<typeof setTimeout> | null = null;
    let entranceAnim: Animated.CompositeAnimation | null = null;

    const startLaunchSequence = async () => {
      let reduced = false;
      try {
        reduced = await AccessibilityInfo.isReduceMotionEnabled();
      } catch {
        reduced = false;
      }

      if (!active) return;
      setReduceMotion(reduced);

      if (reduced) {
        anim.leafOpacity.setValue(1);
        anim.leafScale.setValue(1);
        anim.leafRotate.setValue(0);
        anim.copyOpacity.setValue(1);
        anim.copyTranslateY.setValue(0);
        beatTimer = setTimeout(() => {
          if (active) setMinBeatDone(true);
        }, REDUCE_MOTION_MIN_MS);
        return;
      }

      entranceAnim = Animated.parallel([
        Animated.timing(anim.leafOpacity, {
          toValue: 1,
          duration: 280,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(anim.leafScale, {
          toValue: 1,
          friction: 6,
          tension: 72,
          useNativeDriver: true,
        }),
        Animated.timing(anim.leafRotate, {
          toValue: 0,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.delay(140),
          Animated.parallel([
            Animated.timing(anim.copyOpacity, {
              toValue: 1,
              duration: 300,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(anim.copyTranslateY, {
              toValue: 0,
              duration: 340,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
          ]),
        ]),
      ]);
      entranceAnim.start();

      const pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(anim.pulseScale, {
            toValue: 1.04,
            duration: 950,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(anim.pulseScale, {
            toValue: 1,
            duration: 950,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ])
      );
      pulseLoopRef.current = pulseLoop;
      pulseLoop.start();

      beatTimer = setTimeout(() => {
        if (active) setMinBeatDone(true);
      }, ENTRANCE_MIN_MS);
    };

    void startLaunchSequence();

    return () => {
      active = false;
      if (beatTimer) clearTimeout(beatTimer);
      entranceAnim?.stop();
      pulseLoopRef.current?.stop();
    };
  }, [anim]);

  useEffect(() => {
    if (!visible || isBootstrapping || !minBeatDone || exitStartedRef.current) {
      return;
    }

    exitStartedRef.current = true;
    hideNativeSplashSafely();
    pulseLoopRef.current?.stop();

    let active = true;
    const fadeDuration = reduceMotion ? REDUCE_MOTION_FADE_MS : EXIT_FADE_MS;

    const finishExit = () => {
      if (active) setVisible(false);
    };

    // Safety timer guarantees the overlay never blocks startup if native animations stall.
    const fallbackTimer = setTimeout(finishExit, fadeDuration + 80);

    const exitAnim = Animated.timing(anim.overlayOpacity, {
      toValue: 0,
      duration: fadeDuration,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });

    exitAnim.start(() => {
      clearTimeout(fallbackTimer);
      finishExit();
    });

    return () => {
      active = false;
      clearTimeout(fallbackTimer);
      exitAnim.stop();
      exitStartedRef.current = false;
    };
  }, [anim, hideNativeSplashSafely, isBootstrapping, minBeatDone, reduceMotion, visible]);

  if (!visible) {
    return null;
  }

  const isExiting = !isBootstrapping && minBeatDone;

  return (
    <Animated.View
      testID="app-launch-overlay"
      accessibilityLabel="Loading preva."
      onLayout={hideNativeSplashSafely}
      pointerEvents={isExiting ? "none" : "auto"}
      style={[styles.overlay, { opacity: anim.overlayOpacity }]}
    >
      <BotanicalBackdrop variant="hero" />

      <View style={styles.centerContent}>
        <Animated.View
          accessibilityElementsHidden={true}
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.leafBadge,
            {
              opacity: anim.leafOpacity,
              transform: [
                { scale: anim.combinedLeafScale },
                { rotate: anim.leafRotateDeg },
              ],
            },
          ]}
        >
          <Ionicons name="leaf" size={38} color={colors.textOnBrand} />
        </Animated.View>

        <Animated.View
          style={[
            styles.copyWrap,
            {
              opacity: anim.copyOpacity,
              transform: [{ translateY: anim.copyTranslateY }],
            },
          ]}
        >
          <Text style={styles.wordmark}>preva.</Text>
          <Text style={styles.tagline}>Prevent today. Live better.</Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 50,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  centerContent: {
    alignItems: "center",
    paddingHorizontal: spacing.xl,
  },
  leafBadge: {
    width: 76,
    height: 76,
    borderTopLeftRadius: 38,
    borderBottomRightRadius: 38,
    borderTopRightRadius: 14,
    borderBottomLeftRadius: 14,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.cta,
  },
  copyWrap: {
    marginTop: spacing.lg,
    alignItems: "center",
  },
  wordmark: {
    ...typography.brandHero,
    color: colors.brandDeep,
  },
  tagline: {
    marginTop: spacing.xs,
    ...typography.subtitle,
    color: colors.brandDeep,
    fontWeight: "600",
  },
});
