import { create } from 'zustand';
import { WS_BASE_URL } from '@/utils/constants';
import type { WatchPartyTrack } from '@/api/watch-party';

export interface WatchPartyViewer {
  id: string;
  displayName: string;
  avatarUrl?: string | null;
  isHost?: boolean;
}

export interface ChatMessage {
  id: string;
  userId: string;
  displayName: string;
  text: string;
  videoTimestamp: number;
  createdAt: string;
}

export interface PartySyncState {
  partyId: string | null;
  title: string;
  code: string;
  hostId: string | null;
  isPlaying: boolean;
  currentTime: number;
  updatedAt: number;
  currentTrackIndex: number;
  playlist: WatchPartyTrack[];
  shuffle: boolean;
  loop: boolean;
  viewers: WatchPartyViewer[];
}

export type OutgoingPartyMessage =
  | { type: 'play'; currentTime?: number }
  | { type: 'pause'; currentTime?: number }
  | { type: 'seek'; currentTime: number }
  | { type: 'track'; index: number }
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'shuffle'; enabled: boolean }
  | { type: 'loop'; enabled: boolean }
  | { type: 'chat'; text: string; videoTimestamp: number };

interface WatchPartyStore {
  partyState: PartySyncState;
  messages: ChatMessage[];
  isConnected: boolean;
  socket: WebSocket | null;
  connect: (partyId: string) => void;
  disconnect: () => void;
  send: (msg: OutgoingPartyMessage) => void;
  setPartyState: (partial: Partial<PartySyncState>) => void;
  addMessage: (message: ChatMessage) => void;
}

const defaultPartyState: PartySyncState = {
  partyId: null,
  title: '',
  code: '',
  hostId: null,
  isPlaying: false,
  currentTime: 0,
  updatedAt: Date.now(),
  currentTrackIndex: 0,
  playlist: [],
  shuffle: false,
  loop: false,
  viewers: [],
};

export const useWatchPartyStore = create<WatchPartyStore>((set, get) => ({
  partyState: defaultPartyState,
  messages: [],
  isConnected: false,
  socket: null,

  setPartyState: (partial) =>
    set((state) => ({
      partyState: { ...state.partyState, ...partial },
    })),

  addMessage: (message) =>
    set((state) => ({
      messages: [...state.messages.slice(-199), message],
    })),

  connect: (partyId) => {
    const existing = get().socket;
    if (existing) {
      existing.close();
    }

    const ws = new WebSocket(`${WS_BASE_URL}/ws/watch-party/${encodeURIComponent(partyId)}`);

    ws.onopen = () => {
      set({ isConnected: true, socket: ws });
    };

    ws.onclose = () => {
      set({ isConnected: false, socket: null });
    };

    ws.onerror = () => {
      set({ isConnected: false });
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data)) as {
          type: string;
          payload?: Record<string, unknown>;
        };

        switch (data.type) {
          case 'state':
          case 'sync': {
            const p = data.payload ?? {};
            set((state) => ({
              partyState: {
                ...state.partyState,
                ...(p as Partial<PartySyncState>),
                partyId,
                updatedAt: Date.now(),
              },
            }));
            break;
          }
          case 'chat': {
            const msg = data.payload as unknown as ChatMessage | undefined;
            if (msg && msg.text) {
              get().addMessage(msg);
            }
            break;
          }
          case 'viewers': {
            const viewers = (data.payload?.viewers as WatchPartyViewer[] | undefined) ?? [];
            set((state) => ({
              partyState: { ...state.partyState, viewers },
            }));
            break;
          }
          default:
            break;
        }
      } catch {
        // Ignore malformed websocket frames
      }
    };

    set({
      socket: ws,
      partyState: { ...defaultPartyState, partyId },
      messages: [],
    });
  },

  disconnect: () => {
    const ws = get().socket;
    if (ws) {
      ws.close();
    }
    set({
      socket: null,
      isConnected: false,
      partyState: defaultPartyState,
      messages: [],
    });
  },

  send: (msg) => {
    const ws = get().socket;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  },
}));
