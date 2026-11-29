import { apiFetch } from './client';
import type { User } from './auth';
import type { Film } from './catalog';

export interface WatchHistoryItem {
  id: string;
  film: Film;
  watchedAt: string;
  progressSeconds: number;
}

export function getProfile(): Promise<{ user: User }> {
  return apiFetch<{ user: User }>('/api/users/me');
}

export function updateProfile(data: {
  displayName?: string;
  bio?: string;
}): Promise<{ user: User }> {
  return apiFetch<{ user: User }>('/api/users/me', {
    method: 'PATCH',
    body: data,
  });
}

export function uploadAvatar(file: File): Promise<{ avatarUrl: string }> {
  const formData = new FormData();
  formData.append('avatar', file);
  return apiFetch<{ avatarUrl: string }>('/api/users/me/avatar', {
    method: 'POST',
    body: formData,
  });
}

export function getPublicProfile(id: string): Promise<{ user: User }> {
  return apiFetch<{ user: User }>(`/api/users/${encodeURIComponent(id)}`);
}

export function getWatchHistory(
  page = 1
): Promise<{ items: WatchHistoryItem[]; hasMore: boolean }> {
  return apiFetch<{ items: WatchHistoryItem[]; hasMore: boolean }>(
    `/api/users/me/history?page=${page}`
  );
}

export function updatePreferences(data: {
  language?: string;
  dataSaver?: boolean;
}): Promise<{ user: User }> {
  return apiFetch<{ user: User }>('/api/users/me/preferences', {
    method: 'PATCH',
    body: data,
  });
}
