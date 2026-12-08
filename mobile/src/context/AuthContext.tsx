import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import * as SecureStore from 'expo-secure-store';
import {
  DEFAULT_API_URL,
  normalizeApiUrl,
  postlaApi,
  setUnauthorizedHandler,
  STORAGE_KEYS,
} from '@/api/client';
import { PostlaOrg, PostlaUser } from '@/api/types';

interface AuthContextValue {
  user: PostlaUser | null;
  orgs: PostlaOrg[];
  activeOrgId: string | null;
  apiUrl: string;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: (email: string, password: string, serverUrl?: string) => Promise<void>;
  signOut: () => Promise<void>;
  switchOrg: (orgId: string) => Promise<void>;
  setServerUrl: (url: string) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  orgs: [],
  activeOrgId: null,
  apiUrl: DEFAULT_API_URL,
  isLoading: true,
  isAuthenticated: false,
  signIn: async () => {},
  signOut: async () => {},
  switchOrg: async () => {},
  setServerUrl: async () => {},
  refreshUser: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<PostlaUser | null>(null);
  const [orgs, setOrgs] = useState<PostlaOrg[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(null);
  const [apiUrl, setApiUrlState] = useState<string>(DEFAULT_API_URL);
  const [isLoading, setIsLoading] = useState(true);

  const clearSession = useCallback(async () => {
    await Promise.all([
      SecureStore.deleteItemAsync(STORAGE_KEYS.AUTH_TOKEN).catch(() => {}),
      SecureStore.deleteItemAsync(STORAGE_KEYS.ORG_ID).catch(() => {}),
    ]);
    setUser(null);
    setOrgs([]);
    setActiveOrgId(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  const loadUserAndOrgs = useCallback(async () => {
    const [self, orgList] = await Promise.all([
      postlaApi.getSelf(),
      postlaApi.getOrganizations().catch(() => [] as PostlaOrg[]),
    ]);
    setUser(self);
    setOrgs(orgList);
    if (self?.orgId) {
      setActiveOrgId(self.orgId);
      await SecureStore.setItemAsync(STORAGE_KEYS.ORG_ID, self.orgId).catch(
        () => {}
      );
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [storedToken, storedOrg, storedApiUrl] = await Promise.all([
          SecureStore.getItemAsync(STORAGE_KEYS.AUTH_TOKEN).catch(() => null),
          SecureStore.getItemAsync(STORAGE_KEYS.ORG_ID).catch(() => null),
          SecureStore.getItemAsync(STORAGE_KEYS.API_URL).catch(() => null),
        ]);

        if (!cancelled && storedApiUrl) {
          setApiUrlState(normalizeApiUrl(storedApiUrl));
        }
        if (!cancelled && storedOrg) {
          setActiveOrgId(storedOrg);
        }

        if (storedToken) {
          await loadUserAndOrgs();
        }
      } catch {
        if (!cancelled) {
          await clearSession();
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [clearSession, loadUserAndOrgs]);

  const setServerUrl = useCallback(async (url: string) => {
    const normalized = normalizeApiUrl(url);
    setApiUrlState(normalized);
    await SecureStore.setItemAsync(STORAGE_KEYS.API_URL, normalized).catch(
      () => {}
    );
  }, []);

  const signIn = useCallback(
    async (email: string, password: string, serverUrl?: string) => {
      const targetUrl = normalizeApiUrl(serverUrl || apiUrl);
      await setServerUrl(targetUrl);

      const { token, orgId } = await postlaApi.login(email, password, targetUrl);
      await SecureStore.setItemAsync(STORAGE_KEYS.AUTH_TOKEN, token);
      if (orgId) {
        await SecureStore.setItemAsync(STORAGE_KEYS.ORG_ID, orgId);
        setActiveOrgId(orgId);
      }
      await loadUserAndOrgs();
    },
    [apiUrl, loadUserAndOrgs, setServerUrl]
  );

  const signOut = useCallback(async () => {
    await clearSession();
  }, [clearSession]);

  const switchOrg = useCallback(
    async (orgId: string) => {
      setActiveOrgId(orgId);
      await SecureStore.setItemAsync(STORAGE_KEYS.ORG_ID, orgId);
      await loadUserAndOrgs();
    },
    [loadUserAndOrgs]
  );

  const refreshUser = useCallback(async () => {
    await loadUserAndOrgs();
  }, [loadUserAndOrgs]);

  return (
    <AuthContext.Provider
      value={{
        user,
        orgs,
        activeOrgId,
        apiUrl,
        isLoading,
        isAuthenticated: Boolean(user),
        signIn,
        signOut,
        switchOrg,
        setServerUrl,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  return useContext(AuthContext);
}
