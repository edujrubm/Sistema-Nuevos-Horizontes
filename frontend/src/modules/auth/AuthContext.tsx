import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import * as authApi from "./auth-api";
import { ApiError } from "@/shared/api/api-error";
import { hasPermission, type Permission } from "./permissions";
import {
  AUTH_UNAUTHORIZED_EVENT,
  clearAuthSession,
  expireAuthSession,
  readAuthSession,
  readStoredAuthSession,
  type StoredAuthSession,
  writeAuthSession,
} from "./auth-storage";

interface AuthContextValue {
  session: StoredAuthSession | null;
  initializing: boolean;
  sessionExpired: boolean;
  signedOut: boolean;
  logoutUnconfirmed: boolean;
  permissionsLoading: boolean;
  can(action: string, resource: string, area?: string): boolean;
  signIn(username: string, password: string): Promise<StoredAuthSession>;
  signOut(): void;
  completePasswordChange(input: {
    currentPassword: string;
    newPassword: string;
    confirmation: string;
  }): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
type SessionEnd = { reason: "expired" | "logout"; unconfirmed?: boolean };

export function AuthProvider({ children, onSessionEnd }: PropsWithChildren<{
  onSessionEnd?: () => void;
}>) {
  const [initial] = useState(() => {
    const stored = readStoredAuthSession();
    const expired = !!stored && stored.expiresAt <= Date.now();
    return { session: expired ? null : stored, expired };
  });
  const [session, setSession] = useState(initial.session);
  const [initializing, setInitializing] = useState(Boolean(session));
  const [sessionEnd, setSessionEnd] = useState<SessionEnd | null>(() =>
    initial.expired ? { reason: "expired" } : null,
  );
  const [permissions, setPermissions] = useState<{
    token: string;
    entries: Permission[];
  }>();
  const accessToken = session?.accessToken;
  const expiresAt = session?.expiresAt;
  const mustChangePassword = session?.mustChangePassword;
  const permissionsLoading = !!accessToken && !mustChangePassword && permissions?.token !== accessToken;

  const removeSession = useCallback((end: SessionEnd | null = null) => {
    clearAuthSession();
    setSession(null);
    setInitializing(false);
    setPermissions(undefined);
    setSessionEnd(end);
    onSessionEnd?.();
  }, [onSessionEnd]);

  useEffect(() => {
    const unauthorized = () => removeSession({ reason: "expired" });
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, unauthorized);
    readAuthSession();
    return () =>
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, unauthorized);
  }, [removeSession]);

  useEffect(() => {
    if (!accessToken || expiresAt === undefined) return;
    const timer = window.setTimeout(
      () => expireAuthSession(accessToken),
      Math.max(0, expiresAt - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [accessToken, expiresAt]);

  useEffect(() => {
    const controller = new AbortController();
    if (!accessToken || mustChangePassword) return;
    void authApi.getCapabilities(controller.signal).then((response) => {
      if (!controller.signal.aborted) setPermissions({ token: accessToken, entries: response.capacidades });
    }).catch(() => {
      if (!controller.signal.aborted) setPermissions({ token: accessToken, entries: [] });
    });
    return () => controller.abort();
  }, [accessToken, mustChangePassword]);

  useEffect(() => {
    const controller = new AbortController();
    const token = initial.session?.accessToken;
    if (!token) {
      setInitializing(false);
      return () => controller.abort();
    }
    void authApi
      .getProfile(controller.signal)
      .then((response) => {
        setSession((current) =>
          current?.accessToken === token
            ? {
                ...current,
                user: {
                  ...current.user,
                  id: response.usuario.id_usuario,
                  employeeId: response.usuario.id_empleado,
                  roleId: response.usuario.id_rol,
                  role: response.usuario.tipo_rol,
                  areaId: response.usuario.id_area,
                },
              }
            : current,
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) expireAuthSession(token);
      })
      .finally(() => setInitializing(false));
    return () => controller.abort();
  }, [initial]);

  const signIn = useCallback(async (username: string, password: string) => {
    const response = await authApi.login(username, password);
    const next: StoredAuthSession = {
      accessToken: response.access_token,
      expiresAt: Date.now() + response.expires_in * 1000,
      mustChangePassword: response.debe_cambiar_contrasena,
      user: {
        id: response.usuario.id_usuario,
        username: response.usuario.nombre_usuario,
        employeeId: response.usuario.empleado.id_empleado,
        employeeName: response.usuario.empleado.nombre,
        roleId: response.usuario.rol.id_rol,
        role: response.usuario.rol.tipo_rol,
        areaId: response.usuario.rol.id_area,
      },
    };
    writeAuthSession(next);
    setSession(next);
    setSessionEnd(null);
    return next;
  }, []);

  const signOut = useCallback(() => {
    if (!accessToken || readStoredAuthSession()?.accessToken !== accessToken) return;
    const end: SessionEnd = { reason: "logout" };
    removeSession(end);
    // Solo la revocación conserva la credencial de la sesión que acaba de cerrarse.
    void authApi.logout(accessToken).catch((error: unknown) => {
      if (error instanceof ApiError && error.body.estado === 401) return;
      setSessionEnd((current) => current === end ? { ...end, unconfirmed: true } : current);
    });
  }, [accessToken, removeSession]);

  const completePasswordChange = useCallback(
    async (input: {
      currentPassword: string;
      newPassword: string;
      confirmation: string;
    }) => {
      const token = readStoredAuthSession()?.accessToken;
      await authApi.changePassword(input);
      if (token && readStoredAuthSession()?.accessToken === token) removeSession();
    },
    [removeSession],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      initializing,
      sessionExpired: sessionEnd?.reason === "expired",
      signedOut: sessionEnd?.reason === "logout",
      logoutUnconfirmed: sessionEnd?.unconfirmed ?? false,
      permissionsLoading,
      can: (action, resource, area) =>
        !!permissions && permissions.token === accessToken &&
        hasPermission(permissions.entries, action, resource, area),
      signIn,
      signOut,
      completePasswordChange,
    }),
    [
      accessToken,
      completePasswordChange,
      initializing,
      session,
      sessionEnd,
      permissionsLoading,
      permissions,
      signIn,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useCan(action: string, resource: string, area?: string) {
  return useContext(AuthContext)?.can(action, resource, area) ?? false;
}

export function useEmployeeId() {
  return useContext(AuthContext)?.session?.user.employeeId;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value)
    throw new Error("useAuth debe utilizarse dentro de AuthProvider.");
  return value;
}
