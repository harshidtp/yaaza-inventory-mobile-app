import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import {
  BriefcaseBusiness,
  CalendarDays,
  Plus,
  Trash2,
  X,
  Check,
  Pencil,
  RefreshCw,
} from "lucide-react-native";

import { useAppTheme } from "@/context/ThemeContext";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

type Project = {
  id: string;
  dbId: string;
  name: string;
  customer: string;
  type: string;
  details: string;
  status: string;
  progress: number;
  due: string;
  color: string;
};

type ActiveProfile = {
  id: string;
  company_id: string;
  role: "owner" | "accountant" | "manager" | "worker";
  is_active: boolean;
};

const projectColors = ["#8B7CFF", "#5BA7FF", "#45D6A0", "#FFB86B", "#F06AD8"];

function formatDueDate(value: string | null): string {
  if (!value) return "Not set";

  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) return "Not set";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getProjectColor(index: number): string {
  return projectColors[index % projectColors.length];
}

function nextProjectCode(projects: Project[]): string {
  const highest = projects.reduce((max, project) => {
    const match = project.id.match(/YZ-(\d+)/);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);

  return `YZ-${String(highest + 1).padStart(3, "0")}`;
}

export default function ProjectsScreen() {
  const { colors: theme, isDark } = useAppTheme();
  const { profile, loading: authLoading } = useAuth();

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [activeProfile, setActiveProfile] = useState<ActiveProfile | null>(
    null,
  );
  const [loadError, setLoadError] = useState<string | null>(null);

  const [projectName, setProjectName] = useState("");
  const [projectType, setProjectType] = useState("");
  const [projectDetails, setProjectDetails] = useState("");

  const canManage =
    activeProfile?.role === "owner" || activeProfile?.role === "manager";

  const C = {
    bg: theme.background,
    card: theme.surface,
    border: theme.border,
    text: theme.text,
    muted: theme.textSecondary,
    purple: theme.primary,
    green: theme.green,
    orange: theme.orange,
    track: isDark ? "#273247" : "#E8EAF2",
    input: isDark ? "#191E32" : "#F7F7FB",
    danger: isDark ? "#FF7185" : "#D94D63",
  };

  const s = createStyles(C);

  // Always resolve the company from the currently authenticated user.
  const loadProjects = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        setActiveProfile(null);
        setProjects([]);
        setLoadError("Your session has expired. Please sign in again.");
        return;
      }

      console.log("[Projects] Authenticated user:", user.id, user.email);

      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id, company_id, role, is_active")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (!profileData || !profileData.is_active || !profileData.company_id) {
        setActiveProfile(null);
        setProjects([]);
        setLoadError(
          "Your active company profile could not be found. Please contact your administrator.",
        );
        return;
      }

      const verifiedProfile = profileData as ActiveProfile;
      setActiveProfile(verifiedProfile);

      console.log("[Projects] Company ID:", verifiedProfile.company_id);
      console.log("[Projects] Role:", verifiedProfile.role);

      const { data, error } = await supabase
        .from("projects")
        .select(
          "id, company_id, project_code, name, customer_name, project_type, details, status, progress, due_date, created_at",
        )
        .eq("company_id", verifiedProfile.company_id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const mapped: Project[] = (data ?? []).map((item, index) => ({
        id: item.project_code || `PROJECT-${index + 1}`,
        dbId: item.id,
        name: item.name,
        customer: item.customer_name || "Customer not assigned",
        type: item.project_type || "General",
        details: item.details || "No additional details added.",
        status: item.status || "Planning",
        progress: Number(item.progress ?? 0),
        due: formatDueDate(item.due_date),
        color: getProjectColor(index),
      }));

      console.log("[Projects] Records returned:", mapped.length);
      console.log("[Projects] Records:", mapped);

      setProjects(mapped);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Please try again.";

      console.error("[Projects] Loading error:", error);

      setLoadError(message);
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Reload whenever the Projects tab becomes active.
  useFocusEffect(
    useCallback(() => {
      if (!authLoading) {
        void loadProjects();
      }
    }, [authLoading, loadProjects, profile?.id]),
  );

  const resetForm = () => {
    setProjectName("");
    setProjectType("");
    setProjectDetails("");
    setEditingId(null);
    setShowForm(false);
  };

  const openAddForm = () => {
    setProjectName("");
    setProjectType("");
    setProjectDetails("");
    setEditingId(null);
    setShowForm(true);
  };

  const openEditForm = (project: Project) => {
    setProjectName(project.name);
    setProjectType(project.type);
    setProjectDetails(project.details);
    setEditingId(project.dbId);
    setShowForm(true);
  };

  const saveProject = async () => {
    const name = projectName.trim();
    const type = projectType.trim();
    const details = projectDetails.trim();

    if (!name || !type) {
      Alert.alert(
        "Missing information",
        "Please enter a project name and project type.",
      );
      return;
    }

    setSaving(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error("Please sign in again.");

      const { data: currentProfile, error: profileError } = await supabase
        .from("profiles")
        .select("id, company_id, role, is_active")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (
        !currentProfile ||
        !currentProfile.is_active ||
        !currentProfile.company_id
      ) {
        throw new Error("Your active company profile is unavailable.");
      }

      if (
        currentProfile.role !== "owner" &&
        currentProfile.role !== "manager"
      ) {
        throw new Error("You do not have permission to manage projects.");
      }

      if (editingId) {
        const { error } = await supabase
          .from("projects")
          .update({
            name,
            project_type: type,
            details: details || null,
          })
          .eq("id", editingId)
          .eq("company_id", currentProfile.company_id);

        if (error) throw error;

        Alert.alert("Project updated", "Your changes have been saved.");
      } else {
        // Fetch existing project codes to avoid reusing a code.
        const { data: existingProjects, error: existingError } = await supabase
          .from("projects")
          .select("project_code")
          .eq("company_id", currentProfile.company_id);

        if (existingError) throw existingError;

        const highest = (existingProjects ?? []).reduce((max, item) => {
          const match = (item.project_code || "").match(/YZ-(\d+)/);
          return match ? Math.max(max, Number(match[1])) : max;
        }, 0);

        const projectCode = `YZ-${String(highest + 1).padStart(3, "0")}`;

        const { error } = await supabase.from("projects").insert({
          company_id: currentProfile.company_id,
          project_code: projectCode,
          name,
          customer_name: "Customer not assigned",
          project_type: type,
          details: details || null,
          status: "Planning",
          progress: 0,
          due_date: null,
          created_by: user.id,
        });

        if (error) throw error;

        Alert.alert("Project created", `${projectCode} has been added.`);
      }

      resetForm();
      await loadProjects();
    } catch (error) {
      console.error("[Projects] Save error:", error);

      Alert.alert(
        editingId ? "Update unsuccessful" : "Could not create project",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const deleteProject = (project: Project) => {
    Alert.alert(
      "Delete project?",
      `Are you sure you want to permanently delete "${project.name}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const {
                data: { user },
                error: authError,
              } = await supabase.auth.getUser();

              if (authError) throw authError;
              if (!user) throw new Error("Please sign in again.");

              const { data: currentProfile, error: profileError } =
                await supabase
                  .from("profiles")
                  .select("id, company_id, role, is_active")
                  .eq("id", user.id)
                  .maybeSingle();

              if (profileError) throw profileError;

              if (
                !currentProfile ||
                !currentProfile.is_active ||
                !currentProfile.company_id
              ) {
                throw new Error("Your active company profile is unavailable.");
              }

              if (
                currentProfile.role !== "owner" &&
                currentProfile.role !== "manager"
              ) {
                throw new Error(
                  "You do not have permission to delete projects.",
                );
              }

              const { error } = await supabase
                .from("projects")
                .delete()
                .eq("id", project.dbId)
                .eq("company_id", currentProfile.company_id);

              if (error) throw error;

              setProjects((current) =>
                current.filter((item) => item.dbId !== project.dbId),
              );

              if (editingId === project.dbId) resetForm();

              Alert.alert("Project deleted", "The project has been removed.");
            } catch (error) {
              console.error("[Projects] Delete error:", error);

              Alert.alert(
                "Delete unsuccessful",
                error instanceof Error ? error.message : "Please try again.",
              );
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={s.eyebrow}>WORKSPACE</Text>
        <Text style={s.title}>Projects</Text>
        <Text style={s.subtitle}>
          Create projects and track their delivery progress.
        </Text>

        <View style={s.summary}>
          <View>
            <Text style={s.summaryNumber}>{projects.length}</Text>
            <Text style={s.muted}>Total projects</Text>
          </View>

          <View>
            <Text style={[s.summaryNumber, { color: C.green }]}>
              {
                projects.filter(
                  (p) =>
                    p.status === "In progress" || p.status === "Installation",
                ).length
              }
            </Text>
            <Text style={s.muted}>In progress</Text>
          </View>

          <View>
            <Text style={[s.summaryNumber, { color: C.orange }]}>
              {projects.filter((p) => p.status === "Planning").length}
            </Text>
            <Text style={s.muted}>Upcoming</Text>
          </View>
        </View>

        {canManage && (
          <Pressable
            style={s.addButton}
            onPress={() => {
              if (showForm) {
                resetForm();
              } else {
                openAddForm();
              }
            }}
          >
            {showForm ? (
              <X size={18} color="#FFFFFF" />
            ) : (
              <Plus size={18} color="#FFFFFF" />
            )}
            <Text style={s.addButtonText}>
              {showForm ? "Close form" : "Add new project"}
            </Text>
          </Pressable>
        )}

        {showForm && canManage && (
          <View style={s.formCard}>
            <Text style={s.formTitle}>
              {editingId ? "Edit project details" : "New project details"}
            </Text>

            <Text style={s.fieldLabel}>Project name *</Text>
            <TextInput
              value={projectName}
              onChangeText={setProjectName}
              placeholder="e.g. Premium kitchen installation"
              placeholderTextColor={C.muted}
              style={s.input}
              returnKeyType="next"
              editable={!saving}
            />

            <Text style={s.fieldLabel}>Type of project *</Text>
            <TextInput
              value={projectType}
              onChangeText={setProjectType}
              placeholder="e.g. Modular kitchen, wardrobe, aluminium"
              placeholderTextColor={C.muted}
              style={s.input}
              returnKeyType="next"
              editable={!saving}
            />

            <Text style={s.fieldLabel}>Project details</Text>
            <TextInput
              value={projectDetails}
              onChangeText={setProjectDetails}
              placeholder="Add measurements, materials, scope or other notes..."
              placeholderTextColor={C.muted}
              style={[s.input, s.multiline]}
              multiline
              textAlignVertical="top"
              editable={!saving}
            />

            <Pressable
              style={[s.saveButton, saving && { opacity: 0.6 }]}
              onPress={saveProject}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Check size={17} color="#FFFFFF" />
                  <Text style={s.saveButtonText}>
                    {editingId ? "Save changes" : "Add project"}
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        )}

        <View style={s.sectionHeader}>
          <Text style={s.section}>All projects</Text>
          <Pressable
            onPress={() => void loadProjects()}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Refresh projects"
          >
            <RefreshCw size={17} color={C.muted} />
          </Pressable>
        </View>

        {loading || authLoading ? (
          <View style={s.emptyState}>
            <ActivityIndicator color={C.purple} size="large" />
            <Text style={s.muted}>Loading your projects...</Text>
          </View>
        ) : loadError ? (
          <View style={s.emptyState}>
            <BriefcaseBusiness size={28} color={C.danger} />
            <Text style={s.emptyTitle}>Unable to load projects</Text>
            <Text style={s.errorText}>{loadError}</Text>
            <Pressable
              style={s.retryButton}
              onPress={() => void loadProjects()}
            >
              <RefreshCw size={15} color="#FFFFFF" />
              <Text style={s.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : !activeProfile ? (
          <View style={s.emptyState}>
            <BriefcaseBusiness size={28} color={C.muted} />
            <Text style={s.emptyTitle}>Account not available</Text>
            <Text style={s.muted}>
              Please sign in again to view your company projects.
            </Text>
          </View>
        ) : projects.length === 0 ? (
          <View style={s.emptyState}>
            <BriefcaseBusiness size={28} color={C.muted} />
            <Text style={s.emptyTitle}>No projects yet</Text>
            <Text style={s.muted}>
              {canManage
                ? "Tap Add new project to create your first one."
                : "Your company projects will appear here."}
            </Text>
          </View>
        ) : (
          projects.map((p) => (
            <View key={p.dbId} style={s.card}>
              <View style={s.row}>
                <View style={[s.icon, { backgroundColor: `${p.color}20` }]}>
                  <BriefcaseBusiness color={p.color} size={20} />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={s.name}>{p.name}</Text>
                  <Text style={s.muted}>
                    {p.customer} · {p.id}
                  </Text>
                </View>

                <Text style={[s.percent, { color: p.color }]}>
                  {p.progress}%
                </Text>

                {canManage && (
                  <>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${p.name}`}
                      hitSlop={8}
                      style={s.editButton}
                      onPress={() => openEditForm(p)}
                    >
                      <Pencil size={15} color={C.purple} />
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${p.name}`}
                      hitSlop={8}
                      style={s.deleteButton}
                      onPress={() => deleteProject(p)}
                    >
                      <Trash2 size={16} color={C.danger} />
                    </Pressable>
                  </>
                )}
              </View>

              <View style={s.projectMetaBlock}>
                <Text style={s.typeText}>{p.type}</Text>
                <Text style={s.detailsText}>{p.details}</Text>
              </View>

              <View style={s.track}>
                <View
                  style={[
                    s.fill,
                    {
                      width: `${Math.min(100, Math.max(0, p.progress))}%`,
                      backgroundColor: p.color,
                    },
                  ]}
                />
              </View>

              <View style={s.rowBottom}>
                <Text style={s.status}>{p.status}</Text>
                <View style={s.due}>
                  <CalendarDays size={12} color={C.muted} />
                  <Text style={s.muted}>{p.due}</Text>
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(C: {
  bg: string;
  card: string;
  border: string;
  text: string;
  muted: string;
  purple: string;
  green: string;
  orange: string;
  track: string;
  input: string;
  danger: string;
}) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: C.bg,
    },
    content: {
      padding: 20,
      paddingBottom: 35,
    },
    eyebrow: {
      color: C.purple,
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
    },
    subtitle: {
      color: C.muted,
      fontSize: 12,
      marginTop: 6,
      marginBottom: 22,
    },
    summary: {
      flexDirection: "row",
      justifyContent: "space-between",
      backgroundColor: C.card,
      borderRadius: 17,
      padding: 17,
      borderWidth: 1,
      borderColor: C.border,
    },
    summaryNumber: {
      color: C.text,
      fontSize: 23,
      fontWeight: "900",
      marginBottom: 5,
    },
    muted: {
      color: C.muted,
      fontSize: 10,
    },
    addButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: C.purple,
      borderRadius: 14,
      paddingVertical: 13,
      marginTop: 15,
    },
    addButtonText: {
      color: "#FFFFFF",
      fontSize: 12,
      fontWeight: "800",
    },
    formCard: {
      backgroundColor: C.card,
      borderRadius: 17,
      padding: 16,
      borderWidth: 1,
      borderColor: C.border,
      marginTop: 13,
    },
    formTitle: {
      color: C.text,
      fontSize: 15,
      fontWeight: "800",
      marginBottom: 15,
    },
    fieldLabel: {
      color: C.text,
      fontSize: 11,
      fontWeight: "700",
      marginBottom: 7,
      marginTop: 10,
    },
    input: {
      color: C.text,
      backgroundColor: C.input,
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: 11,
      paddingHorizontal: 12,
      paddingVertical: 11,
      fontSize: 12,
    },
    multiline: {
      minHeight: 88,
      paddingTop: 11,
    },
    saveButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: C.green,
      borderRadius: 12,
      paddingVertical: 12,
      marginTop: 16,
    },
    saveButtonText: {
      color: "#071A16",
      fontSize: 12,
      fontWeight: "900",
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 25,
      marginBottom: 13,
    },
    section: {
      color: C.text,
      fontSize: 16,
      fontWeight: "800",
    },
    card: {
      backgroundColor: C.card,
      borderRadius: 17,
      padding: 15,
      borderWidth: 1,
      borderColor: C.border,
      marginBottom: 12,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    icon: {
      width: 42,
      height: 42,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
    },
    name: {
      color: C.text,
      fontSize: 12,
      fontWeight: "800",
      marginBottom: 5,
    },
    percent: {
      fontSize: 14,
      fontWeight: "900",
    },
    editButton: {
      width: 30,
      height: 30,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: `${C.purple}18`,
    },
    deleteButton: {
      width: 30,
      height: 30,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: `${C.danger}15`,
    },
    projectMetaBlock: {
      marginTop: 12,
    },
    typeText: {
      color: C.purple,
      fontSize: 10,
      fontWeight: "800",
    },
    detailsText: {
      color: C.muted,
      fontSize: 10,
      marginTop: 4,
      lineHeight: 15,
    },
    track: {
      height: 6,
      borderRadius: 5,
      backgroundColor: C.track,
      marginTop: 14,
      overflow: "hidden",
    },
    fill: {
      height: "100%",
      borderRadius: 5,
    },
    rowBottom: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 12,
    },
    status: {
      color: C.text,
      fontSize: 10,
      fontWeight: "700",
    },
    due: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },
    emptyState: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: C.card,
      borderRadius: 17,
      borderWidth: 1,
      borderColor: C.border,
      padding: 28,
      gap: 9,
    },
    emptyTitle: {
      color: C.text,
      fontSize: 13,
      fontWeight: "800",
    },
    errorText: {
      color: C.danger,
      fontSize: 11,
      textAlign: "center",
      lineHeight: 17,
    },
    retryButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
      backgroundColor: C.purple,
      borderRadius: 10,
      paddingHorizontal: 15,
      paddingVertical: 10,
      marginTop: 5,
    },
    retryText: {
      color: "#FFFFFF",
      fontSize: 11,
      fontWeight: "800",
    },
  });
}
