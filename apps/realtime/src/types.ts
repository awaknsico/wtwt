export interface Env {
  WATCH_PARTY_ROOM: DurableObjectNamespace;
  DB: D1Database;
  SESSIONS: KVNamespace;
}

export interface ViewerInfo {
  userId: string;
  displayName: string;
  avatarUrl?: string | null;
}

export interface PlaylistItem {
  filmId: string;
  youtubeVideoId: string;
  title: string;
  thumbnailUrl: string | null;
}

export type WatchPartyStatus = 'lobby' | 'live' | 'ended';

export interface PartyState {
  partyId: string;
  hostId: string;
  status: WatchPartyStatus;
  playlist: PlaylistItem[];
  currentIndex: number;
  isPlaying: boolean;
  currentTimestampSecs: number;
  lastSyncAt: number;
  loopPlayback: boolean;
  isShuffled: boolean;
  autoAdvance: boolean;
  intermissionDelaySecs: number;
}

export interface WatchPartyState {
  partyId: string;
  hostId: string;
  status: WatchPartyStatus;
  playlist: PlaylistItem[];
  currentIndex: number;
  isPlaying: boolean;
  currentTimestampSecs: number;
  serverTimestamp: number;
  loopPlayback: boolean;
  isShuffled: boolean;
  autoAdvance: boolean;
  intermissionDelaySecs: number;
  viewers: ViewerInfo[];
  activeViewerCount: number;
}
