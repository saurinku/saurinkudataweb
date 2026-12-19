"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, clearSession, getApiError } from "@/lib/api";

interface User {
  id: string;
  firstName: string;
  lastName: string;
  username?: string | null;
  email: string;
  role: string;
  /** Every role the user holds; `role` is the strongest one. */
  roles?: string[];
  referralCode?: string;
}

const AuthContext = createContext<{
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: {
    firstName: string;
    lastName: string;
    username: string;
    email: string;
    phone: string;
    password: string;
    referralCode?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
} | undefined>(undefined);

const PUBLIC_PATHS = ["/", "/login", "/register", "/forgot-password", "/reset-password", "/verify"];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;
    clearSession();

    if (PUBLIC_PATHS.some((path) => pathname === path)) {
      setIsLoading(false);
      return;
    }

    (async () => {
      try {
        const { data } = await api.get("/users/me");
        if (!cancelled) setUser(data.data as User);
      } catch {
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onSessionExpired = () => {
      setUser(null);
      router.replace("/login");
    };
    window.addEventListener("auth:logout", onSessionExpired);
    return () => window.removeEventListener("auth:logout", onSessionExpired);
  }, [router]);

  const login = useCallback(
    async (email: string, password: string) => {
      try {
        clearSession();
        const { data } = await api.post("/auth/login", { email, password });
        const { user: userData } = data.data as { user: User };
        setUser(userData);
        router.replace("/dashboard");
      } catch (error) {
        throw new Error(getApiError(error));
      }
    },
    [router],
  );

  const register = useCallback(
    async (registerData: {
      firstName: string;
      lastName: string;
      username: string;
      email: string;
      phone: string;
      password: string;
      referralCode?: string;
    }) => {
      try {
        clearSession();
        await api.post("/auth/register", registerData);
      } catch (error) {
        throw new Error(getApiError(error));
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // Best-effort: revoke server-side session, but always log out locally
    } finally {
      clearSession();
      setUser(null);
      router.replace("/login");
    }
  }, [router]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}