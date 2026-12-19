"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, clearSession, getApiError, setTokens, getAccessToken } from "@/lib/api";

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

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  /**
   * Creates the account. No session is started — the user must verify the
   * email link and the WhatsApp code before signing in.
   */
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
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const PUBLIC_PATHS = ["/", "/login", "/register", "/forgot-password", "/reset-password", "/verify"];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  // Ask the API who is signed in. The session lives in httpOnly cookies, so
  // page scripts cannot read the tokens.
  useEffect(() => {
    let cancelled = false;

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
    // Read once on mount; later navigation keeps the current user state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The api interceptor clears the session when a refresh fails; react here by
  // resetting state and routing to login (soft navigation).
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
        // Clear any stale session data before logging in
        clearSession();
        const { data } = await api.post("/auth/login", { email, password });
        const { user: userData, tokens } = data.data as { user: User; tokens?: { accessToken: string; refreshToken: string } };
        if (tokens?.accessToken && tokens?.refreshToken) {
          setTokens(tokens.accessToken, tokens.refreshToken);
        }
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
        const { data } = await api.post("/auth/register", registerData);
        const tokens = data?.data?.tokens as { accessToken: string; refreshToken: string } | undefined;
        if (tokens?.accessToken && tokens?.refreshToken) {
          setTokens(tokens.accessToken, tokens.refreshToken);
        }
      } catch (error) {
        throw new Error(getApiError(error));
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout", {}, { headers: { Authorization: `Bearer ${getAccessToken()}` } });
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
