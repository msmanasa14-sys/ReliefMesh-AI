import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { SEED_RESCUE_TEAMS } from '../data/seedData';
import { TRANSLATIONS, type TranslationBundle } from '../i18n/translations';
import { DEFAULT_PRIORITY_CONFIG } from '../lib/criticalPriorityEngine';
import type {
  AuditLogEntry,
  AuthUser,
  CitizenTrackingReceipt,
  CriticalAssessment,
  CriticalQueueAssessment,
  Language,
  PageId,
  PriorityEngineConfig,
  RequestStatus,
  RescueTeam,
  SOSRequest,
  TeamAvailability,
  TeamCategory,
  ToastMessage,
  UrgencyLevel,
  VoiceNoteMessage,
} from '../types';

const LANG_KEY = 'reliefmesh_lang';
const CITIZEN_RECEIPTS_KEY = 'reliefmesh_citizen_receipts';

const VALID_PAGES: PageId[] = [
  'home',
  'sos',
  'voice-assistant',
  'track',
  'operator-login',
  'command',
  'map',
  'teams',
  'voice-notes',
];

function readPageFromHash(): PageId {
  try {
    const raw = window.location.hash.replace(/^#\/?/, '').trim() as PageId;
    return VALID_PAGES.includes(raw) ? raw : 'home';
  } catch {
    return 'home';
  }
}

function writePageHash(page: PageId): void {
  try {
    const targetHash = `#/${page}`;
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
  } catch {
    // ignore hash errors
  }
}

function readStoredReceipts(): CitizenTrackingReceipt[] {
  try {
    const raw = localStorage.getItem(CITIZEN_RECEIPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CitizenTrackingReceipt =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.trackingToken === 'string' &&
        item.id.length > 0 &&
        item.trackingToken.length > 0
    );
  } catch {
    return [];
  }
}

function writeStoredReceipts(receipts: CitizenTrackingReceipt[]): void {
  try {
    localStorage.setItem(CITIZEN_RECEIPTS_KEY, JSON.stringify(receipts.slice(0, 25)));
  } catch {
    // ignore storage errors
  }
}

interface NewSOSPayload {
  citizenName?: string;
  phone: string;
  peopleCount: number;
  description?: string;
  medicalInfo?: string;
  hasChildren: boolean;
  hasElderly: boolean;
  hasDisabled?: boolean;
  preferredLanguage: Language;
  urgency: UrgencyLevel;
  location: SOSRequest['location'];
  city?: string;
  criticalAssessment?: CriticalAssessment;
  aiSummary?: string;
}

export interface TrackedSosResult {
  request: SOSRequest | null;
  assignedTeam?: {
    id: string;
    name: string;
    category: TeamCategory;
    operationalStatus: string;
  } | null;
  error?: string;
  status?: number;
}

interface ReliefContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: TranslationBundle;
  authUser: AuthUser | null;
  isAuthChecking: boolean;
  hasOperatorAccount: boolean | null;
  refreshOperatorStatus: () => Promise<boolean>;
  currentPage: PageId;
  navigate: (page: PageId) => void;
  authorizedFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  loginOperator: (identifier: string, password: string) => Promise<AuthUser>;
  setupInitialOperator: (payload: {
    name: string;
    email: string;
    username: string;
    password: string;
  }) => Promise<AuthUser>;
  createOperatorAccount: (payload: {
    name: string;
    email: string;
    username: string;
    password: string;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  requests: SOSRequest[];
  deletedRequests: SOSRequest[];
  citizenReceipts: CitizenTrackingReceipt[];
  teams: RescueTeam[];
  voiceNotes: VoiceNoteMessage[];
  selectedTrackingId: string;
  setSelectedTrackingId: (id: string) => void;
  selectedIncidentId: string | null;
  setSelectedIncidentId: (id: string | null) => void;
  isLoadingRequests: boolean;
  refreshRequests: (overrideUser?: AuthUser | null) => Promise<SOSRequest[]>;
  refreshTeams: (overrideUser?: AuthUser | null) => Promise<RescueTeam[]>;
  refreshVoiceNotes: (overrideUser?: AuthUser | null) => Promise<VoiceNoteMessage[]>;
  trackCitizenRequest: (requestId: string, phoneVerification?: string) => Promise<TrackedSosResult>;
  deleteSelectedRequests: (ids: string[]) => Promise<string[]>;
  restoreRequests: (ids: string[]) => Promise<string[]>;
  deleteDemoRequests: (ids: string[]) => Promise<string[]>;
  deviceLocation: { lat: number; lng: number } | null;
  setDeviceLocation: (loc: { lat: number; lng: number } | null) => void;
  toasts: ToastMessage[];
  addToast: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  createSOSRequest: (payload: NewSOSPayload) => Promise<SOSRequest>;
  updateRequestStatus: (requestId: string, status: RequestStatus, note?: string) => Promise<void>;
  updateRequestAISummary: (requestId: string, summary: string) => Promise<void>;
  assignTeamToRequest: (requestId: string, teamId: string) => Promise<void>;
  updateTeamAvailability: (teamId: string, availability: TeamAvailability) => Promise<void>;
  addRescueTeam: (
    name: string,
    category: TeamCategory,
    baseZone: string,
    personnelCount: number,
    options?: {
      city?: string;
      serviceAreas?: string[];
      equipment?: string[];
      skills?: string[];
      canCrossFloodedAccess?: boolean;
    }
  ) => Promise<void>;
  criticalAssessment: CriticalQueueAssessment | null;
  auditLogs: AuditLogEntry[];
  priorityConfig: PriorityEngineConfig;
  refreshCriticalQueue: (overrideUser?: AuthUser | null) => Promise<CriticalQueueAssessment | null>;
  reassessCriticalQueue: () => Promise<CriticalQueueAssessment | null>;
  assignCriticalTeam: (payload: {
    requestId: string;
    teamId: string;
    action?: 'approve' | 'hold_approval' | 'reassign' | 'resolve_tie';
    expectedTeamVersion?: number;
    expectedRequestVersion?: number;
    overrideSuitability?: boolean;
    note?: string;
  }) => Promise<boolean>;
  escalateCriticalRequest: (requestId: string, reason?: string) => Promise<boolean>;
  updatePriorityConfig: (partial: Partial<PriorityEngineConfig>) => Promise<void>;
  addVoiceNote: (
    note: Pick<
      VoiceNoteMessage,
      'requestId' | 'originalLanguage' | 'originalTranscript' | 'translations' | 'audioDataUrl'
    >
  ) => Promise<VoiceNoteMessage>;
  updateVoiceNoteTranslation: (
    noteId: string,
    lang: Language,
    translatedText: string
  ) => Promise<void>;
}

const ReliefContext = createContext<ReliefContextValue | null>(null);

export function ReliefProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      return saved === 'hi' || saved === 'kn' || saved === 'en' ? saved : 'en';
    } catch {
      return 'en';
    }
  });

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [hasOperatorAccount, setHasOperatorAccount] = useState<boolean | null>(null);
  const [currentPage, setCurrentPageState] = useState<PageId>(() => readPageFromHash());
  const [pendingOperatorPage, setPendingOperatorPage] = useState<PageId | null>(null);

  const setCurrentPage = useCallback((page: PageId) => {
    setCurrentPageState(page);
    writePageHash(page);
  }, []);

  const [citizenReceipts, setCitizenReceipts] = useState<CitizenTrackingReceipt[]>(() =>
    readStoredReceipts()
  );
  const [requests, setRequests] = useState<SOSRequest[]>([]);
  const [deletedRequests, setDeletedRequests] = useState<SOSRequest[]>([]);
  const [teams, setTeams] = useState<RescueTeam[]>(SEED_RESCUE_TEAMS);
  const [voiceNotes, setVoiceNotes] = useState<VoiceNoteMessage[]>([]);
  const [criticalAssessment, setCriticalAssessment] = useState<CriticalQueueAssessment | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [priorityConfig, setPriorityConfig] = useState<PriorityEngineConfig>(DEFAULT_PRIORITY_CONFIG);
  const [isLoadingRequests, setIsLoadingRequests] = useState<boolean>(false);

  const [selectedTrackingId, setSelectedTrackingId] = useState<string>(
    () => readStoredReceipts()[0]?.id || ''
  );
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [deviceLocation, setDeviceLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Operator Bearer token held strictly in React memory (never in localStorage or sessionStorage)
  const authTokenRef = useRef<string | null>(null);

  const t = useMemo(() => TRANSLATIONS[language], [language]);

  const addToast = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  const authorizedFetch = useCallback(
    async (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
      const headers = new Headers(init.headers || {});
      if (authTokenRef.current && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${authTokenRef.current}`);
      }
      if (!headers.has('X-Requested-With')) {
        headers.set('X-Requested-With', 'XMLHttpRequest');
      }
      return fetch(input, {
        ...init,
        headers,
        credentials: init.credentials ?? 'include',
      });
    },
    []
  );

  const refreshOperatorStatus = useCallback(async (): Promise<boolean> => {
    try {
      const resp = await fetch('/api/auth/operator-status');
      if (!resp.ok) return true;
      const data = (await resp.json()) as { hasOperator?: boolean };
      const exists = Boolean(data.hasOperator);
      setHasOperatorAccount(exists);
      return exists;
    } catch {
      return true;
    }
  }, []);

  useEffect(() => {
    void refreshOperatorStatus();
  }, [refreshOperatorStatus]);

  const refreshTeams = useCallback(
    async (overrideUser?: AuthUser | null): Promise<RescueTeam[]> => {
      const activeUser = overrideUser !== undefined ? overrideUser : authUser;
      if (!activeUser || activeUser.role !== 'operator') {
        return teams;
      }
      try {
        const resp = await authorizedFetch('/api/operator/teams');
        if (!resp.ok) return teams;
        const data = (await resp.json()) as { teams?: RescueTeam[] };
        if (Array.isArray(data.teams)) {
          setTeams(data.teams);
          return data.teams;
        }
      } catch {
        // ignore network errors
      }
      return teams;
    },
    [authUser, authorizedFetch, teams]
  );

  const refreshVoiceNotes = useCallback(
    async (overrideUser?: AuthUser | null): Promise<VoiceNoteMessage[]> => {
      const activeUser = overrideUser !== undefined ? overrideUser : authUser;
      if (!activeUser || activeUser.role !== 'operator') {
        setVoiceNotes([]);
        return [];
      }
      try {
        const resp = await authorizedFetch('/api/voice-notes');
        if (!resp.ok) return [];
        const data = (await resp.json()) as { voiceNotes?: VoiceNoteMessage[] };
        const list = Array.isArray(data.voiceNotes) ? data.voiceNotes : [];
        setVoiceNotes(list);
        return list;
      } catch {
        return [];
      }
    },
    [authUser, authorizedFetch]
  );

  const refreshCriticalQueue = useCallback(
    async (overrideUser?: AuthUser | null): Promise<CriticalQueueAssessment | null> => {
      const activeUser = overrideUser !== undefined ? overrideUser : authUser;
      if (!activeUser || activeUser.role !== 'operator') {
        setCriticalAssessment(null);
        setAuditLogs([]);
        return null;
      }
      try {
        const resp = await authorizedFetch('/api/operator/critical-queue');
        if (!resp.ok) return null;
        const data = (await resp.json()) as {
          assessment?: CriticalQueueAssessment;
          teams?: RescueTeam[];
          auditLogs?: AuditLogEntry[];
        };
        if (data.assessment) {
          setCriticalAssessment(data.assessment);
          if (data.assessment.config) {
            setPriorityConfig(data.assessment.config);
          }
        }
        if (Array.isArray(data.teams)) setTeams(data.teams);
        if (Array.isArray(data.auditLogs)) setAuditLogs(data.auditLogs);
        return data.assessment ?? null;
      } catch {
        return null;
      }
    },
    [authUser, authorizedFetch]
  );

  const refreshRequests = useCallback(
    async (overrideUser?: AuthUser | null): Promise<SOSRequest[]> => {
      const activeUser = overrideUser !== undefined ? overrideUser : authUser;

      // Authenticated Rescue Operator: fetch full queue
      if (activeUser?.role === 'operator') {
        setIsLoadingRequests(true);
        try {
          const res = await authorizedFetch('/api/operator/sos');
          if (!res.ok) return [];
          const data = (await res.json()) as { requests?: SOSRequest[] };
          const list = Array.isArray(data.requests) ? data.requests : [];
          setRequests(list);
          setDeletedRequests([]);
          setSelectedIncidentId((prevId) => {
            if (list.length === 0) return null;
            if (prevId && list.some((r) => r.id === prevId)) return prevId;
            return list[0].id;
          });
          return list;
        } catch {
          return [];
        } finally {
          setIsLoadingRequests(false);
        }
      }

      // Login-free Citizen: refresh only requests submitted from this device via verified trackingToken
      const currentReceipts = readStoredReceipts();
      setCitizenReceipts(currentReceipts);
      if (currentReceipts.length === 0) {
        setRequests([]);
        setDeletedRequests([]);
        return [];
      }

      setIsLoadingRequests(true);
      try {
        const res = await fetch('/api/sos/track-saved', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            receipts: currentReceipts.map((r) => ({ id: r.id, trackingToken: r.trackingToken })),
          }),
        });
        if (!res.ok) return [];
        const data = (await res.json()) as {
          requests?: SOSRequest[];
          deletedRequests?: SOSRequest[];
        };
        const active = Array.isArray(data.requests) ? data.requests : [];
        const deleted = Array.isArray(data.deletedRequests) ? data.deletedRequests : [];
        setRequests(active);
        setDeletedRequests(deleted);
        return active;
      } catch {
        return [];
      } finally {
        setIsLoadingRequests(false);
      }
    },
    [authUser, authorizedFetch]
  );

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      try {
        const resp = await fetch('/api/auth/me', {
          credentials: 'include',
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        });
        if (!active) return;
        if (resp.ok) {
          const data = (await resp.json().catch(() => ({}))) as { user?: AuthUser };
          if (data.user?.role === 'operator') {
            setAuthUser(data.user);
            await Promise.all([
              refreshRequests(data.user),
              refreshVoiceNotes(data.user),
              refreshTeams(data.user),
              refreshCriticalQueue(data.user),
            ]);
            return;
          }
        }
        await refreshRequests(null);
      } catch {
        if (active) {
          await refreshRequests(null);
        }
      } finally {
        if (active) setIsAuthChecking(false);
      }
    };
    void restoreSession();
    return () => {
      active = false;
    };
    // Run once on initial mount to verify existing HttpOnly operator session cookie
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setCurrentPageState(readPageFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!isAuthChecking && !authUser) {
      void refreshRequests(null);
    }
  }, [isAuthChecking, authUser, refreshRequests]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // ignore
    }
  };

  const navigate = (page: PageId) => {
    if (
      (page === 'command' || page === 'map' || page === 'teams' || page === 'voice-notes') &&
      authUser?.role !== 'operator'
    ) {
      setPendingOperatorPage(page);
      setCurrentPage('operator-login');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const hydrateOperatorSession = async (token: string | null, user: AuthUser) => {
    authTokenRef.current = token;
    setAuthUser(user);
    await Promise.all([
      refreshRequests(user),
      refreshVoiceNotes(user),
      refreshTeams(user),
      refreshCriticalQueue(user),
    ]);
  };

  const loginOperator = async (identifier: string, password: string): Promise<AuthUser> => {
    const resp = await fetch('/api/auth/operator/login', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ identifier, password }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      token?: string;
      user?: AuthUser;
      error?: string;
    };
    if (!resp.ok || !data.user) {
      throw new Error(data.error || 'Invalid Rescue Operator credentials.');
    }
    await hydrateOperatorSession(data.token || null, data.user);
    addToast(`${t.notifications.signedIn} (${data.user.name})`, 'success');
    const target =
      pendingOperatorPage && pendingOperatorPage !== 'operator-login'
        ? pendingOperatorPage
        : 'command';
    setPendingOperatorPage(null);
    setCurrentPage(target);
    return data.user;
  };

  const setupInitialOperator = async (payload: {
    name: string;
    email: string;
    username: string;
    password: string;
  }): Promise<AuthUser> => {
    const resp = await fetch('/api/auth/operator-setup', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify(payload),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      token?: string;
      user?: AuthUser;
      error?: string;
    };
    if (!resp.ok || !data.user) {
      throw new Error(data.error || 'Initial operator setup failed.');
    }
    setHasOperatorAccount(true);
    await hydrateOperatorSession(data.token || null, data.user);
    addToast(`${t.notifications.operatorCreated} (${data.user.name})`, 'success');
    const target =
      pendingOperatorPage && pendingOperatorPage !== 'operator-login'
        ? pendingOperatorPage
        : 'command';
    setPendingOperatorPage(null);
    setCurrentPage(target);
    return data.user;
  };

  const createOperatorAccount = async (payload: {
    name: string;
    email: string;
    username: string;
    password: string;
  }): Promise<AuthUser> => {
    const resp = await authorizedFetch('/api/operator/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      operator?: AuthUser;
      error?: string;
    };
    if (!resp.ok || !data.operator) {
      throw new Error(data.error || 'Unable to create operator account.');
    }
    addToast(`${t.notifications.operatorCreated} (${data.operator.username || data.operator.email})`, 'success');
    return data.operator;
  };

  const logout = async (): Promise<void> => {
    try {
      await authorizedFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // clear client state regardless
    }
    authTokenRef.current = null;
    setAuthUser(null);
    setVoiceNotes([]);
    setCriticalAssessment(null);
    setAuditLogs([]);
    setTeams(SEED_RESCUE_TEAMS);
    setSelectedIncidentId(null);
    setPendingOperatorPage(null);
    setCurrentPage('home');
    addToast(t.notifications.signedOut, 'info');
    await refreshRequests(null);
  };

  const trackCitizenRequest = async (
    requestId: string,
    phoneVerification?: string
  ): Promise<TrackedSosResult> => {
    const cleanedId = requestId.trim().toUpperCase();
    if (!cleanedId) {
      return { request: null, error: t.track.notFoundBody, status: 400 };
    }

    // If operator is signed in, use operator endpoint
    if (authUser?.role === 'operator') {
      const resp = await authorizedFetch(`/api/sos/${encodeURIComponent(cleanedId)}`);
      const data = (await resp.json().catch(() => ({}))) as TrackedSosResult;
      if (!resp.ok || !data.request) {
        return { request: null, error: data.error, status: resp.status };
      }
      return { request: data.request, assignedTeam: data.assignedTeam, status: resp.status };
    }

    const savedReceipt = readStoredReceipts().find((r) => r.id.toUpperCase() === cleanedId);
    const resp = await fetch('/api/sos/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requestId: cleanedId,
        trackingToken: savedReceipt?.trackingToken,
        phoneVerification: phoneVerification?.trim() || undefined,
      }),
    });

    const data = (await resp.json().catch(() => ({}))) as TrackedSosResult;
    if (!resp.ok || !data.request) {
      return { request: null, error: data.error, status: resp.status };
    }
    return {
      request: data.request,
      assignedTeam: data.assignedTeam ?? null,
      status: resp.status,
    };
  };

  const createSOSRequest = async (payload: NewSOSPayload): Promise<SOSRequest> => {
    const resp = await fetch('/api/sos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = (await resp.json().catch(() => ({}))) as {
      request?: SOSRequest;
      trackingToken?: string;
      error?: string;
    };

    if (!resp.ok || !data.request) {
      throw new Error(data.error || 'Unable to save SOS request on the server.');
    }

    const newReq = data.request;
    if (data.trackingToken) {
      const digits = newReq.phone.replace(/\D/g, '');
      const receipt: CitizenTrackingReceipt = {
        id: newReq.id,
        trackingToken: data.trackingToken,
        phoneLast4: digits.slice(-4),
        citizenName: newReq.citizenName,
        locationLabel: newReq.location.address || newReq.location.label,
        submittedAt: newReq.submittedAt,
      };
      const nextReceipts = [receipt, ...readStoredReceipts().filter((r) => r.id !== receipt.id)];
      writeStoredReceipts(nextReceipts);
      setCitizenReceipts(nextReceipts);
    }

    setRequests((prev) => [newReq, ...prev.filter((r) => r.id !== newReq.id)]);
    setSelectedTrackingId(newReq.id);
    setSelectedIncidentId(newReq.id);
    addToast(`${t.notifications.sosSubmitted} (${newReq.id})`, 'success');
    return newReq;
  };

  const deleteSelectedRequests = async (ids: string[]): Promise<string[]> => {
    const cleanIds = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean)));
    if (cleanIds.length === 0) return [];

    const receipts = readStoredReceipts();
    const items = cleanIds
      .map((id) => {
        const match = receipts.find((r) => r.id === id);
        return match ? { id: match.id, trackingToken: match.trackingToken } : null;
      })
      .filter((item): item is { id: string; trackingToken: string } => Boolean(item));

    if (items.length === 0) {
      addToast(t.notifications.deleteUnauthorized, 'error');
      throw new Error(t.notifications.deleteUnauthorized);
    }

    const resp = await fetch('/api/sos/delete-selected', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });

    const data = (await resp.json().catch(() => ({}))) as {
      deletedIds?: string[];
      error?: string;
    };

    if (!resp.ok) {
      const msg =
        resp.status === 403
          ? t.notifications.deleteUnauthorized
          : data.error || 'Unable to remove selected SOS requests.';
      addToast(msg, 'error');
      throw new Error(msg);
    }

    const deletedIds = Array.isArray(data.deletedIds) ? data.deletedIds : cleanIds;
    const deletedSet = new Set(deletedIds);
    setRequests((prev) => prev.filter((r) => !deletedSet.has(r.id)));
    setSelectedTrackingId((prevId) => (deletedSet.has(prevId) ? '' : prevId));
    await refreshRequests(null);
    addToast(`${t.notifications.requestsDeleted} (${deletedIds.length})`, 'info');
    return deletedIds;
  };

  const restoreRequests = async (ids: string[]): Promise<string[]> => {
    const cleanIds = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean)));
    if (cleanIds.length === 0) return [];

    const receipts = readStoredReceipts();
    const items = cleanIds
      .map((id) => {
        const match = receipts.find((r) => r.id === id);
        return match ? { id: match.id, trackingToken: match.trackingToken } : null;
      })
      .filter((item): item is { id: string; trackingToken: string } => Boolean(item));

    const resp = await fetch('/api/sos/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });

    const data = (await resp.json().catch(() => ({}))) as {
      restoredIds?: string[];
      error?: string;
    };

    if (!resp.ok) {
      const msg = data.error || 'Unable to restore SOS request.';
      addToast(msg, 'error');
      throw new Error(msg);
    }

    const restoredIds = Array.isArray(data.restoredIds) ? data.restoredIds : cleanIds;
    await refreshRequests(null);
    if (restoredIds[0]) {
      setSelectedTrackingId(restoredIds[0]);
    }
    addToast(`${t.notifications.requestsRestored} (${restoredIds.join(', ')})`, 'success');
    return restoredIds;
  };

  const deleteDemoRequests = async (ids: string[]): Promise<string[]> => {
    const cleanIds = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean)));
    if (cleanIds.length === 0) return [];

    const resp = await authorizedFetch('/api/operator/sos/delete-demo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: cleanIds }),
    });

    const data = (await resp.json().catch(() => ({}))) as {
      deletedIds?: string[];
      requests?: SOSRequest[];
      teams?: RescueTeam[];
      error?: string;
    };

    if (!resp.ok) {
      const msg = data.error || 'Unable to delete selected test/demo SOS records.';
      addToast(msg, 'error');
      throw new Error(msg);
    }

    const deletedIds = Array.isArray(data.deletedIds) ? data.deletedIds : cleanIds;
    if (Array.isArray(data.requests)) {
      setRequests(data.requests);
      setSelectedIncidentId((prev) =>
        prev && deletedIds.includes(prev) ? data.requests![0]?.id ?? null : prev
      );
    }
    if (Array.isArray(data.teams)) {
      setTeams(data.teams);
    }
    void refreshCriticalQueue();
    addToast(`${t.notifications.demoSosDeleted} (${deletedIds.length})`, 'info');
    return deletedIds;
  };

  const updateRequestStatus = async (requestId: string, status: RequestStatus, note?: string) => {
    const current = requests.find((r) => r.id === requestId);
    const resp = await authorizedFetch(`/api/operator/sos/${encodeURIComponent(requestId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status,
        note: note?.trim(),
        expectedVersion: current?.version,
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      request?: SOSRequest;
      teams?: RescueTeam[];
      assessment?: CriticalQueueAssessment;
      error?: string;
    };
    if (!resp.ok || !data.request) {
      addToast(data.error || 'Unable to update SOS status.', 'error');
      void refreshRequests();
      void refreshCriticalQueue();
      return;
    }
    setRequests((prev) => prev.map((r) => (r.id === requestId ? data.request! : r)));
    if (Array.isArray(data.teams)) setTeams(data.teams);
    if (data.assessment) setCriticalAssessment(data.assessment);
    void refreshCriticalQueue();
    addToast(t.notifications.statusUpdated, 'success');
  };

  const updateRequestAISummary = async (requestId: string, summary: string) => {
    const resp = await authorizedFetch(`/api/operator/sos/${encodeURIComponent(requestId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aiSummary: summary }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      request?: SOSRequest;
      error?: string;
    };
    if (!resp.ok || !data.request) {
      addToast(data.error || 'Unable to save AI summary.', 'error');
      return;
    }
    setRequests((prev) => prev.map((r) => (r.id === requestId ? data.request! : r)));
  };

  const assignTeamToRequest = async (requestId: string, teamId: string) => {
    const team = teams.find((tm) => tm.id === teamId);
    const reqItem = requests.find((r) => r.id === requestId);
    if (!team || !reqItem) return;

    const nextStatus: RequestStatus =
      reqItem.status === 'Pending' || reqItem.status === 'Verified' ? 'Assigned' : reqItem.status;
    const dispatchNote = `Assigned ${team.name} (${team.id}) for rescue operation.`;

    const resp = await authorizedFetch(`/api/operator/sos/${encodeURIComponent(requestId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assignedTeamId: teamId,
        status: nextStatus,
        note: dispatchNote,
        expectedVersion: reqItem.version,
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      request?: SOSRequest;
      teams?: RescueTeam[];
      assessment?: CriticalQueueAssessment;
      error?: string;
    };
    if (!resp.ok || !data.request) {
      addToast(data.error || 'Unable to assign rescue team.', 'error');
      void refreshRequests();
      void refreshTeams();
      void refreshCriticalQueue();
      return;
    }
    setRequests((prev) => prev.map((r) => (r.id === requestId ? data.request! : r)));
    if (Array.isArray(data.teams)) setTeams(data.teams);
    if (data.assessment) setCriticalAssessment(data.assessment);
    void refreshCriticalQueue();
    addToast(t.notifications.teamAssigned, 'success');
  };

  const updateTeamAvailability = async (teamId: string, availability: TeamAvailability) => {
    const resp = await authorizedFetch(`/api/operator/teams/${encodeURIComponent(teamId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ availability }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      teams?: RescueTeam[];
      assessment?: CriticalQueueAssessment;
      error?: string;
    };
    if (!resp.ok) {
      addToast(data.error || 'Unable to update team availability.', 'error');
      return;
    }
    if (Array.isArray(data.teams)) setTeams(data.teams);
    if (data.assessment) setCriticalAssessment(data.assessment);
    void refreshRequests();
    void refreshCriticalQueue();
    addToast(t.notifications.teamAvailabilityUpdated, 'info');
  };

  const addRescueTeam = async (
    name: string,
    category: TeamCategory,
    baseZone: string,
    personnelCount: number,
    options?: {
      city?: string;
      serviceAreas?: string[];
      equipment?: string[];
      skills?: string[];
      canCrossFloodedAccess?: boolean;
    }
  ) => {
    const resp = await authorizedFetch('/api/operator/teams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, category, baseZone, personnelCount, ...(options || {}) }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      team?: RescueTeam;
      teams?: RescueTeam[];
      assessment?: CriticalQueueAssessment;
      error?: string;
    };
    if (!resp.ok || !data.team) {
      addToast(data.error || 'Unable to register rescue team.', 'error');
      throw new Error(data.error || 'Unable to register rescue team.');
    }
    if (Array.isArray(data.teams)) setTeams(data.teams);
    if (data.assessment) setCriticalAssessment(data.assessment);
    void refreshCriticalQueue();
    addToast(`${t.notifications.teamAdded} (${data.team.id})`, 'success');
  };

  const reassessCriticalQueue = async (): Promise<CriticalQueueAssessment | null> => {
    const resp = await authorizedFetch('/api/operator/critical-queue/reassess', {
      method: 'POST',
    });
    const data = (await resp.json().catch(() => ({}))) as {
      assessment?: CriticalQueueAssessment;
      requests?: SOSRequest[];
      teams?: RescueTeam[];
      auditLogs?: AuditLogEntry[];
      error?: string;
    };
    if (!resp.ok || !data.assessment) {
      addToast(data.error || 'Unable to reassess Critical queue.', 'error');
      return null;
    }
    setCriticalAssessment(data.assessment);
    if (Array.isArray(data.requests)) setRequests(data.requests);
    if (Array.isArray(data.teams)) setTeams(data.teams);
    if (Array.isArray(data.auditLogs)) setAuditLogs(data.auditLogs);
    addToast('Critical Emergency Queue reassessed.', 'info');
    return data.assessment;
  };

  const assignCriticalTeam = async (payload: {
    requestId: string;
    teamId: string;
    action?: 'approve' | 'hold_approval' | 'reassign' | 'resolve_tie';
    expectedTeamVersion?: number;
    expectedRequestVersion?: number;
    overrideSuitability?: boolean;
    note?: string;
  }): Promise<boolean> => {
    const resp = await authorizedFetch('/api/operator/critical-queue/assign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      assessment?: CriticalQueueAssessment;
      requests?: SOSRequest[];
      teams?: RescueTeam[];
      auditLogs?: AuditLogEntry[];
      error?: string;
    };
    if (!resp.ok) {
      addToast(data.error || 'Team assignment blocked.', 'error');
      void refreshRequests();
      void refreshTeams();
      void refreshCriticalQueue();
      return false;
    }
    if (data.assessment) setCriticalAssessment(data.assessment);
    if (Array.isArray(data.requests)) setRequests(data.requests);
    if (Array.isArray(data.teams)) setTeams(data.teams);
    if (Array.isArray(data.auditLogs)) setAuditLogs(data.auditLogs);
    addToast(
      payload.action === 'hold_approval'
        ? `Staged ${payload.teamId} for ${payload.requestId} — awaiting approval.`
        : `Team ${payload.teamId} dispatched to ${payload.requestId}.`,
      'success'
    );
    return true;
  };

  const escalateCriticalRequest = async (requestId: string, reason?: string): Promise<boolean> => {
    const resp = await authorizedFetch('/api/operator/critical-queue/escalate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestId, reason }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      assessment?: CriticalQueueAssessment;
      requests?: SOSRequest[];
      teams?: RescueTeam[];
      auditLogs?: AuditLogEntry[];
      error?: string;
    };
    if (!resp.ok) {
      addToast(data.error || 'Unable to escalate SOS request.', 'error');
      return false;
    }
    if (data.assessment) setCriticalAssessment(data.assessment);
    if (Array.isArray(data.requests)) setRequests(data.requests);
    if (Array.isArray(data.teams)) setTeams(data.teams);
    if (Array.isArray(data.auditLogs)) setAuditLogs(data.auditLogs);
    addToast(`Escalated ${requestId} to Incident Commander.`, 'info');
    return true;
  };

  const updatePriorityConfig = async (partial: Partial<PriorityEngineConfig>): Promise<void> => {
    const resp = await authorizedFetch('/api/operator/critical-queue/config', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(partial),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      config?: PriorityEngineConfig;
      assessment?: CriticalQueueAssessment;
      auditLogs?: AuditLogEntry[];
      error?: string;
    };
    if (!resp.ok || !data.config) {
      addToast(data.error || 'Unable to save prioritization rules.', 'error');
      return;
    }
    setPriorityConfig(data.config);
    if (data.assessment) setCriticalAssessment(data.assessment);
    if (Array.isArray(data.auditLogs)) setAuditLogs(data.auditLogs);
    addToast('Prioritization rules updated and queue reassessed.', 'success');
  };

  const addVoiceNote = async (
    note: Pick<
      VoiceNoteMessage,
      'requestId' | 'originalLanguage' | 'originalTranscript' | 'translations' | 'audioDataUrl'
    >
  ): Promise<VoiceNoteMessage> => {
    const savedReceipt = readStoredReceipts().find((r) => r.id === note.requestId);
    const resp = await authorizedFetch('/api/voice-notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...note,
        trackingToken: savedReceipt?.trackingToken,
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      voiceNote?: VoiceNoteMessage;
      error?: string;
    };
    if (!resp.ok || !data.voiceNote) {
      throw new Error(data.error || 'Unable to save voice note.');
    }
    setVoiceNotes((prev) => [data.voiceNote!, ...prev]);
    addToast(t.notifications.voiceNoteAdded, 'success');
    return data.voiceNote;
  };

  const updateVoiceNoteTranslation = async (
    noteId: string,
    lang: Language,
    translatedText: string
  ) => {
    const resp = await authorizedFetch(`/api/voice-notes/${encodeURIComponent(noteId)}/translate`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lang, translatedText }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      voiceNote?: VoiceNoteMessage;
      error?: string;
    };
    if (!resp.ok || !data.voiceNote) {
      addToast(data.error || 'Unable to save translation.', 'error');
      return;
    }
    setVoiceNotes((prev) => prev.map((vn) => (vn.id === noteId ? data.voiceNote! : vn)));
    addToast(t.notifications.translationReady, 'success');
  };

  return (
    <ReliefContext.Provider
      value={{
        language,
        setLanguage,
        t,
        authUser,
        isAuthChecking,
        hasOperatorAccount,
        refreshOperatorStatus,
        currentPage,
        navigate,
        authorizedFetch,
        loginOperator,
        setupInitialOperator,
        createOperatorAccount,
        logout,
        requests,
        deletedRequests,
        citizenReceipts,
        teams,
        voiceNotes,
        selectedTrackingId,
        setSelectedTrackingId,
        selectedIncidentId,
        setSelectedIncidentId,
        isLoadingRequests,
        refreshRequests,
        refreshTeams,
        refreshVoiceNotes,
        trackCitizenRequest,
        deleteSelectedRequests,
        restoreRequests,
        deleteDemoRequests,
        deviceLocation,
        setDeviceLocation,
        toasts,
        addToast,
        dismissToast,
        createSOSRequest,
        updateRequestStatus,
        updateRequestAISummary,
        assignTeamToRequest,
        updateTeamAvailability,
        addRescueTeam,
        criticalAssessment,
        auditLogs,
        priorityConfig,
        refreshCriticalQueue,
        reassessCriticalQueue,
        assignCriticalTeam,
        escalateCriticalRequest,
        updatePriorityConfig,
        addVoiceNote,
        updateVoiceNoteTranslation,
      }}
    >
      {children}
    </ReliefContext.Provider>
  );
}

export function useRelief() {
  const ctx = useContext(ReliefContext);
  if (!ctx) throw new Error('useRelief must be used inside ReliefProvider');
  return ctx;
}
