import { useCallback, useMemo, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  Pressable,
  Image,
  type ImageSourcePropType,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { useAppTheme } from "@/context/ThemeContext";
import { useAuth } from "@/context/AuthContext";
import { getDashboardData, type DashboardData } from "@/lib/dashboard";
import {
  Bell,
  ArrowUpRight,
  ArrowDownLeft,
  Plus,
  ChevronRight,
  BriefcaseBusiness,
  Wallet,
  Receipt,
  TrendingUp,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// EDIT THESE VALUES to control the Total Business Collections card.
// Use 2–4 colours in BALANCE_GRADIENT for a softer or more colourful look.
const BALANCE_GRADIENT = ["#315B91", "#66518F", "#A65D83", "#C77A4A"] as const;
const BALANCE_BORDER = "#A98BCB";
const BALANCE_SHADOW = "#7653A6";
const BALANCE_SHADOW_OPACITY = 0.22; // 0 = no shadow, 1 = strongest
const BALANCE_WATERMARK_OPACITY = 0.1; // 0 = invisible, 1 = fully visible

type HomeStyles = ReturnType<typeof createStyles>;

function SectionTitle({
  title,
  action,
  styles,
  onActionPress,
}: {
  title: string;
  action?: string;
  styles: HomeStyles;
  onActionPress?: () => void;
}) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={styles.sectionHeading}>{title}</Text>
      {action ? (
        <Pressable onPress={onActionPress} hitSlop={8}>
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function MetricCard({
  label,
  value,
  change,
  color,
  image,
  styles,
  green,
  isDark,
  onPress,
}: {
  label: string;
  value: string;
  change: string;
  color: string;
  image: ImageSourcePropType;
  styles: HomeStyles;
  green: string;
  isDark: boolean;
  onPress: () => void;
}) {
  const cardPalette = isDark
    ? color === "#39E6A5"
      ? (["#123D39", "#102B32"] as const)
      : color === "#FFAB5E"
        ? (["#49301F", "#30202A"] as const)
        : color === "#4DA3FF"
          ? (["#17365B", "#192746"] as const)
          : color === "#F06AD8"
            ? (["#51234F", "#342044"] as const)
            : (["#43245F", "#29234F"] as const)
    : (["#FFFFFF", "#FFFFFF"] as const);

  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <LinearGradient
        colors={cardPalette}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.metricCard,
          {
            borderColor: isDark ? `${color}CC` : "#E8E8F1",
            shadowColor: color,
            shadowOpacity: isDark ? 0.42 : 0.1,
          },
        ]}
      >
        <Image source={image} style={styles.metricImage} resizeMode="contain" />

        <View style={styles.metricInfo}>
          <Text style={[styles.metricLabel, isDark && { color: "#D5D9EA" }]}>
            {label}
          </Text>
          <Text style={styles.metricValue}>{value}</Text>
          <Text style={[styles.metricChange, { color }]}>{change}</Text>
        </View>

        <View style={styles.metricTrend}>
          <TrendingUp size={17} color={green} />
        </View>
      </LinearGradient>
    </Pressable>
  );
}

function formatCurrency(value: number) {
  return `₹${Number(value ?? 0).toLocaleString("en-IN", {
    maximumFractionDigits: 0,
  })}`;
}

function formatActivityDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();

  if (isToday) {
    return `Today, ${date.toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
    })}`;
  }

  if (isYesterday) return "Yesterday";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

export default function HomeScreen() {
  const router = useRouter();
  const go = (path: string) => router.push(path as never);
  const { colors: theme, isDark } = useAppTheme();
  const { profile, loading: profileLoading } = useAuth();

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const companyId = profile?.company_id;

  useFocusEffect(
    useCallback(() => {
      if (!companyId) {
        setDashboard(null);
        setDashboardLoading(false);
        return;
      }

      let active = true;

      const loadDashboard = async () => {
        setDashboardLoading(true);
        setDashboardError(null);

        try {
          const data = await getDashboardData(companyId);

          if (active) {
            setDashboard(data);
          }
        } catch (error) {
          if (active) {
            setDashboardError(
              error instanceof Error
                ? error.message
                : "Could not load dashboard data.",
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
    }, [companyId]),
  );

  const C = {
    bg: isDark ? "#080817" : theme.background,
    card: isDark ? "#11152A" : theme.surface,
    card2: isDark ? "#191E3A" : theme.surfaceElevated,
    border: isDark ? "#34305E" : theme.border,
    white: theme.text,
    muted: theme.textSecondary,
    purple: isDark ? "#B18CFF" : theme.primary,
    pink: isDark ? "#F06AD8" : theme.pink,
    blue: isDark ? "#4DA3FF" : theme.blue,
    green: isDark ? "#39E6A5" : theme.green,
    orange: isDark ? "#FFAB5E" : theme.orange,
    red: isDark ? "#FF6B8A" : theme.red,
    incomeBackground: isDark ? "#123D39" : theme.incomeBackground,
    expenseBackground: isDark ? "#49301F" : theme.expenseBackground,
    projectBackground: isDark ? "#17365B" : theme.projectBackground,
  };

  const styles = createStyles(C);

  const activities = useMemo(() => {
    if (!dashboard) return [];

    const payments = dashboard.recentPayments.map((payment) => ({
      id: `payment-${payment.id}`,
      kind: "payment" as const,
      title: payment.customer_name || "Customer payment",
      meta: payment.project_label || "Payment received",
      amount: payment.received_amount,
      date: payment.transaction_date,
    }));

    const expenses = dashboard.recentExpenses.map((expense) => ({
      id: `expense-${expense.id}`,
      kind: "expense" as const,
      title: expense.title || "Expense",
      meta: expense.project_label || expense.status,
      amount: expense.amount,
      date: expense.expense_date,
    }));

    return [...payments, ...expenses]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5);
  }, [dashboard]);

  const currentMonthLabel = new Date()
    .toLocaleDateString("en-IN", {
      month: "short",
      year: "numeric",
    })
    .toUpperCase();

  const money = (value: number | undefined) =>
    dashboardLoading ? "Loading..." : formatCurrency(value ?? 0);

  const latestProject = dashboard?.latestProject;
  const projectProgress = Math.max(
    0,
    Math.min(100, Number(latestProject?.progress ?? 0)),
  );

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: C.bg }]}
      edges={["top"]}
    >
      <StatusBar style={isDark ? "light" : "dark"} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <View style={styles.brandRow}>
              <Image
                source={require("../../assets/images/yaaza-icon.png")}
                style={styles.brandLogo}
                resizeMode="contain"
              />
              <Text style={styles.brand}>YAAZA</Text>
            </View>
          </View>

          <Pressable
            style={styles.notification}
            onPress={() => go("/(tabs)/expenses")}
          >
            <Bell size={21} color={C.white} />
            <View style={styles.notificationDot} />
          </Pressable>
        </View>

        {/* Logged-in role */}
        <View style={styles.roleSwitch}>
          <Text style={styles.roleLabel}>ACCOUNT ROLE</Text>
          <View style={styles.roleOptions}>
            <View style={[styles.roleButton, styles.roleButtonActive]}>
              <Text
                style={[styles.roleButtonText, styles.roleButtonTextActive]}
              >
                {profileLoading
                  ? "Loading..."
                  : profile?.role
                    ? profile.role
                        .replace(/_/g, " ")
                        .replace(/\b\w/g, (letter) => letter.toUpperCase())
                    : "Account"}
              </Text>
            </View>
          </View>
        </View>

        {/* Business collections */}
        <Pressable
          onPress={() => go("/(tabs)/payments")}
          accessibilityRole="button"
        >
          <LinearGradient
            colors={[...BALANCE_GRADIENT]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.balanceCard}
          >
            <Image
              source={require("../../assets/images/yaaza-icon.png")}
              style={styles.balanceWatermark}
              resizeMode="contain"
            />

            <View style={styles.balanceHeader}>
              <Text style={styles.balanceLabel}>NET BUSINESS BALANCE</Text>
              <Wallet color="#C7C0FF" size={21} />
            </View>

            <Text style={styles.balanceValue}>
              {dashboardLoading
                ? "Loading..."
                : dashboardError
                  ? "Unavailable"
                  : formatCurrency(dashboard?.netBalance ?? 0)}
            </Text>

            <View style={styles.balanceFooter}>
              <View>
                <Text style={styles.balanceCaption}>
                  Income received minus approved expenses and worker payments
                </Text>
                <View style={styles.balanceGrowth}>
                  <TrendingUp size={14} color="#61E0B1" />
                  <Text style={styles.growthText}>
                    {dashboardError
                      ? "Unable to refresh data"
                      : "Live business data"}
                  </Text>
                </View>
              </View>

              <View style={styles.balanceBadge}>
                <Text style={styles.balanceBadgeText}>{currentMonthLabel}</Text>
              </View>
            </View>

            <View style={styles.decorCircle} />
          </LinearGradient>
        </Pressable>

        {dashboardError ? (
          <Text style={{ color: C.red, fontSize: 11, marginBottom: 14 }}>
            Dashboard error: {dashboardError}
          </Text>
        ) : null}

        {/* Business overview */}
        <SectionTitle
          title="Business overview"
          action="This month"
          styles={styles}
        />

        <View style={styles.metricsGrid}>
          <MetricCard
            label="Pending worker payments"
            value={money(dashboard?.pendingWorkerPayments)}
            change="Outstanding worker obligations"
            color={C.pink}
            image={require("../../assets/images/iconme.png")}
            styles={styles}
            green={C.green}
            isDark={isDark}
            onPress={() => go("/(tabs)/expenses")}
          />

          <MetricCard
            label="Expenses this month"
            value={money(dashboard?.monthlyExpenses)}
            change="Recorded expenses"
            color={C.orange}
            image={require("../../assets/images/expense.png")}
            styles={styles}
            green={C.green}
            isDark={isDark}
            onPress={() => go("/(tabs)/expenses")}
          />

          <MetricCard
            label="Active projects"
            value={
              dashboardLoading
                ? "Loading..."
                : String(dashboard?.activeProjects ?? 0)
            }
            change="Not completed or cancelled"
            color={C.blue}
            image={require("../../assets/images/active-projects.png")}
            styles={styles}
            green={C.green}
            isDark={isDark}
            onPress={() => go("/(tabs)/projects")}
          />

          <MetricCard
            label="Pending approvals"
            value={
              dashboardLoading
                ? "Loading..."
                : String(dashboard?.pendingApprovals ?? 0)
            }
            change="Expenses awaiting review"
            color={C.pink}
            image={require("../../assets/images/pending-approvals.png")}
            styles={styles}
            green={C.green}
            isDark={isDark}
            onPress={() => go("/(tabs)/expenses")}
          />

          <MetricCard
            label="Pending amount"
            value={money(dashboard?.pendingAmount)}
            change="Outstanding customer balances"
            color={C.blue}
            image={require("../../assets/images/expense.png")}
            styles={styles}
            green={C.green}
            isDark={isDark}
            onPress={() => go("/(tabs)/payments")}
          />

          <MetricCard
            label="Worker payroll"
            value="Not configured"
            change="Payroll module not yet available"
            color={C.pink}
            image={require("../../assets/images/iconme.png")}
            styles={styles}
            green={C.green}
            isDark={isDark}
            onPress={() => go("/(tabs)/payments")}
          />
        </View>

        {/* Quick actions */}
        <SectionTitle title="Quick actions" styles={styles} />

        <View style={styles.quickActions}>
          <Pressable
            onPress={() => go("/(tabs)/payments")}
            style={[
              styles.quickAction,
              isDark && { borderColor: `${C.green}99`, shadowColor: C.green },
            ]}
          >
            <View
              style={[
                styles.quickIcon,
                {
                  backgroundColor: C.incomeBackground,
                  borderWidth: 1,
                  borderColor: `${C.green}88`,
                },
              ]}
            >
              <Plus color={C.green} size={21} />
            </View>
            <Text style={styles.quickText}>Add payment</Text>
          </Pressable>

          <Pressable
            onPress={() => go("/(tabs)/expenses")}
            style={[
              styles.quickAction,
              isDark && { borderColor: `${C.orange}99`, shadowColor: C.orange },
            ]}
          >
            <View
              style={[
                styles.quickIcon,
                {
                  backgroundColor: C.expenseBackground,
                  borderWidth: 1,
                  borderColor: `${C.orange}88`,
                },
              ]}
            >
              <Receipt color={C.orange} size={21} />
            </View>
            <Text style={styles.quickText}>Add expense</Text>
          </Pressable>

          <Pressable
            onPress={() => go("/(tabs)/projects")}
            style={[
              styles.quickAction,
              isDark && { borderColor: `${C.blue}99`, shadowColor: C.blue },
            ]}
          >
            <View
              style={[
                styles.quickIcon,
                {
                  backgroundColor: C.projectBackground,
                  borderWidth: 1,
                  borderColor: `${C.blue}88`,
                },
              ]}
            >
              <BriefcaseBusiness color={C.blue} size={21} />
            </View>
            <Text style={styles.quickText}>New project</Text>
          </Pressable>
        </View>

        {/* Recent activity */}
        <SectionTitle
          title="Recent activity"
          action="View all"
          styles={styles}
          onActionPress={() => go("/(tabs)/payments")}
        />

        <View style={styles.activityCard}>
          {dashboardLoading ? (
            <View style={styles.activityRow}>
              <Text style={styles.activityName}>
                Loading recent activity...
              </Text>
            </View>
          ) : activities.length === 0 ? (
            <View style={styles.activityRow}>
              <View style={styles.activityInfo}>
                <Text style={styles.activityName}>No activity yet</Text>
                <Text style={styles.activityMeta}>
                  Payments and expenses will appear here.
                </Text>
              </View>
            </View>
          ) : (
            activities.map((activity, index) => {
              const isPayment = activity.kind === "payment";

              return (
                <View key={activity.id}>
                  {index > 0 ? <View style={styles.activityDivider} /> : null}
                  <Pressable
                    onPress={() =>
                      go(isPayment ? "/(tabs)/payments" : "/(tabs)/expenses")
                    }
                    style={styles.activityRow}
                  >
                    <View
                      style={[
                        styles.activityIcon,
                        {
                          backgroundColor: isPayment
                            ? C.incomeBackground
                            : C.expenseBackground,
                        },
                      ]}
                    >
                      {isPayment ? (
                        <ArrowDownLeft color={C.green} size={19} />
                      ) : (
                        <ArrowUpRight color={C.orange} size={19} />
                      )}
                    </View>

                    <View style={styles.activityInfo}>
                      <Text style={styles.activityName} numberOfLines={1}>
                        {activity.title}
                      </Text>
                      <Text style={styles.activityMeta} numberOfLines={1}>
                        {activity.meta}
                      </Text>
                    </View>

                    <View style={styles.activityAmount}>
                      <Text
                        style={
                          isPayment
                            ? styles.positiveAmount
                            : styles.negativeAmount
                        }
                      >
                        {isPayment ? "+" : "-"}
                        {formatCurrency(activity.amount)}
                      </Text>
                      <Text style={styles.activityTime}>
                        {formatActivityDate(activity.date)}
                      </Text>
                    </View>
                  </Pressable>
                </View>
              );
            })
          )}
        </View>

        {/* Project progress */}
        <SectionTitle
          title="Project progress"
          action="See projects"
          styles={styles}
          onActionPress={() => go("/(tabs)/projects")}
        />

        {latestProject ? (
          <Pressable
            onPress={() => go("/(tabs)/projects")}
            style={styles.projectCard}
          >
            <View style={styles.projectTop}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={styles.projectName}>{latestProject.name}</Text>
                <Text style={styles.projectMeta}>
                  {latestProject.customer_name || "Customer not specified"}
                  {latestProject.project_code
                    ? ` · ${latestProject.project_code}`
                    : ""}
                </Text>
              </View>

              <Text style={styles.projectPercent}>{projectProgress}%</Text>
            </View>

            <View style={styles.progressTrack}>
              <View
                style={[styles.progressFill, { width: `${projectProgress}%` }]}
              />
            </View>

            <View style={styles.projectBottom}>
              <Text style={styles.projectMeta}>Project progress</Text>
              <Text style={styles.projectDue}>
                {latestProject.due_date
                  ? `Due ${new Date(latestProject.due_date).toLocaleDateString(
                      "en-IN",
                      {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      },
                    )}`
                  : "No due date"}
              </Text>
            </View>

            <View style={styles.projectLink}>
              <Text style={styles.projectLinkText}>View project details</Text>
              <ChevronRight size={16} color={C.purple} />
            </View>
          </Pressable>
        ) : (
          <View style={styles.projectCard}>
            <Text style={styles.projectName}>
              {dashboardLoading ? "Loading projects..." : "No active projects"}
            </Text>
            <Text style={styles.projectMeta}>
              Create a project to see its progress here.
            </Text>
            <Pressable
              onPress={() => go("/(tabs)/projects")}
              style={styles.projectLink}
            >
              <Text style={styles.projectLinkText}>View projects</Text>
              <ChevronRight size={16} color={C.purple} />
            </Pressable>
          </View>
        )}

        <Text style={styles.footer}>YAAZA · Business management</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (C: {
  bg: string;
  card: string;
  card2: string;
  border: string;
  white: string;
  muted: string;
  purple: string;
  blue: string;
  green: string;
  orange: string;
  red: string;
  incomeBackground: string;
  expenseBackground: string;
  projectBackground: string;
}) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: C.bg,
    },
    content: {
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 35,
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 2,
      marginBottom: 14,
    },
    brandRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginBottom: 8,
      height: 42,
    },
    brandMark: {
      width: 32,
      height: 32,
      borderRadius: 11,
      backgroundColor: C.purple,
      alignItems: "center",
      justifyContent: "center",
    },
    brandMarkText: {
      color: "#FFFFFF",
      fontWeight: "900",
      fontSize: 19,
    },
    brand: {
      color: C.white,
      fontWeight: "900",
      letterSpacing: 3,
      fontSize: 20,
    },
    welcome: {
      color: C.white,
      fontSize: 23,
      fontWeight: "800",
    },
    brandLogo: {
      width: 74,
      height: 62,
      marginLeft: -20,
    },
    subWelcome: {
      color: C.muted,
      fontSize: 12,
      marginTop: 5,
    },
    notification: {
      width: 44,
      height: 44,
      borderRadius: 15,
      backgroundColor: C.card,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: C.border,
    },
    notificationDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: C.red,
      position: "absolute",
      right: 10,
      top: 9,
    },
    roleSwitch: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 18,
    },
    roleLabel: {
      color: C.muted,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.5,
    },
    roleOptions: {
      flexDirection: "row",
      backgroundColor: C.card,
      borderRadius: 12,
      padding: 4,
      borderWidth: 1,
      borderColor: C.border,
    },
    roleButton: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 9,
    },
    roleButtonActive: {
      backgroundColor: C.purple,
    },
    roleButtonText: {
      color: C.muted,
      fontSize: 11,
      fontWeight: "700",
    },
    roleButtonTextActive: {
      color: "#FFFFFF",
    },
    balanceCard: {
      backgroundColor: "#5135B8",
      padding: 21,
      borderRadius: 24,
      overflow: "hidden",
      marginBottom: 27,
      borderWidth: 1,
      borderColor: BALANCE_BORDER,
      shadowColor: BALANCE_SHADOW,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: BALANCE_SHADOW_OPACITY,
      shadowRadius: 14,
      elevation: 5,
    },
    balanceWatermark: {
      position: "absolute",
      width: 170,
      height: 170,
      right: -24,
      top: 10,
      opacity: BALANCE_WATERMARK_OPACITY,
    },
    balanceHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    balanceLabel: {
      color: "#DED7FF",
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1,
    },
    balanceValue: {
      color: "#FFFFFF",
      fontSize: 34,
      fontWeight: "900",
      marginTop: 15,
    },
    balanceFooter: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-end",
      marginTop: 20,
    },
    balanceCaption: {
      color: "#D0C9F1",
      fontSize: 11,
    },
    balanceGrowth: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 7,
    },
    growthText: {
      color: "#8DE4C5",
      fontSize: 11,
      fontWeight: "700",
    },
    balanceBadge: {
      backgroundColor: "#FFFFFF22",
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: 9,
    },
    balanceBadgeText: {
      color: "#FFFFFF",
      fontSize: 9,
      fontWeight: "800",
    },
    decorCircle: {
      position: "absolute",
      width: 180,
      height: 180,
      borderRadius: 90,
      backgroundColor: "#FFFFFF10",
      right: -75,
      top: 65,
    },
    sectionTitle: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 14,
      marginTop: 4,
    },
    sectionHeading: {
      color: C.white,
      fontSize: 16,
      fontWeight: "800",
    },
    sectionAction: {
      color: C.purple,
      fontSize: 11,
      fontWeight: "700",
    },
    metricsGrid: {
      flexDirection: "column",
      gap: 7,
      marginBottom: 20,
    },
    metricCard: {
      width: "100%",
      minHeight: 50,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: C.card,
      borderRadius: 15,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderWidth: 1,
      borderColor: C.border,
      shadowColor: C.purple,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 10,
      elevation: 3,
    },
    metricImage: {
      width: 48,
      height: 48,
      marginRight: 11,
    },
    metricInfo: {
      flex: 1,
      justifyContent: "center",
    },
    metricLabel: {
      color: C.muted,
      fontSize: 11,
      fontWeight: "600",
    },
    metricValue: {
      color: C.white,
      fontSize: 18,
      fontWeight: "800",
      marginTop: 2,
    },
    metricChange: {
      fontSize: 9,
      fontWeight: "700",
      marginTop: 2,
    },
    metricTrend: {
      width: 28,
      height: 28,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: C.card2,
      marginLeft: 8,
    },
    quickActions: {
      flexDirection: "row",
      gap: 10,
      marginBottom: 26,
    },
    quickAction: {
      flex: 1,
      backgroundColor: C.card,
      borderRadius: 17,
      paddingVertical: 15,
      alignItems: "center",
      borderWidth: 1,
      borderColor: C.purple,
      shadowColor: C.purple,
      shadowOpacity: 0.18,
      shadowRadius: 10,
      elevation: 3,
    },
    quickIcon: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    quickText: {
      color: C.white,
      fontSize: 10,
      fontWeight: "700",
      marginTop: 9,
    },
    activityCard: {
      backgroundColor: C.card,
      borderRadius: 20,
      paddingHorizontal: 14,
      borderWidth: 1,
      borderColor: C.border,
      marginBottom: 26,
      shadowColor: C.purple,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.14,
      shadowRadius: 10,
      elevation: 3,
    },
    activityRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 15,
      gap: 11,
    },
    activityIcon: {
      width: 39,
      height: 39,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
    },
    activityInfo: {
      flex: 1,
    },
    activityName: {
      color: C.white,
      fontSize: 12,
      fontWeight: "700",
    },
    activityMeta: {
      color: C.muted,
      fontSize: 10,
      marginTop: 5,
    },
    activityAmount: {
      alignItems: "flex-end",
    },
    positiveAmount: {
      color: C.green,
      fontSize: 12,
      fontWeight: "800",
    },
    negativeAmount: {
      color: C.orange,
      fontSize: 12,
      fontWeight: "800",
    },
    pendingAmount: {
      color: C.blue,
      fontSize: 12,
      fontWeight: "800",
    },
    activityTime: {
      color: C.muted,
      fontSize: 9,
      marginTop: 5,
    },
    activityDivider: {
      height: 1,
      backgroundColor: C.border,
    },
    projectCard: {
      backgroundColor: C.card,
      borderRadius: 20,
      padding: 17,
      borderWidth: 1,
      borderColor: C.border,
      shadowColor: C.white,
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.045,
      shadowRadius: 8,
      elevation: 2,
    },
    projectTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    projectName: {
      color: C.white,
      fontSize: 12,
      fontWeight: "800",
    },
    projectMeta: {
      color: C.muted,
      fontSize: 10,
      marginTop: 5,
    },
    projectPercent: {
      color: C.green,
      fontSize: 15,
      fontWeight: "900",
    },
    progressTrack: {
      height: 7,
      backgroundColor: C.border,
      borderRadius: 5,
      marginTop: 17,
      overflow: "hidden",
    },
    progressFill: {
      width: "75%",
      height: "100%",
      backgroundColor: C.purple,
      borderRadius: 5,
    },
    projectBottom: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: 10,
    },
    projectDue: {
      color: C.orange,
      fontSize: 10,
      fontWeight: "700",
    },
    projectLink: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      marginTop: 16,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: C.border,
    },
    projectLinkText: {
      color: C.purple,
      fontSize: 10,
      fontWeight: "700",
    },
    footer: {
      color: C.muted,
      fontSize: 10,
      textAlign: "center",
      marginTop: 25,
    },
  });
