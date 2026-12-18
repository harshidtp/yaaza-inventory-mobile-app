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
import {
  Building2,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  UserRound,
} from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAppTheme } from "@/context/ThemeContext";

export default function RegisterScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();

  const [companyName, setCompanyName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const inputBackground = isDark ? "#151B2D" : "#FFFFFF";

  const handleRegister = async () => {
    const cleanEmail = email.trim().toLowerCase();

    if (
      !companyName.trim() ||
      !ownerName.trim() ||
      !cleanEmail ||
      !password ||
      !confirmPassword
    ) {
      Alert.alert("Missing details", "Please complete all fields.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      Alert.alert("Invalid email", "Please enter a valid email address.");
      return;
    }

    if (password.length < 8) {
      Alert.alert(
        "Password too short",
        "Your password must contain at least 8 characters.",
      );
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert("Passwords don't match", "Please check your passwords.");
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: ownerName.trim(),
            company_name: companyName.trim(),
            role: "owner",
          },
        },
      });

      if (error) throw error;

      if (data.session) {
        router.replace("/(tabs)");
      } else {
        Alert.alert(
          "Verify your email",
          "Your account has been created. Please check your email to confirm your address before signing in.",
          [
            {
              text: "Continue to Login",
              onPress: () => router.replace("/login"),
            },
          ],
        );
      }
    } catch (error) {
      Alert.alert(
        "Registration unsuccessful",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const renderInput = (
    label: string,
    value: string,
    onChangeText: (value: string) => void,
    placeholder: string,
    Icon: typeof Building2,
    options: {
      keyboardType?: "default" | "email-address";
      secureTextEntry?: boolean;
      autoCapitalize?: "none" | "words";
      autoComplete?: "name" | "email" | "new-password";
      togglePassword?: boolean;
    } = {},
  ) => (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <View
        style={[
          styles.inputContainer,
          { backgroundColor: inputBackground, borderColor: colors.border },
        ]}
      >
        <Icon size={19} color={colors.textSecondary} />
        <TextInput
          style={[styles.input, { color: colors.text }]}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          value={value}
          onChangeText={onChangeText}
          keyboardType={options.keyboardType ?? "default"}
          secureTextEntry={options.secureTextEntry && !showPassword}
          autoCapitalize={options.autoCapitalize ?? "none"}
          autoComplete={options.autoComplete}
          autoCorrect={false}
        />
        {options.togglePassword && (
          <Pressable onPress={() => setShowPassword(!showPassword)}>
            {showPassword ? (
              <EyeOff size={19} color={colors.textSecondary} />
            ) : (
              <Eye size={19} color={colors.textSecondary} />
            )}
          </Pressable>
        )}
      </View>
    </View>
  );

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
        <Text style={[styles.brand, { color: colors.primary }]}>YAAZA</Text>

        <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>
          START YOUR BUSINESS WORKSPACE
        </Text>

        <Text style={[styles.title, { color: colors.text }]}>
          Create your account.
        </Text>

        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Set up your company and become its first Owner.
        </Text>

        <View style={styles.form}>
          {renderInput(
            "Company name",
            companyName,
            setCompanyName,
            "Your company name",
            Building2,
            { autoCapitalize: "words" },
          )}

          {renderInput(
            "Owner full name",
            ownerName,
            setOwnerName,
            "Your full name",
            UserRound,
            { autoCapitalize: "words", autoComplete: "name" },
          )}

          {renderInput(
            "Email address",
            email,
            setEmail,
            "you@company.com",
            Mail,
            { keyboardType: "email-address", autoComplete: "email" },
          )}

          {renderInput(
            "Password",
            password,
            setPassword,
            "At least 8 characters",
            LockKeyhole,
            {
              secureTextEntry: true,
              autoComplete: "new-password",
              togglePassword: true,
            },
          )}

          {renderInput(
            "Confirm password",
            confirmPassword,
            setConfirmPassword,
            "Enter your password again",
            LockKeyhole,
            {
              secureTextEntry: true,
              autoComplete: "new-password",
              togglePassword: true,
            },
          )}

          <View
            style={[
              styles.ownerNotice,
              { backgroundColor: isDark ? "#1C2540" : "#EEEAFE" },
            ]}
          >
            <Text style={[styles.ownerNoticeTitle, { color: colors.primary }]}>
              Owner account
            </Text>
            <Text
              style={[styles.ownerNoticeText, { color: colors.textSecondary }]}
            >
              You will be the first Owner of this company. You can assign staff
              roles and permissions later.
            </Text>
          </View>

          <Pressable
            onPress={handleRegister}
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
              <Text style={styles.buttonText}>Create Account</Text>
            )}
          </Pressable>

          <View style={styles.loginRow}>
            <Text style={{ color: colors.textSecondary }}>
              Already have an account?{" "}
            </Text>
            <Link href="/login" asChild>
              <Pressable>
                <Text style={{ color: colors.primary, fontWeight: "800" }}>
                  Sign In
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
    paddingTop: 65,
    paddingBottom: 30,
  },
  brand: { fontSize: 30, fontWeight: "900", letterSpacing: 4 },
  eyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
    marginTop: 8,
  },
  title: {
    fontSize: 32,
    fontWeight: "800",
    marginTop: 35,
    letterSpacing: -1,
  },
  subtitle: { fontSize: 14, lineHeight: 22, marginTop: 10, marginBottom: 30 },
  form: { gap: 19 },
  field: { gap: 9 },
  label: { fontSize: 13, fontWeight: "700" },
  inputContainer: {
    height: 56,
    borderWidth: 1,
    borderRadius: 15,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
    gap: 12,
  },
  input: { flex: 1, height: "100%", fontSize: 14 },
  ownerNotice: { padding: 16, borderRadius: 14, gap: 6 },
  ownerNoticeTitle: { fontSize: 13, fontWeight: "800" },
  ownerNoticeText: { fontSize: 12, lineHeight: 19 },
  button: {
    height: 58,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 5,
  },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  loginRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
  },
  footer: {
    textAlign: "center",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
    marginTop: 45,
  },
});
