import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";

import { supabase } from "@/lib/supabase";

type UserProfile = {
  id: string;
  company_id: string;
  full_name: string | null;
  role: "owner" | "accountant" | "manager" | "worker";
  is_active: boolean;
};

type AuthContextType = {
  session: Session | null;
  profile: UserProfile | null;
  companyName: string | null;
  loading: boolean;
  profileError: string | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [companyName, setCompanyName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);

  const loadProfile = useCallback(async (currentSession: Session | null) => {
    if (!currentSession) {
      setProfile(null);
      setCompanyName(null);
      setProfileError(null);
      return;
    }

    const { data: profileData, error: profileQueryError } = await supabase
      .from("profiles")
      .select("id, company_id, full_name, role, is_active")
      .eq("id", currentSession.user.id)
      .maybeSingle();

    if (profileQueryError) {
      setProfile(null);
      setCompanyName(null);
      setProfileError(profileQueryError.message);
      return;
    }

    if (!profileData) {
      setProfile(null);
      setCompanyName(null);
      setProfileError(
        "Your account profile was not found. Please contact your company administrator.",
      );
      return;
    }

    if (!profileData.is_active) {
      setProfile(null);
      setCompanyName(null);
      setProfileError("Your account is currently inactive.");
      return;
    }

    const { data: companyData, error: companyQueryError } = await supabase
      .from("companies")
      .select("name")
      .eq("id", profileData.company_id)
      .maybeSingle();

    if (companyQueryError) {
      setProfile(profileData as UserProfile);
      setCompanyName(null);
      setProfileError(companyQueryError.message);
      return;
    }

    setProfile(profileData as UserProfile);
    setCompanyName(companyData?.name ?? null);
    setProfileError(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    await loadProfile(session);
  }, [loadProfile, session]);

  useEffect(() => {
    let mounted = true;

    const loadInitialSession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();

        if (error) throw error;
        if (!mounted) return;

        setSession(data.session);
        await loadProfile(data.session);
      } catch (error) {
        if (mounted) {
          setProfileError(
            error instanceof Error
              ? error.message
              : "Could not load your account.",
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void loadInitialSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (!mounted) return;

      setSession(newSession);

      void loadProfile(newSession).finally(() => {
        if (mounted) setLoading(false);
      });
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();

    if (error) throw error;

    setSession(null);
    setProfile(null);
    setCompanyName(null);
    setProfileError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        companyName,
        loading,
        profileError,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
