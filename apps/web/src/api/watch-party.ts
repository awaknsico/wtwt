import { apiFetch } from './client';

export interface WatchPartyTrack {
  filmId: string;
  title: string;
  youtubeId: string;
  durationSeconds: number;
}

export interface WatchParty {
  id: string;
  code: string;
  title: string;
  hostId: string;
  isPublic: boolean;
  playlist: WatchPartyTrack[];
  currentTrackIndex: number;
  isPlaying: boolean;
  currentTime: number;
  viewerCount: number;
  createdAt: string;
}

export function createWatchParty(data: {
  title: string;
  filmId?: string;
  youtubeId?: string;
  isPublic?: boolean;
}): Promise<{ party: WatchParty }> {
  return apiFetch<{ party: WatchParty }>('/api/watch-parties', {
    method: 'POST',
    body: data,
  });
}

export function getWatchParty(id: string): Promise<{ party: WatchParty }> {
  return apiFetch<{ party: WatchParty }>(`/api/watch-parties/${encodeURIComponent(id)}`);
}

export function joinByCode(code: string): Promise<{ party: WatchParty }> {
  return apiFetch<{ party: WatchParty }>('/api/watch-parties/join', {
    method: 'POST',
    body: { code },
  });
}

export function getActiveParties(): Promise<{ parties: WatchParty[] }> {
  return apiFetch<{ parties: WatchParty[] }>('/api/watch-parties');
}

export function updatePlaylist(
  id: string,
  data: { playlist: WatchPartyTrack[] }
): Promise<{ party: WatchParty }> {
  return apiFetch<{ party: WatchParty }>(
    `/api/watch-parties/${encodeURIComponent(id)}/playlist`,
    {
      method: 'PUT',
      body: data,
    }
  );
}

export function endParty(id: string): Promise<void> {
  return apiFetch<void>(`/api/watch-parties/${encodeURIComponent(id)}/end`, {
    method: 'POST',
  });
}
