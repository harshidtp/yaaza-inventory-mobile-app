import { useCallback, useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { VideoView, useVideoPlayer } from "expo-video";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAppTheme } from "@/context/ThemeContext";
import { supabase } from "@/lib/supabase";

const DARK_VIDEO = require("../assets/animations/YAAZA-dARK.mp4");
const LIGHT_VIDEO = require("../assets/animations/YAAZA.mp4");
const ONBOARDING_KEY = "yaaza-onboarding-completed";

export default function OpeningScreen() {
  const router = useRouter();
  const { isDark, colors } = useAppTheme();
  const hasNavigated = useRef(false);

  const player = useVideoPlayer(
    isDark ? DARK_VIDEO : LIGHT_VIDEO,
    (videoPlayer) => {
      videoPlayer.loop = false;
    },
  );

  const continueToApp = useCallback(async () => {
    if (hasNavigated.current) return;
    hasNavigated.current = true;

    try {
      const [onboardingCompleted, sessionResult] = await Promise.all([
        AsyncStorage.getItem(ONBOARDING_KEY),
        supabase.auth.getSession(),
      ]);

      if (sessionResult.data.session) {
        router.replace("/(tabs)");
      } else if (onboardingCompleted === "true") {
        router.replace("/login");
      } else {
        router.replace("/onboarding");
      }
    } catch (error) {
      console.warn("Opening navigation error:", error);
      router.replace("/onboarding");
    }
  }, [router]);

  useEffect(() => {
    const subscription = player.addListener("playToEnd", () => {
      continueToApp();
    });

    player.play();

    return () => subscription.remove();
  }, [player, continueToApp]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <VideoView
        player={player}
        style={styles.video}
        contentFit="contain"
        nativeControls={false}
      />

      <Pressable
        onPress={continueToApp}
        style={styles.skipButton}
        accessibilityRole="button"
        accessibilityLabel="Skip introduction"
      >
        <Text style={[styles.skipText, { color: colors.textSecondary }]}>
          Skip
        </Text>
      </Pressable>

      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} size="small" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  video: {
    width: "100%",
    height: "100%",
  },
  skipButton: {
    position: "absolute",
    top: 60,
    right: 24,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  skipText: {
    fontSize: 14,
    fontWeight: "600",
  },
  loading: {
    position: "absolute",
    bottom: 45,
  },
});
