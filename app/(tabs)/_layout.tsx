import { Tabs } from "expo-router";
import {
  House,
  FolderKanban,
  Wallet,
  Receipt,
  UserRound,
} from "lucide-react-native";
import { useAppTheme } from "@/context/ThemeContext";

export default function TabLayout() {
  const { colors, mode } = useAppTheme();
  const isDark = mode === "dark";

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        freezeOnBlur: false,

        sceneStyle: {
          backgroundColor: colors.background,
        },

        tabBarStyle: {
          backgroundColor: isDark ? "#11152A" : "#FFFFFF",
          borderTopColor: isDark ? "#34305E" : "#E8E8F1",
          borderTopWidth: 1,
          height: 76,
          paddingTop: 9,
          paddingBottom: 12,
        },

        tabBarActiveTintColor: isDark ? "#B18CFF" : "#8065F5",
        tabBarInactiveTintColor: isDark ? "#747D96" : "#A4A1B4",

        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: "600",
          marginTop: 3,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => <House color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="projects"
        options={{
          title: "Projects",
          tabBarIcon: ({ color, size }) => (
            <FolderKanban color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="payments"
        options={{
          title: "Payments",
          tabBarIcon: ({ color, size }) => <Wallet color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="expenses"
        options={{
          title: "Expenses",
          tabBarIcon: ({ color, size }) => (
            <Receipt color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, size }) => (
            <UserRound color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen name="two" options={{ href: null }} />
    </Tabs>
  );
}
