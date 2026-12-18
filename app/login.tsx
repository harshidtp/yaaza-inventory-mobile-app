import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Link, useRouter } from "expo-router";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAppTheme } from "@/context/ThemeContext";

export default function LoginScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      Alert.alert("Missing details", "Please enter your email and password.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      Alert.alert("Invalid email", "Please enter a valid email address.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) throw error;

      router.replace("/(tabs)");
    } catch (error) {
      Alert.alert(
        "Login unsuccessful",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const inputBackground = isDark ? "#151B2D" : "#FFFFFF";

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.top}>
          <Text style={[styles.brand, { color: colors.primary }]}>YAAZA</Text>
          <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>
            YOUR BUSINESS WORKSPACE
          </Text>

          <Text style={[styles.title, { color: colors.text }]}>
            Welcome back.
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Sign in to manage your business and keep everything moving.
          </Text>
        </View>

        <View style={styles.form}>
          <Text style={[styles.label, { color: colors.text }]}>
            Email address
          </Text>

          <View
            style={[
              styles.inputContainer,
              { backgroundColor: inputBackground, borderColor: colors.border },
            ]}
          >
            <Mail size={19} color={colors.textSecondary} />
            <TextInput
              style={[styles.input, { color: colors.text }]}
              placeholder="you@company.com"
              placeholderTextColor={colors.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
            />
          </View>

          <Text style={[styles.label, { color: colors.text, marginTop: 22 }]}>
            Password
          </Text>

          <View
            style={[
              styles.inputContainer,
              { backgroundColor: inputBackground, borderColor: colors.border },
            ]}
          >
            <LockKeyhole size={19} color={colors.textSecondary} />
            <TextInput
              style={[styles.input, { color: colors.text }]}
              placeholder="Enter your password"
              placeholderTextColor={colors.textMuted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete="current-password"
            />
            <Pressable onPress={() => setShowPassword(!showPassword)}>
              {showPassword ? (
                <EyeOff size={19} color={colors.textSecondary} />
              ) : (
                <Eye size={19} color={colors.textSecondary} />
              )}
            </Pressable>
          </View>

          <Pressable
            onPress={async () => {
              const cleanEmail = email.trim().toLowerCase();

              if (!cleanEmail) {
                Alert.alert(
                  "Email required",
                  "Enter your email address first.",
                );
                return;
              }

              const { error } =
                await supabase.auth.resetPasswordForEmail(cleanEmail);

              Alert.alert(
                error ? "Unable to send email" : "Check your email",
                error?.message ??
                  "If an account exists for this address, password reset instructions will be sent.",
              );
            }}
            style={styles.forgot}
          >
            <Text style={[styles.forgotText, { color: colors.primary }]}>
              Forgot password?
            </Text>
          </Pressable>

          <Pressable
            onPress={handleLogin}
            disabled={loading}
            style={[
              styles.button,
              { backgroundColor: colors.primary },
              loading && { opacity: 0.7 },
            ]}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>Sign In</Text>
            )}
          </Pressable>

          <View style={styles.registerRow}>
            <Text style={{ color: colors.textSecondary }}>New to YAAZA? </Text>
            <Link href="/register" asChild>
              <Pressable>
                <Text style={{ color: colors.primary, fontWeight: "800" }}>
                  Create account
                </Text>
              </Pressable>
            </Link>
          </View>
        </View>

        <Text style={[styles.footer, { color: colors.textMuted }]}>
          YAAZA · BUSINESS MANAGEMENT
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingTop: 75,
    paddingBottom: 30,
    justifyContent: "space-between",
  },
  top: { marginBottom: 45 },
  brand: {
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: 4,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
    marginTop: 8,
  },
  title: {
    fontSize: 36,
    fontWeight: "800",
    marginTop: 55,
    letterSpacing: -1,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 24,
    marginTop: 12,
  },
  form: { width: "100%" },
  label: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 10,
  },
  inputContainer: {
    height: 58,
    borderWidth: 1,
    borderRadius: 15,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    gap: 12,
  },
  input: { flex: 1, fontSize: 15, height: "100%" },
  forgot: { alignSelf: "flex-end", marginTop: 15, marginBottom: 25 },
  forgotText: { fontSize: 13, fontWeight: "700" },
  button: {
    height: 58,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  registerRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 30,
    alignItems: "center",
  },
  footer: {
    textAlign: "center",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
    marginTop: 55,
  },
});
