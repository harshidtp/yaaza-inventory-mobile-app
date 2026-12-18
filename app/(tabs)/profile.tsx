import { useEffect, useState } from "react";
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  Pressable,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  UserRound,
  BriefcaseBusiness,
  Wallet,
  ShieldCheck,
  Bell,
  Settings,
  HelpCircle,
  ChevronRight,
  LogOut,
  Sun,
  Moon,
  Check,
} from "lucide-react-native";

import { useAppTheme } from "@/context/ThemeContext";
import { useAuth } from "@/context/AuthContext";
import { getDashboardData } from "@/lib/dashboard";

const options = [
  {
    title: "Personal information",
    subtitle: "Your name and contact details",
    icon: UserRound,
  },
  {
    title: "My projects",
    subtitle: "Projects assigned to you",
    icon: BriefcaseBusiness,
  },
  {
    title: "My earnings",
    subtitle: "Earnings and payment history",
    icon: Wallet,
  },
  {
    title: "Security and access",
    subtitle: "Password and account security",
    icon: ShieldCheck,
  },
  {
    title: "Notifications",
    subtitle: "Manage your alerts",
    icon: Bell,
  },
  {
    title: "App settings",
    subtitle: "Preferences and appearance",
    icon: Settings,
  },
  {
    title: "Help and support",
    subtitle: "Get assistance",
    icon: HelpCircle,
  },
];

