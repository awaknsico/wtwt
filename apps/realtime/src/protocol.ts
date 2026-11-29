import type { PlaylistItem, WatchPartyState } from './types';

// ---------------------------------------------------------------------------
// Client -> Server Messages
// ---------------------------------------------------------------------------

export interface JoinClientMessage {
  type: 'join';
  userId: string;
  displayName: string;
  avatarUrl?: string | null;
}

export interface PlayClientMessage {
  type: 'play';
}

export interface PauseClientMessage {
  type: 'pause';
}

export interface SeekClientMessage {
  type: 'seek';
  timestampSecs: number;
}

export interface NextClientMessage {
  type: 'next';
}

export interface PreviousClientMessage {
  type: 'previous';
}

export interface GotoClientMessage {
  type: 'goto';
  index: number;
}

export interface ShuffleClientMessage {
  type: 'shuffle';
  enabled: boolean;
}

export interface LoopClientMessage {
  type: 'loop';
  enabled: boolean;
}

export interface AutoAdvanceClientMessage {
  type: 'auto_advance';
  enabled: boolean;
}

export interface SetIntermissionClientMessage {
  type: 'set_intermission';
  delaySecs: number;
}

export interface PlaylistAddClientMessage {
  type: 'playlist_add';
  filmId: string;
  youtubeVideoId: string;
  title: string;
  thumbnailUrl: string | null;
}

export interface PlaylistRemoveClientMessage {
  type: 'playlist_remove';
  index: number;
}

export interface PlaylistReorderClientMessage {
  type: 'playlist_reorder';
  fromIndex: number;
  toIndex: number;
}

export interface ChatClientMessage {
  type: 'chat';
  message: string;
}

export interface SyncRequestClientMessage {
  type: 'sync_request';
}

export interface HeartbeatClientMessage {
  type: 'heartbeat';
}

export type ClientMessage =
  | JoinClientMessage
  | PlayClientMessage
  | PauseClientMessage
  | SeekClientMessage
  | NextClientMessage
  | PreviousClientMessage
  | GotoClientMessage
  | ShuffleClientMessage
  | LoopClientMessage
  | AutoAdvanceClientMessage
  | SetIntermissionClientMessage
  | PlaylistAddClientMessage
  | PlaylistRemoveClientMessage
  | PlaylistReorderClientMessage
  | ChatClientMessage
  | SyncRequestClientMessage
  | HeartbeatClientMessage;

export type HostCommandMessage =
  | PlayClientMessage
  | PauseClientMessage
  | SeekClientMessage
  | NextClientMessage
  | PreviousClientMessage
  | GotoClientMessage
  | ShuffleClientMessage
  | LoopClientMessage
  | AutoAdvanceClientMessage
  | SetIntermissionClientMessage
  | PlaylistAddClientMessage
  | PlaylistRemoveClientMessage
  | PlaylistReorderClientMessage;

// ---------------------------------------------------------------------------
// Server -> Client Messages
// ---------------------------------------------------------------------------

export interface StateServerMessage {
  type: 'state';
  state: WatchPartyState;
}

export interface PlayServerMessage {
  type: 'play';
  timestampSecs: number;
  serverTimestamp: number;
}

export interface PauseServerMessage {
  type: 'pause';
  timestampSecs: number;
  serverTimestamp: number;
}

export interface SeekServerMessage {
  type: 'seek';
  timestampSecs: number;
  serverTimestamp: number;
}

export interface TrackChangeServerMessage {
  type: 'track_change';
  index: number;
  youtubeVideoId: string;
  serverTimestamp: number;
}

export interface SyncServerMessage {
  type: 'sync';
  timestampSecs: number;
  serverTimestamp: number;
  isPlaying: boolean;
}

export interface PlaylistUpdatedServerMessage {
  type: 'playlist_updated';
  playlist: PlaylistItem[];
}

export interface ChatServerMessage {
  type: 'chat';
  userId: string;
  displayName: string;
  message: string;
  videoTimestampSecs: number;
  sentAt: string;
}

export interface ViewerJoinedServerMessage {
  type: 'viewer_joined';
  userId: string;
  displayName: string;
  activeViewerCount: number;
}

export interface ViewerLeftServerMessage {
  type: 'viewer_left';
  userId: string;
  activeViewerCount: number;
}

export interface ErrorServerMessage {
  type: 'error';
  code: string;
  message: string;
}

export interface PartyEndedServerMessage {
  type: 'party_ended';
}

export type ServerMessage =
  | StateServerMessage
  | PlayServerMessage
  | PauseServerMessage
  | SeekServerMessage
  | TrackChangeServerMessage
  | SyncServerMessage
  | PlaylistUpdatedServerMessage
  | ChatServerMessage
  | ViewerJoinedServerMessage
  | ViewerLeftServerMessage
  | ErrorServerMessage
  | PartyEndedServerMessage;
