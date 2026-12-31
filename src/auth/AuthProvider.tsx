import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import {
  ApiError,
  clearAccessToken,
  setAccessToken,
  setSessionRefresher,
} from "@/api/client";
import {
  deleteStorageItem,
  getStorageItem,
  setStorageItem,
} from "./secure-storage";
import { authApi, Customer, MobileSession } from "./api";
import { clearPrivateQueryCache } from "./query-privacy";
import { claimDeviceState, wipeLocalSession } from "./local-session";
import { restoreCanWait } from "./restore-policy";
import {
  connectivityState,
  subscribeToConnectivity,
} from "@/platform/connectivity";
import { env } from "@/config/env";

// Switching Expo Go projects must never send a live token to the test server.
const REFRESH_KEY = env.reviewCheckout
  ? "cakecity.review.refresh-token"
  : "cakecity.refresh-token";
type AuthContextValue = {
  customer: Customer | null;
  isGuest: boolean;
  restoring: boolean;
  restoreWaiting: boolean;
  restorePaused: boolean;
  retryRestore(): void;
  login(email: string, password: string): Promise<void>;
  loginWithCode(email: string, code: string): Promise<void>;
  register(input: Parameters<typeof authApi.register>[0]): Promise<void>;
  completeGoogle(idToken: string): Promise<void>;
  updateProfile(
    input: Parameters<typeof authApi.updateProfile>[0],
  ): Promise<void>;
  continueAsGuest(): void;
  logout(): Promise<void>;
};
const AuthContext = createContext<AuthContextValue | null>(null);
export function AuthProvider({ children }: PropsWithChildren) {
  const cache = useQueryClient();
  const [session, setSession] = useState<MobileSession | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [restoreWaiting, setRestoreWaiting] = useState(false);
  const [restorePaused, setRestorePaused] = useState(false);
  const retryRestore = useRef<(() => void) | null>(null);
  const generation = useRef(0);
  const signInAttempt = useRef(0);
  const expiry = useRef(0);
  const flight = useRef<Promise<void> | null>(null);
  // The server rotates a refresh token exactly once. If Keychain is locked
  // after the response, retry saving that response, never replay the old token.
  const pendingRotation = useRef<MobileSession | null>(null);
  const storageFlight = useRef<Promise<unknown>>(Promise.resolve());
  const sessionOwner = useRef<string | null>(null);
  const withStorage = useCallback(<T,>(operation: () => Promise<T>) => {
    const next = storageFlight.current.catch(() => undefined).then(operation);
    storageFlight.current = next;
    return next;
  }, []);
  const revoke = useCallback((token: string) => {
    void authApi.logout(token).catch(() => undefined);
  }, []);
  const accept = useCallback(
    async (next: MobileSession, expected = generation.current) => {
      await withStorage(async () => {
        // A session superseded by sign-out or an account switch is revoked so
        // its server session and push binding do not outlive the device copy.
        if (expected !== generation.current) return revoke(next.refresh_token);
        await setStorageItem(REFRESH_KEY, next.refresh_token);
        if (expected !== generation.current) {
          await deleteStorageItem(REFRESH_KEY);
          return revoke(next.refresh_token);
        }
        if (sessionOwner.current !== next.customer.id) clearAccessToken();
        claimDeviceState(next.customer.id);
        sessionOwner.current = next.customer.id;
        setAccessToken(next.access_token);
        expiry.current = Date.now() + next.expires_in * 1000;
        setSession(next);
      });
    },
    [revoke, withStorage],
  );
  /** Hides every private trace of the current session, memory first. */
  const dropLocalSession = useCallback(() => {
    const owner = sessionOwner.current;
    clearAccessToken();
    sessionOwner.current = null;
    pendingRotation.current = null;
    expiry.current = 0;
    setSession(null);
    void import("@/native/rider-background")
      .then((m) => m.stopBackgroundSharing())
      .catch(() => undefined);
    return wipeLocalSession(cache, owner);
  }, [cache]);
  const refresh = useCallback(() => {
    if (flight.current) return flight.current;
    const expected = generation.current;
    flight.current = (async () => {
      try {
        let next = pendingRotation.current;
        if (!next) {
          const token = await getStorageItem(REFRESH_KEY).catch(() => {
            throw new ApiError("Waiting for secure storage.", {
              code: "DEVICE_LOCKED",
            });
          });
          if (expected !== generation.current) return;
          if (!token)
            throw new ApiError("Please sign in to continue.", {
              code: "AUTH_REQUIRED",
              status: 401,
            });
          next = await authApi.refresh(token);
          if (expected !== generation.current)
            return revoke(next.refresh_token);
          pendingRotation.current = next;
        }
        try {
          await accept(next, expected);
          if (pendingRotation.current === next) pendingRotation.current = null;
        } catch {
          throw new ApiError("Waiting for secure storage.", {
            code: "DEVICE_LOCKED",
          });
        }
      } catch (error) {
        // Network failure must not destroy a valid refresh session.
        if (
          error instanceof ApiError &&
          [401, 403].includes(error.status ?? 0) &&
          !restoreCanWait(error) &&
          expected === generation.current
        ) {
          const cleanup = dropLocalSession();
          await withStorage(async () => {
            if (expected === generation.current)
              await deleteStorageItem(REFRESH_KEY);
            await cleanup;
          });
        }
        throw error;
      }
    })().finally(() => {
      flight.current = null;
    });
    return flight.current;
  }, [accept, dropLocalSession, withStorage]);
  useEffect(() => {
    setSessionRefresher(refresh);
    let mounted = true;
    // While a saved token cannot be checked (offline/service outage) the app
    // stays in its restoring state instead of bouncing to sign-in, and retries
    // on reconnect, on foreground and with a capped backoff.
    let waiting = false;
    const initialDelay = 1_500;
    let delay = initialDelay;
    let throttled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const restore = () => {
      if (throttled || !mounted) return;
      waiting = false;
      setRestoreWaiting(false);
      setRestorePaused(false);
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      const started = generation.current;
      void refresh().then(
        () => {
          waiting = false;
          if (mounted) setRestoring(false);
        },
        (error) => {
          waiting =
            mounted && started === generation.current && restoreCanWait(error);
          if (!waiting) {
            if (mounted) setRestoring(false);
            return;
          }
          setRestoreWaiting(true);
          const retryAfter =
            error instanceof ApiError ? error.retryAfterSeconds : null;
          throttled = Boolean(retryAfter);
          setRestorePaused(throttled);
          timer = setTimeout(
            () => {
              throttled = false;
              restore();
            },
            retryAfter
              ? retryAfter * 1000
              : delay + Math.floor(Math.random() * 500),
          );
          delay = Math.min(delay * 2, 60_000);
        },
      );
    };
    retryRestore.current = () => {
      if (!mounted || !waiting) return;
      delay = initialDelay;
      restore();
    };
    restore();
    const stopConnectivity = subscribeToConnectivity(() => {
      if (connectivityState() === "online") retryRestore.current?.();
    });
    const listener = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      if (waiting) restore();
      else if (
        pendingRotation.current ||
        (expiry.current && Date.now() > expiry.current - 60000)
      )
        void refresh().catch(() => undefined);
    });
    return () => {
      mounted = false;
      retryRestore.current = null;
      if (timer !== undefined) clearTimeout(timer);
      stopConnectivity();
      setSessionRefresher(null);
      listener.remove();
    };
  }, [refresh]);
  const signIn = useCallback(
    async (operation: () => Promise<MobileSession>) => {
      const attempt = ++signInAttempt.current;
      const beforeRefresh = generation.current;
      if (flight.current) await flight.current.catch(() => undefined);
      if (
        attempt !== signInAttempt.current ||
        beforeRefresh !== generation.current
      )
        return;
      const expected = ++generation.current;
      const next = await operation();
      if (expected !== generation.current) return revoke(next.refresh_token);
      if (pendingRotation.current)
        revoke(pendingRotation.current.refresh_token);
      pendingRotation.current = null;
      await import("@/native/rider-background")
        .then((m) => m.stopBackgroundSharing())
        .catch(() => undefined);
      if (expected !== generation.current) return revoke(next.refresh_token);
      clearPrivateQueryCache(cache);
      await accept(next, expected);
    },
    [accept, cache, revoke],
  );
  const value = useMemo<AuthContextValue>(
    () => ({
      customer: session?.customer ?? null,
      isGuest: !session,
      restoring,
      restoreWaiting,
      restorePaused,
      retryRestore: () => retryRestore.current?.(),
      login: (email, password) =>
        signIn(() => authApi.login(email.trim().toLowerCase(), password)),
      loginWithCode: (email, code) =>
        signIn(() => authApi.loginWithCode(email, code)),
      register: (input) => signIn(() => authApi.register(input)),
      completeGoogle: (token) => signIn(() => authApi.google(token)),
      updateProfile: async (input) => {
        const expected = generation.current;
        const owner = sessionOwner.current;
        if (!owner) throw new Error("Please sign in to edit your profile.");
        const updated = await authApi.updateProfile(input);
        // A refresh started before the save may return older contact details.
        // Let it finish before applying the server-confirmed profile.
        if (flight.current) await flight.current.catch(() => undefined);
        if (
          expected !== generation.current ||
          owner !== sessionOwner.current ||
          updated.id !== owner
        )
          throw new Error("Your account changed. Open your profile again.");
        setSession((current) =>
          current?.customer.id === owner
            ? { ...current, customer: updated }
            : current,
        );
        void cache.invalidateQueries({ queryKey: ["club"] });
      },
      continueAsGuest: () => undefined,
      logout: async () => {
        ++signInAttempt.current;
        ++generation.current;
        const rotated = pendingRotation.current?.refresh_token;
        const cleanup = dropLocalSession();
        const token = await withStorage(async () => {
          const stored = await getStorageItem(REFRESH_KEY).catch(() => null);
          await Promise.all([deleteStorageItem(REFRESH_KEY), cleanup]);
          return rotated ?? stored;
        });
        if (token) await authApi.logout(token).catch(() => undefined);
      },
    }),
    [
      restoring,
      restoreWaiting,
      restorePaused,
      session,
      signIn,
      cache,
      withStorage,
      dropLocalSession,
    ],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