export default function ProfileScreen() {
  const { colors: C, mode, setTheme, isDark } = useAppTheme();

  const { session, profile, companyName, loading, profileError, signOut } =
    useAuth();

  const router = useRouter();

  const [signingOut, setSigningOut] = useState(false);
  const [monthlyIncome, setMonthlyIncome] = useState(0);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  // Load actual monthly business income for the company owner.
  useEffect(() => {
    const companyId = profile?.company_id;

    if (!companyId || profile?.role !== "owner") {
      setMonthlyIncome(0);
      setDashboardLoading(false);
      setDashboardError(null);
      return;
    }

    let active = true;

    const loadDashboard = async () => {
      setDashboardLoading(true);
      setDashboardError(null);

      try {
        const data = await getDashboardData(companyId);

        if (active) {
          setMonthlyIncome(data.monthlyIncome);
        }
      } catch (error) {
        if (active) {
          setDashboardError(
            error instanceof Error
              ? error.message
              : "Could not load business income.",
          );
        }
      } finally {
        if (active) {
          setDashboardLoading(false);
        }
      }
    };

    void loadDashboard();

    return () => {
      active = false;
    };
  }, [profile?.company_id, profile?.role]);

  const displayName =
    profile?.full_name?.trim() ||
    session?.user?.email?.split("@")[0] ||
    "YAAZA User";

  const initials = displayName
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const roleLabel = profile?.role
    ? profile.role
        .replace(/_/g, " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase())
    : "Not available";

  const formattedIncome = `₹${monthlyIncome.toLocaleString("en-IN", {
    maximumFractionDigits: 0,
  })}`;

  const handleSignOut = () => {
    Alert.alert("Sign out", "Are you sure you want to sign out of YAAZA?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          if (signingOut) return;

          setSigningOut(true);

          try {
            await signOut();
            router.replace("/login");
          } catch (error) {
            Alert.alert(
              "Sign out failed",
              error instanceof Error ? error.message : "Please try again.",
            );
          } finally {
            setSigningOut(false);
          }
        },
      },
    ]);
  };

  const s = StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: C.background,
    },
    content: {
      padding: 20,
      paddingBottom: 40,
    },
    eyebrow: {
      color: C.primary,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 2,
      marginTop: 12,
    },
    title: {
      color: C.text,
      fontSize: 28,
      fontWeight: "900",
      marginTop: 8,
      marginBottom: 20,
    },
    profileCard: {
      alignItems: "center",
      backgroundColor: C.surface,
      borderRadius: 19,
      padding: 22,
      borderWidth: 1,
      borderColor: C.border,
    },
    avatar: {
      width: 72,
      height: 72,
      borderRadius: 24,
      backgroundColor: isDark ? "#34305B" : "#EAE5FF",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },
    avatarText: {
      color: C.primary,
      fontSize: 30,
      fontWeight: "900",
    },
    name: {
      color: C.text,
      fontSize: 18,
      fontWeight: "900",
    },
    email: {
      color: C.textSecondary,
      fontSize: 11,
      marginTop: 5,
    },
    roleBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: C.incomeBackground,
      borderRadius: 20,
      paddingHorizontal: 11,
      paddingVertical: 7,
      marginTop: 12,
    },
    roleText: {
      color: C.green,
      fontSize: 10,
      fontWeight: "700",
    },
    earnings: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: C.surface,
      borderRadius: 17,
      padding: 18,
      marginTop: 13,
      borderWidth: 1,
      borderColor: C.border,
    },
    muted: {
      color: C.textSecondary,
      fontSize: 10,
    },
    earningsAmount: {
      color: C.text,
      fontSize: 24,
      fontWeight: "900",
      marginTop: 7,
    },
    earningsIcon: {
      width: 43,
      height: 43,
      borderRadius: 14,
      backgroundColor: C.incomeBackground,
      alignItems: "center",
      justifyContent: "center",
    },
    section: {
      color: C.text,
      fontSize: 16,
      fontWeight: "800",
      marginTop: 27,
      marginBottom: 13,
    },
    appearanceCard: {
      backgroundColor: C.surface,
      borderRadius: 17,
      padding: 16,
      borderWidth: 1,
      borderColor: C.border,
    },
    appearanceDescription: {
      color: C.textSecondary,
      fontSize: 11,
      marginTop: 5,
      marginBottom: 16,
    },
    themeOptions: {
      flexDirection: "row",
      gap: 10,
    },
    themeButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 13,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: C.border,
      backgroundColor: C.background,
    },
    themeButtonActive: {
      backgroundColor: C.primary,
      borderColor: C.primary,
    },
    themeButtonText: {
      color: C.textSecondary,
      fontSize: 12,
      fontWeight: "700",
    },
    themeButtonTextActive: {
      color: "#FFFFFF",
    },
    options: {
      backgroundColor: C.surface,
      borderRadius: 17,
      paddingHorizontal: 14,
      borderWidth: 1,
      borderColor: C.border,
    },
    option: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 15,
      borderBottomWidth: 1,
      borderBottomColor: C.border,
    },
    lastOption: {
      borderBottomWidth: 0,
    },
    optionIcon: {
      width: 36,
      height: 36,
      borderRadius: 11,
      backgroundColor: isDark ? "#34305B" : "#F0EDFF",
      alignItems: "center",
      justifyContent: "center",
    },
    optionTitle: {
      color: C.text,
      fontSize: 12,
      fontWeight: "700",
    },
    optionSubtitle: {
      color: C.textSecondary,
      fontSize: 10,
      marginTop: 4,
    },
    logout: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 9,
      padding: 17,
      marginTop: 17,
      backgroundColor: isDark ? "#351D2A" : "#FFF0F2",
      borderRadius: 14,
      opacity: signingOut ? 0.6 : 1,
    },
    logoutText: {
      color: C.red,
      fontSize: 12,
      fontWeight: "800",
    },
    errorText: {
      color: C.red,
      fontSize: 11,
      marginTop: 12,
      textAlign: "center",
    },
    version: {
      color: C.textMuted,
      textAlign: "center",
      fontSize: 10,
      marginTop: 20,
    },
  });

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={s.eyebrow}>ACCOUNT</Text>
        <Text style={s.title}>My profile</Text>

        <View style={s.profileCard}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{initials}</Text>
          </View>

          <Text style={s.name}>
            {loading ? "Loading profile..." : displayName}
          </Text>

          <Text style={s.email}>{session?.user?.email ?? ""}</Text>

          {companyName ? <Text style={s.email}>{companyName}</Text> : null}

          <View style={s.roleBadge}>
            <ShieldCheck size={13} color={C.green} />
            <Text style={s.roleText}>{roleLabel}</Text>
          </View>

          {profileError ? (
            <Text style={s.errorText}>{profileError}</Text>
          ) : null}
        </View>

        {/* Business income / payroll card */}
        <View style={s.earnings}>
          <View style={{ flex: 1 }}>
            <Text style={s.muted}>
              {profile?.role === "owner"
                ? "BUSINESS INCOME THIS MONTH"
                : "PERSONAL EARNINGS"}
            </Text>

            <Text style={s.earningsAmount}>
              {profile?.role !== "owner"
                ? "Payroll not configured"
                : dashboardLoading
                  ? "Loading..."
                  : dashboardError
                    ? "Unavailable"
                    : formattedIncome}
            </Text>

            {dashboardError ? (
              <Text style={s.errorText}>{dashboardError}</Text>
            ) : null}
          </View>

          <View style={s.earningsIcon}>
            <Wallet size={22} color={C.green} />
          </View>
        </View>

        <Text style={s.section}>Appearance</Text>

        <View style={s.appearanceCard}>
          <Text style={s.name}>Choose your theme</Text>
          <Text style={s.appearanceDescription}>
            Personalise how YAAZA looks on your device.
          </Text>

          <View style={s.themeOptions}>
            <Pressable
              onPress={() => setTheme("light")}
              style={[s.themeButton, mode === "light" && s.themeButtonActive]}
            >
              <Sun
                size={17}
                color={mode === "light" ? "#FFFFFF" : C.textSecondary}
              />
              <Text
                style={[
                  s.themeButtonText,
                  mode === "light" && s.themeButtonTextActive,
                ]}
              >
                Light
              </Text>
              {mode === "light" && <Check size={15} color="#FFFFFF" />}
            </Pressable>

            <Pressable
              onPress={() => setTheme("dark")}
              style={[s.themeButton, mode === "dark" && s.themeButtonActive]}
            >
              <Moon
                size={17}
                color={mode === "dark" ? "#FFFFFF" : C.textSecondary}
              />
              <Text
                style={[
                  s.themeButtonText,
                  mode === "dark" && s.themeButtonTextActive,
                ]}
              >
                Dark
              </Text>
              {mode === "dark" && <Check size={15} color="#FFFFFF" />}
            </Pressable>
          </View>
        </View>

        <Text style={s.section}>Account settings</Text>

        <View style={s.options}>
          {options.map((item, i) => {
            const Icon = item.icon;

            return (
              <Pressable
                key={item.title}
                style={[s.option, i === options.length - 1 && s.lastOption]}
              >
                <View style={s.optionIcon}>
                  <Icon size={19} color={C.primary} />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={s.optionTitle}>{item.title}</Text>
                  <Text style={s.optionSubtitle}>{item.subtitle}</Text>
                </View>

                <ChevronRight size={17} color={C.textMuted} />
              </Pressable>
            );
          })}
        </View>

        <Pressable
          style={s.logout}
          onPress={handleSignOut}
          disabled={signingOut}
        >
          <LogOut size={18} color={C.red} />
          <Text style={s.logoutText}>
            {signingOut ? "Signing out..." : "Sign out"}
          </Text>
        </Pressable>

        <Text style={s.version}>YAAZA Mobile · Version 1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
