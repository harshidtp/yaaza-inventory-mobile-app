import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "@/context/ThemeContext";

const ONBOARDING_KEY = "yaaza-onboarding-completed";

export default function OnboardingScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();

  async function getStarted() {
    await AsyncStorage.setItem(ONBOARDING_KEY, "true");
    router.replace("/login");
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <Text style={[styles.brand, { color: colors.primary }]}>YAAZA</Text>
        <Text style={[styles.title, { color: colors.text }]}>
          Manage your business.
          {"\n"}All in one place.
        </Text>
        <Text style={[styles.description, { color: colors.textSecondary }]}>
          Keep track of projects, payments, expenses and your team's work with
          one simple workspace.
        </Text>
      </View>

      <Pressable
        onPress={getStarted}
        style={[styles.button, { backgroundColor: colors.primary }]}
      >
        <Text style={styles.buttonText}>Get Started</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 28,
    paddingTop: 100,
    paddingBottom: 45,
    justifyContent: "space-between",
  },
  content: {
    marginTop: 100,
  },
  brand: {
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: 4,
    marginBottom: 32,
  },
  title: {
    fontSize: 36,
    fontWeight: "800",
    lineHeight: 45,
  },
  description: {
    fontSize: 16,
    lineHeight: 25,
    marginTop: 20,
  },
  button: {
    height: 58,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
});
