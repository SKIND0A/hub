import type {
  CategoryViewResponse,
  HubOverviewResponse,
  IconType,
  MediaCategory,
  MetadataLookupResult,
  MetadataPartSuggestion,
  PosterTheme,
  PublicUser,
} from '../types/media';

// Keep auth token strictly in JS memory (never localStorage/sessionStorage)
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(`/api${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string' ? data.error : `Ошибка запроса (${res.status})`,
    );
  }
  return data as T;
}

export const api = {
  getUsers(): Promise<{ users: PublicUser[] }> {
    return apiRequest('/users');
  },

  getMe(): Promise<{ user: PublicUser | null }> {
    return apiRequest('/auth/me');
  },

  async login(username: string, password: string): Promise<PublicUser> {
    const res = await apiRequest<{ user: PublicUser; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setAuthToken(res.token);
    return res.user;
  },

  async logout(): Promise<void> {
    await apiRequest('/auth/logout', { method: 'POST' });
    setAuthToken(null);
  },

  adminCreateUser(payload: {
    username: string;
    displayName: string;
    password: string;
    iconType: IconType;
    accentColor: string;
  }): Promise<{ user: PublicUser }> {
    return apiRequest('/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  adminSetPassword(userId: string, password: string): Promise<{ ok: boolean }> {
    return apiRequest(`/admin/users/${encodeURIComponent(userId)}/password`, {
      method: 'PUT',
      body: JSON.stringify({ password }),
    });
  },

  adminDeleteUser(userId: string): Promise<{ ok: boolean }> {
    return apiRequest(`/admin/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    });
  },

  getHubOverview(): Promise<HubOverviewResponse> {
    return apiRequest('/hub');
  },

  getCategoryView(category: MediaCategory): Promise<CategoryViewResponse> {
    return apiRequest(`/media?category=${encodeURIComponent(category)}`);
  },

  setScore(
    mediaItemId: string,
    score: number | null,
    userId?: string,
  ): Promise<{ ok: boolean }> {
    return apiRequest(`/media/${encodeURIComponent(mediaItemId)}/score`, {
      method: 'PUT',
      body: JSON.stringify({ score, userId }),
    });
  },

  createMedia(payload: {
    category: MediaCategory;
    title: string;
    originalTitle?: string | null;
    releaseYear?: number | null;
    genres: string;
    externalId?: string | null;
    externalUrl?: string | null;
    posterUrl?: string | null;
    posterTheme?: PosterTheme;
    initialScore?: number | null;
    addAsSaga?: boolean;
    sagaName?: string | null;
    sagaParts?: MetadataPartSuggestion[];
  }): Promise<{ createdId: string; isSaga: boolean }> {
    return apiRequest('/media', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteMedia(mediaItemId: string): Promise<{ ok: boolean }> {
    return apiRequest(`/media/${encodeURIComponent(mediaItemId)}`, {
      method: 'DELETE',
    });
  },

  lookupMetadata(
    q: string,
    category: MediaCategory,
  ): Promise<{ results: MetadataLookupResult[]; apiConfigured: boolean }> {
    const params = new URLSearchParams({ q, category });
    return apiRequest(`/metadata/lookup?${params.toString()}`);
  },
};
