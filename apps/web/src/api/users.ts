import { apiFetch } from './client';
import type { User } from './auth';
import type { Film } from './catalog';

export interface WatchHistoryItem {
  id: string;
  film: Film;
  watchedAt: string;
  progressSeconds: number;
}

export function getProfile(): Promise<User> {
  return apiFetch<User>('/api/users/profile');
}

export function updateProfile(data: {
  displayName?: string;
  bio?: string;
}): Promise<User> {
  return apiFetch<User>('/api/users/profile', {
    method: 'PUT',
    body: {
      display_name: data.displayName,
      bio: data.bio,
    },
  });
}

export async function uploadAvatar(file: File): Promise<{ avatarUrl: string }> {
  const meta = await apiFetch<{ r2_key: string; public_url: string }>(
    `/api/users/avatar?filename=${encodeURIComponent(file.name)}`,
    { method: 'POST' }
  );
  await apiFetch<void>(`/api/users/avatar/upload/${meta.r2_key}`, {
    method: 'PUT',
    body: file,
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
  });
  return { avatarUrl: meta.public_url };
}

export function getPublicProfile(id: string): Promise<Partial<User>> {
  return apiFetch<Partial<User>>(`/api/users/${encodeURIComponent(id)}/public`);
}

export async function getWatchHistory(
  page = 1
): Promise<{ items: WatchHistoryItem[]; hasMore: boolean }> {
  const res = await apiFetch<{ items: WatchHistoryItem[]; limit: number }>(
    `/api/users/watch-history?page=${page}`
  );
  return {
    items: res.items ?? [],
    hasMore: (res.items?.length ?? 0) >= (res.limit ?? 20),
  };
}

export function updatePreferences(data: {
  language?: string;
}): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>('/api/users/preferences', {
    method: 'PUT',
    body: {
      preferred_lang: data.language,
    },
  });
}
