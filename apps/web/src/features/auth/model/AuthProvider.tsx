import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError, hasSession, writeTokens } from "@/shared/lib/index.js";
import { endSession, onSessionExpired, onTokenRenewed } from "@/shared/lib/index.js";
import { authApi, isChallenge, trialApi, type LoginBody, type RegisterBody, type UpdateProfileBody, type UserProfile } from "../api.js";
import type { AuthSession, OrganizationSummary } from "../api.js";
import type { ModuleKey, Role } from "@adpulse/access-policy";
import type { TariffSummary } from "@/entities/tariff/index.js";
import type { Locale } from "@/shared/config/locale.js";

export interface AuthUser {
  id: string;
  name: string;
  email: string | null;
  login: string | null;
  language: Locale | null;
}

interface AuthValue {
  user: AuthUser | null;
  organization: OrganizationSummary | null;
  role: Role | null;
  membershipId: string | null;
  partner: AuthSession["partner"];
  clientIds: string[];
  platformAdmin: boolean;
  modules: ModuleKey[];
  tariff: TariffSummary | null;
  sessionError: boolean;
  retrySession: () => void;
  login: (body: LoginBody) => Promise<SignInOutcome>;
  completeTwoFactor: (challenge: string, code: string) => Promise<void>;
  register: (body: RegisterBody) => Promise<void>;
  resetPassword: (token: string, password: string) => Promise<SignInOutcome>;
  confirmTrial: (token: string) => Promise<void>;
  confirmRegistration: (token: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (body: UpdateProfileBody) => Promise<void>;
  loadProfile: () => Promise<UserProfile>;
  saveAvatar: (png: Blob, avatarPath: string) => Promise<void>;
  saveLanguage: (language: Locale) => Promise<void>;
}

export type SignInOutcome = { readonly challenge: string } | null;

const AuthContext = createContext<AuthValue | null>(null);

function currentUser(): AuthUser | null {
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(currentUser);
  const [organization, setOrganization] = useState<OrganizationSummary | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [membershipId, setMembershipId] = useState<string | null>(null);
  const [partner, setPartner] = useState<AuthSession["partner"]>(null);
  const [clientIds, setClientIds] = useState<string[]>([]);
  const [platformAdmin, setPlatformAdmin] = useState(false);
  const [modules, setModules] = useState<ModuleKey[]>([]);
  const [tariff, setTariff] = useState<TariffSummary | null>(null);

  const [sessionError, setSessionError] = useState(false);
  const generation = useRef(0);
  const sessionRequest = useRef<AbortController | null>(null);
  const invalidateSession = useCallback(() => {
    generation.current += 1;
    sessionRequest.current?.abort();
    sessionRequest.current = null;
  }, []);

  const loadSession = useCallback(async () => {
    sessionRequest.current?.abort();
    const controller = new AbortController();
    sessionRequest.current = controller;
    const current = generation.current;
    let session;
    try {
      session = await authApi.session(controller.signal);
    } catch (error) {
      if (current !== generation.current || controller.signal.aborted) return;
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) endSession();
      else setSessionError(true);
      throw error;
    }
    if (current !== generation.current || controller.signal.aborted) return;
    setSessionError(false);
    setUser(session.user);
    setOrganization(session.organization);
    setRole(session.role);
    setMembershipId(session.membershipId ?? null);
    setPartner(session.partner ?? null);
    setClientIds(session.clientIds);
    setPlatformAdmin(session.platformAdmin);
    setModules(session.modules);
    setTariff(session.tariff ?? null);
  }, []);

  const leave = useCallback(() => {
    invalidateSession();
    setSessionError(false);
    setUser(null);
    setOrganization(null);
    setRole(null);
    setMembershipId(null);
    setPartner(null);
    setClientIds([]);
    setPlatformAdmin(false);
    setModules([]);
    setTariff(null);
    queryClient.clear();
    navigate("/login", { replace: true });
  }, [navigate, queryClient, invalidateSession]);

