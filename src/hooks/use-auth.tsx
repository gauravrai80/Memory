import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { supabase } from "@/integrations/supabase/client";
import { fetchProfile, type PersonProfile } from "@/lib/archive-data";

interface AuthState {
  /** False until the browser has checked for an existing session. */
  ready: boolean;
  user: User | null;
  profile: PersonProfile | null;
  /** True once the person has joined with the invitation code. */
  isMember: boolean;
  /** True while the profile and membership of a signed-in person are still loading. */
  loadingMembership: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setReady(true);
    });
    void supabase.auth.getSession().then(({ data: current }) => {
      setUser(current.session?.user ?? null);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = user?.id ?? null;

  // What a person may see depends on who they are: private memories appear on sign-in and
  // must vanish on sign-out, so every list is fetched again when the signed-in person changes.
  const lastUserId = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!ready) return;
    const previous = lastUserId.current;
    lastUserId.current = userId;
    if (previous === userId || (previous === undefined && userId === null)) return;
    if (userId === null) void queryClient.resetQueries();
    else void queryClient.invalidateQueries();
  }, [ready, userId, queryClient]);

  const me = useQuery({
    queryKey: ["me", userId],
    enabled: userId !== null,
    queryFn: async () => {
      if (!userId) return { profile: null, isMember: false };
      const [profile, roles] = await Promise.all([
        fetchProfile(userId),
        supabase.from("user_roles").select("role").eq("user_id", userId),
      ]);
      return { profile, isMember: (roles.data ?? []).some((r) => r.role === "member") };
    },
    staleTime: 60_000,
  });

  const refresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["me"] });
  }, [queryClient]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    queryClient.removeQueries({ queryKey: ["me"] });
  }, [queryClient]);

  const value = useMemo<AuthState>(
    () => ({
      ready,
      user,
      profile: user ? (me.data?.profile ?? null) : null,
      isMember: user ? (me.data?.isMember ?? false) : false,
      loadingMembership: user !== null && me.isPending,
      refresh,
      signOut,
    }),
    [ready, user, me.data, me.isPending, refresh, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
