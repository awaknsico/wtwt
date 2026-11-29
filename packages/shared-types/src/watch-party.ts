/**
 * Mode of a synchronized watch party room.
 */
export type WatchPartyType = 'standard' | 'premiere';

/**
 * Lifecycle status of a watch party room.
 */
export type WatchPartyStatus = 'lobby' | 'live' | 'ended';

/**
 * Film item queued in a watch party playlist.
 */
export interface PlaylistItem {
  filmId: string;
  youtubeVideoId: string;
  title: string;
  thumbnailUrl: string | null;
}

/**
 * Connected viewer summary in a watch party room.
 */
export interface ViewerInfo {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
}

/**
 * Authoritative room state synchronized over WebSockets.
 */
export interface WatchPartyState {
  partyId: string;
  hostId: string;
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

// ---------------------------------------------------------------------------
// Client -> Server WebSocket Messages
// ---------------------------------------------------------------------------

export interface JoinMessage {
  type: 'join';
  partyId: string;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface PlayMessage {
  type: 'play';
  timestampSecs?: number;
}

export interface PauseMessage {
  type: 'pause';
  timestampSecs?: number;
}

export interface SeekMessage {
  type: 'seek';
  timestampSecs: number;
}

export interface NextMessage {
  type: 'next';
}

export interface PreviousMessage {
  type: 'previous';
}

export interface GotoMessage {
  type: 'goto';
  index: number;
}

export interface ShuffleMessage {
  type: 'shuffle';
  enabled: boolean;
}

export interface LoopMessage {
  type: 'loop';
  enabled: boolean;
}

export interface AutoAdvanceMessage {
  type: 'auto_advance';
  enabled: boolean;
}

export interface SetIntermissionMessage {
  type: 'set_intermission';
  delaySecs: number;
}

export interface PlaylistAddMessage {
  type: 'playlist_add';
  item: PlaylistItem;
  index?: number;
}

export interface PlaylistRemoveMessage {
  type: 'playlist_remove';
  index: number;
}

export interface PlaylistReorderMessage {
  type: 'playlist_reorder';
  fromIndex: number;
  toIndex: number;
}

export interface ChatSendMessage {
  type: 'chat_send';
  content: string;
}

export interface SyncRequestMessage {
  type: 'sync_request';
}

export interface HeartbeatMessage {
  type: 'heartbeat';
  clientTimestamp: number;
}

/**
 * Discriminated union of all messages sent from client to watch party server.
 */
export type ClientMessage =
  | JoinMessage
  | PlayMessage
  | PauseMessage
  | SeekMessage
  | NextMessage
  | PreviousMessage
  | GotoMessage
  | ShuffleMessage
  | LoopMessage
  | AutoAdvanceMessage
  | SetIntermissionMessage
  | PlaylistAddMessage
  | PlaylistRemoveMessage
  | PlaylistReorderMessage
  | ChatSendMessage
  | SyncRequestMessage
  | HeartbeatMessage;

// ---------------------------------------------------------------------------
// Server -> Client WebSocket Messages
// ---------------------------------------------------------------------------

export interface StateMessage {
  type: 'state';
  state: WatchPartyState;
}

export interface PlayBroadcast {
  type: 'play';
  timestampSecs: number;
  serverTimestamp: number;
  actorId: string;
}

export interface PauseBroadcast {
  type: 'pause';
  timestampSecs: number;
  serverTimestamp: number;
  actorId: string;
}

export interface SeekBroadcast {
  type: 'seek';
  timestampSecs: number;
  serverTimestamp: number;
  actorId: string;
}

export interface TrackChangeBroadcast {
  type: 'track_change';
  currentIndex: number;
  item: PlaylistItem | null;
  isPlaying: boolean;
  timestampSecs: number;
  serverTimestamp: number;
}

export interface SyncBroadcast {
  type: 'sync';
  isPlaying: boolean;
  currentIndex: number;
  timestampSecs: number;
  serverTimestamp: number;
}

export interface PlaylistUpdatedMessage {
  type: 'playlist_updated';
  playlist: PlaylistItem[];
  currentIndex: number;
}

export interface ChatBroadcast {
  type: 'chat';
  messageId: string;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  content: string;
  sentAt: string;
}

export interface ViewerJoinedMessage {
  type: 'viewer_joined';
  viewer: ViewerInfo;
  activeViewerCount: number;
}

export interface ViewerLeftMessage {
  type: 'viewer_left';
  userId: string;
  activeViewerCount: number;
}

export interface ErrorMessage {
  type: 'error';
  code: string;
  message: string;
}

export interface PartyEndedMessage {
  type: 'party_ended';
  partyId: string;
  reason: string;
  endedAt: string;
}

/**
 * Discriminated union of all messages broadcast from watch party server to clients.
 */
export type ServerMessage =
  | StateMessage
  | PlayBroadcast
  | PauseBroadcast
  | SeekBroadcast
  | TrackChangeBroadcast
  | SyncBroadcast
  | PlaylistUpdatedMessage
  | ChatBroadcast
  | ViewerJoinedMessage
  | ViewerLeftMessage
  | ErrorMessage
  | PartyEndedMessage;
