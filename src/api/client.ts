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

export interface DatabaseBackupInfo {
  name: string;
  sizeBytes: number;
  createdAt: string;
}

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

  updateProfile(payload: {
    displayName?: string;
    iconType?: IconType;
    accentColor?: string;
    nameColor?: string | null;
    avatarBase64?: string | null;
    removeAvatar?: boolean;
  }): Promise<{ user: PublicUser }> {
    return apiRequest('/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  adminCreateUser(payload: {
    username: string;
    displayName: string;
    password: string;
    iconType: IconType;
    accentColor: string;
    nameColor?: string | null;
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

  async adminDownloadDatabase(): Promise<void> {
    const headers = new Headers();
    headers.set('X-Requested-With', 'XMLHttpRequest');
    if (inMemoryToken) {
      headers.set('Authorization', `Bearer ${inMemoryToken}`);
    }
    const res = await fetch('/api/admin/database/download', {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(
        typeof data?.error === 'string'
          ? data.error
          : `Не удалось скачать базу (${res.status})`,
      );
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sqlite.db';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },

  adminListBackups(): Promise<{ backups: DatabaseBackupInfo[] }> {
    return apiRequest('/admin/database/backups');
  },

  adminCreateBackup(): Promise<{ backup: DatabaseBackupInfo; backups: DatabaseBackupInfo[] }> {
    return apiRequest('/admin/database/backups', { method: 'POST' });
  },

  async adminDownloadBackup(name: string): Promise<void> {
    const headers = new Headers();
    headers.set('X-Requested-With', 'XMLHttpRequest');
    if (inMemoryToken) {
      headers.set('Authorization', `Bearer ${inMemoryToken}`);
    }
    const res = await fetch(`/api/admin/database/backups/${encodeURIComponent(name)}`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(
        typeof data?.error === 'string'
          ? data.error
          : `Не удалось скачать бэкап (${res.status})`,
      );
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },

  adminDeleteBackup(name: string): Promise<{ ok: boolean; backups: DatabaseBackupInfo[] }> {
    return apiRequest(`/admin/database/backups/${encodeURIComponent(name)}`, {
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
    comment?: string | null,
  ): Promise<{ ok: boolean }> {
    const payload: { score: number | null; userId?: string; comment?: string | null } = {
      score,
      userId,
    };
    if (comment !== undefined) {
      payload.comment = comment;
    }
    return apiRequest(`/media/${encodeURIComponent(mediaItemId)}/score`, {
      method: 'PUT',
      body: JSON.stringify(payload),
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
    initialComment?: string | null;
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

  lookupSequels(input: {
    externalId: string;
    title: string;
    originalTitle?: string | null;
    releaseYear?: number | null;
    posterUrl?: string | null;
    genres?: string[];
    isSeries?: boolean;
  }): Promise<{ sagaName: string | null; sagaParts: MetadataPartSuggestion[] }> {
    const params = new URLSearchParams({
      externalId: input.externalId,
      title: input.title,
    });
    if (input.originalTitle) params.set('originalTitle', input.originalTitle);
    if (input.releaseYear) params.set('releaseYear', String(input.releaseYear));
    if (input.posterUrl) params.set('posterUrl', input.posterUrl);
    if (input.genres && input.genres.length > 0) params.set('genres', input.genres.join(', '));
    if (input.isSeries) params.set('isSeries', '1');
    return apiRequest(`/metadata/sequels?${params.toString()}`);
  },
};
