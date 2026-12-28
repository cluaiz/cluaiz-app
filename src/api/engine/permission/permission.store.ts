import { create } from 'zustand';
import { http, type Status, errorMessage } from '../../client';
import { permissionApi } from './permission.api';
import { nativeApi } from '../../app/native/native.api';
import { ApiError } from '../../client/errors';
import { useConnectionStore } from '../../../store/engine/useConnectionStore';
import type {
  PermissionSchema,
  PendingPermissionRequest,
} from './permission.types';

export interface PermissionState {
  permissions: PermissionSchema | null;
  lanIp: string | null;
  pendingRequests: PendingPermissionRequest[];
  status: Status;
  error: string | null;
  isAuthModalOpen: boolean;
  /** What waits for a working key: runs once the App is connected with one */
  afterConnect: (() => void) | null;

  // Actions
  fetchPermission: () => Promise<void>;
  updatePermission: (patch: Partial<PermissionSchema>) => Promise<void>;
  fetchPendingPermissions: () => Promise<void>;
  approvePermission: (requestId: string, feedback?: string, remember?: 'chat') => Promise<void>;
  rejectPermission: (requestId: string, feedback?: string) => Promise<void>;
  setAuthModalOpen: (open: boolean, afterConnect?: () => void) => void;
  reset: () => void;
}

export const usePermissionStore = create<PermissionState>((set, get) => {
  /** The last key the Engine refused while its login is on; a session token left by an earlier Engine start is one */
  let deadKey: string | null = null;
  let epoch = 0, permissionVersion = 0, pendingVersion = 0;
  const deciding = new Set<string>();
  const assertCurrent = (started: number) => {
    if (started !== epoch) throw new ApiError('Engine connection changed; refresh before continuing', 409, 'STALE_PERMISSION_REQUEST');
  };
  async function decide(requestId: string, approved: boolean, feedback?: string, remember?: 'chat') {
    if (deciding.has(requestId)) throw new ApiError('This approval is already being submitted', 409, 'APPROVAL_ACTION_PENDING');
    const started = epoch;
    deciding.add(requestId);
    ++pendingVersion;
    try {
      await (approved ? permissionApi.approvePermission({ request_id: requestId, feedback, remember }) : permissionApi.rejectPermission(requestId, feedback));
      assertCurrent(started);
      ++pendingVersion;
      set({ pendingRequests: get().pendingRequests.filter(request => request.id !== requestId), error: null });
    } catch (err) {
      if (started === epoch) set({ error: errorMessage(err) });
      throw err;
    } finally {
      if (started === epoch) deciding.delete(requestId);
    }
  }
  useConnectionStore.subscribe((current, previous) => {
    if (current.protocol !== previous.protocol || current.host !== previous.host || current.port !== previous.port) get().reset();
  });
  /** Whether the Engine answers a call without a key; undefined when it could not be asked */
  async function answersWithoutKey(): Promise<boolean | undefined> {
    try {
      await http.request('/v1/cep', { method: 'POST', skipAuth: true,
        body: { jsonrpc: '2.0', id: 1, method: 'users.me', params: {} } });
      return true;
    } catch (err) {
      return err instanceof ApiError && err.status === 401 ? false : undefined;
    }
  }
  // What to do after a 401, called by the shared HTTP client (AuthTokenSyncHandler)
  http.setAuthTokenSyncHandler(async () => {
    const started = epoch, refused = http.getToken();
    try {
      // The desktop App reads the session token of the Engine on this computer; it changes at every Engine start
      if (nativeApi.isDesktop() && http.isLocalEngine()) {
        const session = (await nativeApi.getSessionToken())?.trim();
        if (started !== epoch) return null;
        if (session && session !== refused && session !== deadKey) return session;
      }
    } catch {
      // Without a session token the checks below decide
    }
    if (refused) {
      const open = await answersWithoutKey();
      if (started !== epoch || http.getToken() !== refused) return null;
      if (open) return '';
      if (open === undefined) return null;
      // Not sent again: every wrong key counts, and too many lock this address out for a minute
      deadKey = refused;
      http.setToken(null);
    }
    if (started === epoch) set({ isAuthModalOpen: true });
    return null;
  });

  return {
    permissions: null,
    lanIp: null,
    pendingRequests: [],
    status: 'idle',
    error: null,
    isAuthModalOpen: false,
    afterConnect: null,

    setAuthModalOpen: (open, afterConnect) => set({ isAuthModalOpen: open, afterConnect: afterConnect ?? null }),

    fetchPermission: async () => {
      const started = epoch, version = ++permissionVersion;
      set({ status: 'pending', error: null });
      try {
        // 1. Seed token from native desktop session or permission.json before making the call
        if (nativeApi.isDesktop() && http.isLocalEngine() && !http.getToken()) {
          const sessionToken = await nativeApi.getSessionToken();
          assertCurrent(started);
          if (sessionToken && sessionToken.trim()) {
            http.setToken(sessionToken.trim());
          }
        }

        const res = await permissionApi.getPermission();
        if (started !== epoch || version !== permissionVersion) return;
        if (res && res.permission) {
          set({
            permissions: res.permission,
            lanIp: res.lan_ip || null,
            status: 'success',
            error: null,
            isAuthModalOpen: false,
          });
        } else {
          set({ status: 'success', error: null, isAuthModalOpen: false });
        }
      } catch (err) {
        if (started !== epoch || version !== permissionVersion) return;
        const msg = errorMessage(err);
        const isUnauthorized = err instanceof ApiError && err.status === 401;
        // Prompt the user with AuthTokenModal if authorization failed
        set({
          status: 'error',
          error: msg,
          isAuthModalOpen: isUnauthorized,
        });
      }
    },

    updatePermission: async (patch: Partial<PermissionSchema>) => {
      const started = epoch, version = ++permissionVersion;
      const previous = get().permissions;
      if (!previous) return;

      // Optimistic update
      const optimistic = { ...previous, ...patch };
      set({ permissions: optimistic });

      try {
        const res = await permissionApi.updatePermission(patch);
        if (started !== epoch || version !== permissionVersion) return;
        if (res.permission) {
          set({ permissions: res.permission, status: 'success', error: null });
        }
      } catch (err) {
        if (started !== epoch || version !== permissionVersion) return;
        // Rollback on failure
        set({ permissions: previous, status: 'error', error: errorMessage(err) });
      }
    },

    fetchPendingPermissions: async () => {
      const started = epoch, version = ++pendingVersion;
      try {
        const res = await permissionApi.getPendingPermissions();
        if (started === epoch && version === pendingVersion) set({ pendingRequests: res.pending, error: null });
      } catch (err) {
        if (started === epoch && version === pendingVersion) set({ error: errorMessage(err) });
      }
    },

    approvePermission: (requestId, feedback, remember) => decide(requestId, true, feedback, remember),
    rejectPermission: (requestId, feedback) => decide(requestId, false, feedback),

    reset: () => {
      ++epoch; ++permissionVersion; ++pendingVersion;
      deciding.clear();
      deadKey = null;
      set({
        permissions: null,
        lanIp: null,
        pendingRequests: [],
        status: 'idle',
        error: null,
        isAuthModalOpen: false,
        afterConnect: null,
      });
    },
  };
});