  useEffect(() => onSessionExpired(leave), [leave]);

  useEffect(() => {
    if (hasSession()) void loadSession().catch(() => {});
    return invalidateSession;
  }, [loadSession, invalidateSession]);

  useEffect(() => onTokenRenewed(() => {
    void loadSession().catch(() => {});
  }), [loadSession]);

  const value = useMemo<AuthValue>(() => ({
    user,
    organization,
    role,
    membershipId,
    partner,
    clientIds,
    platformAdmin,
    modules,
    tariff,
    sessionError,
    retrySession: () => { void loadSession().catch(() => {}); },
    login: async (body) => {
      invalidateSession();
      const current = generation.current;
      const answer = await authApi.login(body);
      if (isChallenge(answer)) return { challenge: answer.twoFactor.challenge };
      if (current !== generation.current) return null;
      writeTokens(answer);
      queryClient.clear();
      await loadSession();
      return null;
    },
    completeTwoFactor: async (challenge, code) => {
      invalidateSession();
      const current = generation.current;
      const tokens = await authApi.completeTwoFactor(challenge, code);
      if (current !== generation.current) return;
      writeTokens(tokens);
      queryClient.clear();
      await loadSession();
    },
    register: async (body) => { await authApi.register(body); },
    confirmRegistration: async (token) => {
      invalidateSession();
      const current = generation.current;
      const tokens = await authApi.confirmRegistration(token);
      if (current !== generation.current) return;
      writeTokens(tokens);
      queryClient.clear();
      await loadSession();
    },
    resetPassword: async (token, password) => {
      invalidateSession();
      const current = generation.current;
      const answer = await authApi.resetPassword(token, password);
      if (isChallenge(answer)) return { challenge: answer.twoFactor.challenge };
      if (current !== generation.current) return null;
      writeTokens(answer);
      queryClient.clear();
      await loadSession();
      return null;
    },
    confirmTrial: async (token) => {
      invalidateSession();
      const current = generation.current;
      const tokens = await trialApi.confirm(token);
      if (current !== generation.current) return;
      writeTokens(tokens);
      queryClient.clear();
      await loadSession();
    },
    logout: async () => {
      invalidateSession();
      if (hasSession()) {
        try {
          await authApi.logout();
        } catch {
        }
      }
      endSession({ force: true });
    },
    updateProfile: async (body) => {
      await authApi.updateProfile(body);
      await loadSession();
      void queryClient.invalidateQueries({ queryKey: ["onboarding"] });
    },
    loadProfile: authApi.profile,
    saveAvatar: async (png, avatarPath) => { await authApi.saveAvatar(png, avatarPath); },
    saveLanguage: async (language) => {
      await authApi.saveLanguage(language);
      setUser((current) => current && { ...current, language });
    },
  }), [user, organization, role, membershipId, partner, clientIds, platformAdmin, modules, tariff, sessionError, loadSession, invalidateSession, queryClient]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

const signedOut = () => Promise.reject(new Error("A shared view has no session"));

export function SharedAuthProvider({ modules, children }: { modules: ModuleKey[]; children: ReactNode }) {
  const value = useMemo<AuthValue>(() => ({
    user: null,
    organization: null,
    role: null,
    membershipId: null,
    partner: null,
    clientIds: [],
    platformAdmin: false,
    modules,
    tariff: null,
    sessionError: false,
    retrySession: () => {},
    login: signedOut,
    completeTwoFactor: signedOut,
    register: signedOut,
    resetPassword: signedOut,
    confirmTrial: signedOut,
    confirmRegistration: signedOut,
    logout: signedOut,
    updateProfile: signedOut,
    loadProfile: signedOut,
    saveAvatar: signedOut,
    saveLanguage: signedOut,
  }), [modules]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}

export function useModuleEnabled(module: ModuleKey): boolean {
  return useAuth().modules.includes(module);
}
