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
  permissionsLoading: boolean;
  can(action: string, resource: string): boolean;
  signIn(username: string, password: string): Promise<StoredAuthSession>;
  signOut(): Promise<void>;
  completePasswordChange(input: {
    currentPassword: string;
    newPassword: string;
    confirmation: string;
  }): Promise<void>;
  clearSessionNotice(): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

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
  const [sessionExpired, setSessionExpired] = useState(initial.expired);
  const [permissions, setPermissions] = useState<{
    token: string;
    entries: Permission[];
  }>();
  const accessToken = session?.accessToken;
  const expiresAt = session?.expiresAt;
  const mustChangePassword = session?.mustChangePassword;
  const permissionsLoading = !!accessToken && !mustChangePassword && permissions?.token !== accessToken;

  const clearSessionNotice = useCallback(() => setSessionExpired(false), []);
  const removeSession = useCallback((expired = false) => {
    clearAuthSession();
    setSession(null);
    setInitializing(false);
    setSessionExpired(expired);
    onSessionEnd?.();
  }, [onSessionEnd]);

  useEffect(() => {
    const unauthorized = () => removeSession(true);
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
    setSessionExpired(false);
    return next;
  }, []);

  const signOut = useCallback(async () => {
    if (!accessToken) return;
    try {
      await authApi.logout();
    } finally {
      if (readStoredAuthSession()?.accessToken === accessToken) removeSession(false);
    }
  }, [accessToken, removeSession]);

  const completePasswordChange = useCallback(
    async (input: {
      currentPassword: string;
      newPassword: string;
      confirmation: string;
    }) => {
      const token = readStoredAuthSession()?.accessToken;
      await authApi.changePassword(input);
      if (token && readStoredAuthSession()?.accessToken === token) removeSession(false);
    },
    [removeSession],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      initializing,
      sessionExpired,
      permissionsLoading,
      can: (action, resource) =>
        !!permissions && permissions.token === accessToken &&
        hasPermission(permissions.entries, action, resource),
      signIn,
      signOut,
      completePasswordChange,
      clearSessionNotice,
    }),
    [
      accessToken,
      clearSessionNotice,
      completePasswordChange,
      initializing,
      session,
      sessionExpired,
      permissionsLoading,
      permissions,
      signIn,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useCan(action: string, resource: string) {
  return useContext(AuthContext)?.can(action, resource) ?? false;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value)
    throw new Error("useAuth debe utilizarse dentro de AuthProvider.");
  return value;
}
