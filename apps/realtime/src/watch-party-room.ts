import { DurableObject } from 'cloudflare:workers';
import type { ClientMessage, HostCommandMessage, ServerMessage } from './protocol';
import type { Env, PartyState, PlaylistItem, ViewerInfo, WatchPartyState } from './types';

const STORAGE_KEY_STATE = 'partyState';
const SYNC_ALARM_INTERVAL_MS = 10_000;
const D1_PERSIST_INTERVAL_MS = 30_000;

interface D1WatchPartyRow {
  id: string;
  host_id: string;
  status: 'lobby' | 'live' | 'ended';
  current_index: number;
  is_playing: number;
  current_timestamp_secs: number;
  loop_playback: number;
  is_shuffled: number;
  auto_advance: number;
  intermission_delay_secs: number;
}

interface D1PlaylistRow {
  film_id: string;
  youtube_video_id: string | null;
  title: string;
  youtube_thumbnail: string | null;
  custom_thumbnail_r2: string | null;
}

export class WatchPartyRoom extends DurableObject<Env> {
  private state: PartyState | null = null;
  private viewers: Map<WebSocket, ViewerInfo> = new Map();
  private lastD1Persist: number = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.endsWith('/websocket')) {
      return new Response('Not found', { status: 404 });
    }

    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    const partyId = this.extractPartyId(url);
    if (!partyId) {
      return new Response('Missing partyId', { status: 400 });
    }

    const userId = url.searchParams.get('userId') ?? '';
    const displayName = url.searchParams.get('displayName') ?? 'Guest';
    const avatarUrl = url.searchParams.get('avatarUrl');

    if (!userId) {
      return new Response('Missing userId', { status: 400 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    const viewer: ViewerInfo = {
      userId,
      displayName,
      avatarUrl: avatarUrl || null,
    };

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(viewer);
    this.ensureViewersHydrated();
    this.viewers.set(server, viewer);

    if (!this.state) {
      await this.loadState(partyId);
    }

    if (!this.state) {
      this.sendToSocket(server, {
        type: 'error',
        code: 'PARTY_NOT_FOUND',
        message: 'Watch party not found',
      });
      server.close(1008, 'Watch party not found');
      this.viewers.delete(server);
      return new Response(null, { status: 101, webSocket: client });
    }

    if (this.state.status === 'ended') {
      this.sendToSocket(server, { type: 'party_ended' });
      server.close(1000, 'Watch party has ended');
      this.viewers.delete(server);
      return new Response(null, { status: 101, webSocket: client });
    }

    // Send full room state to the newly connected viewer
    this.sendToSocket(server, {
      type: 'state',
      state: this.getFullState(),
    });

    // Notify all other viewers
    this.broadcast(
      {
        type: 'viewer_joined',
        userId: viewer.userId,
        displayName: viewer.displayName,
        activeViewerCount: this.viewers.size,
      },
      server
    );

    if (this.state.isPlaying) {
      await this.scheduleSyncAlarm();
    }

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    this.ensureViewersHydrated();

    const viewer = this.getViewerForSocket(ws);
    if (!viewer) {
      this.sendToSocket(ws, {
        type: 'error',
        code: 'UNAUTHENTICATED',
        message: 'Viewer session not registered',
      });
      return;
    }

    if (typeof message !== 'string') {
      this.sendToSocket(ws, {
        type: 'error',
        code: 'INVALID_MESSAGE',
        message: 'Binary messages are not supported',
      });
      return;
    }

    let parsed: ClientMessage;
    try {
      parsed = JSON.parse(message) as ClientMessage;
    } catch {
      this.sendToSocket(ws, {
        type: 'error',
        code: 'INVALID_JSON',
        message: 'Malformed JSON payload',
      });
      return;
    }

    if (!parsed || typeof parsed.type !== 'string') {
      this.sendToSocket(ws, {
        type: 'error',
        code: 'INVALID_MESSAGE',
        message: 'Missing message type',
      });
      return;
    }

    if (!this.state) {
      this.state = (await this.ctx.storage.get<PartyState>(STORAGE_KEY_STATE)) ?? null;
    }

    if (!this.state) {
      this.sendToSocket(ws, {
        type: 'error',
        code: 'STATE_UNAVAILABLE',
        message: 'Room state is not initialized',
      });
      return;
    }

    switch (parsed.type) {
      case 'join': {
        const updatedViewer: ViewerInfo = {
          userId: parsed.userId || viewer.userId,
          displayName: parsed.displayName || viewer.displayName,
          avatarUrl: parsed.avatarUrl ?? viewer.avatarUrl ?? null,
        };
        ws.serializeAttachment(updatedViewer);
        this.viewers.set(ws, updatedViewer);
        this.sendToSocket(ws, {
          type: 'state',
          state: this.getFullState(),
        });
        break;
      }

      case 'play':
      case 'pause':
      case 'seek':
      case 'next':
      case 'previous':
      case 'goto':
      case 'shuffle':
      case 'loop':
      case 'auto_advance':
      case 'set_intermission':
      case 'playlist_add':
      case 'playlist_remove':
      case 'playlist_reorder': {
        if (viewer.userId !== this.state.hostId) {
          this.sendToSocket(ws, {
            type: 'error',
            code: 'FORBIDDEN',
            message: 'Only the watch party host can perform this action',
          });
          return;
        }
        await this.handleHostCommand(ws, parsed);
        break;
      }

      case 'chat': {
        const text = typeof parsed.message === 'string' ? parsed.message.trim() : '';
        if (!text) {
          return;
        }
        const videoTimestampSecs = this.getCurrentTimestamp();
        const sentAt = new Date().toISOString();

        this.broadcast({
          type: 'chat',
          userId: viewer.userId,
          displayName: viewer.displayName,
          message: text,
          videoTimestampSecs,
          sentAt,
        });

        this.ctx.waitUntil(this.persistChat(viewer, text, videoTimestampSecs));
        break;
      }

      case 'sync_request': {
        this.sendToSocket(ws, {
          type: 'state',
          state: this.getFullState(),
        });
        break;
      }

      case 'heartbeat': {
        // No-op: keeps WebSocket active
        break;
      }

      default: {
        this.sendToSocket(ws, {
          type: 'error',
          code: 'UNKNOWN_MESSAGE_TYPE',
          message: 'Unsupported message type',
        });
      }
    }
  }

  async webSocketClose(
    ws: WebSocket,
    _code: number,
    _reason: string,
    _wasClean: boolean
  ): Promise<void> {
    await this.handleDisconnect(ws);
  }

  async webSocketError(ws: WebSocket, _error: unknown): Promise<void> {
    await this.handleDisconnect(ws);
  }

  async alarm(): Promise<void> {
    this.ensureViewersHydrated();

    if (!this.state) {
      this.state = (await this.ctx.storage.get<PartyState>(STORAGE_KEY_STATE)) ?? null;
    }

    if (!this.state) {
      return;
    }

    const now = Date.now();

    if (this.state.isPlaying && this.viewers.size > 0) {
      this.broadcast({
        type: 'sync',
        timestampSecs: this.getCurrentTimestamp(),
        serverTimestamp: now,
        isPlaying: true,
      });
      await this.scheduleSyncAlarm();
    }

    if (now - this.lastD1Persist >= D1_PERSIST_INTERVAL_MS) {
      await this.persistToD1();
    }
  }

  private async handleDisconnect(ws: WebSocket): Promise<void> {
    this.ensureViewersHydrated();
    const viewer = this.getViewerForSocket(ws);
    this.viewers.delete(ws);

    try {
      ws.close();
    } catch {
      // Socket may already be closed
    }

    if (viewer) {
      this.broadcast({
        type: 'viewer_left',
        userId: viewer.userId,
        activeViewerCount: this.viewers.size,
      });
    }

    if (this.viewers.size === 0 && this.state) {
      if (this.state.isPlaying) {
        this.state.currentTimestampSecs = this.getCurrentTimestamp();
        this.state.lastSyncAt = Date.now();
        await this.saveState();
      }
      await this.persistToD1();
    }
  }

  private async handleHostCommand(ws: WebSocket, msg: HostCommandMessage): Promise<void> {
    if (!this.state) {
      return;
    }

    const now = Date.now();

    switch (msg.type) {
      case 'play': {
        this.state.isPlaying = true;
        this.state.status = 'live';
        this.state.lastSyncAt = now;
        await this.saveState();
        this.broadcast({
          type: 'play',
          timestampSecs: this.state.currentTimestampSecs,
          serverTimestamp: now,
        });
        await this.scheduleSyncAlarm();
        break;
      }

      case 'pause': {
        const currentTs = this.getCurrentTimestamp();
        this.state.currentTimestampSecs = currentTs;
        this.state.isPlaying = false;
        this.state.lastSyncAt = now;
        await this.saveState();
        this.broadcast({
          type: 'pause',
          timestampSecs: currentTs,
          serverTimestamp: now,
        });
        break;
      }

      case 'seek': {
        if (typeof msg.timestampSecs !== 'number' || Number.isNaN(msg.timestampSecs) || msg.timestampSecs < 0) {
          this.sendToSocket(ws, {
            type: 'error',
            code: 'INVALID_TIMESTAMP',
            message: 'Seek timestamp must be a non-negative number',
          });
          return;
        }
        this.state.currentTimestampSecs = msg.timestampSecs;
        this.state.lastSyncAt = now;
        await this.saveState();
        this.broadcast({
          type: 'seek',
          timestampSecs: msg.timestampSecs,
          serverTimestamp: now,
        });
        break;
      }

      case 'next': {
        if (this.state.playlist.length === 0) {
          return;
        }
        let nextIndex = this.state.currentIndex + 1;
        if (this.state.isShuffled && this.state.playlist.length > 1) {
          let randomIndex = this.state.currentIndex;
          while (randomIndex === this.state.currentIndex) {
            randomIndex = Math.floor(Math.random() * this.state.playlist.length);
          }
          nextIndex = randomIndex;
        } else if (nextIndex >= this.state.playlist.length) {
          if (!this.state.loopPlayback) {
            return;
          }
          nextIndex = 0;
        }
        await this.changeTrack(nextIndex, now);
        break;
      }

      case 'previous': {
        if (this.state.playlist.length === 0) {
          return;
        }
        let prevIndex = this.state.currentIndex - 1;
        if (prevIndex < 0) {
          prevIndex = this.state.loopPlayback ? this.state.playlist.length - 1 : 0;
        }
        await this.changeTrack(prevIndex, now);
        break;
      }

      case 'goto': {
        if (
          !Number.isInteger(msg.index) ||
          msg.index < 0 ||
          msg.index >= this.state.playlist.length
        ) {
          this.sendToSocket(ws, {
            type: 'error',
            code: 'INVALID_INDEX',
            message: 'Playlist index out of bounds',
          });
          return;
        }
        await this.changeTrack(msg.index, now);
        break;
      }

      case 'shuffle': {
        this.state.isShuffled = Boolean(msg.enabled);
        await this.saveState();
        this.broadcast({
          type: 'state',
          state: this.getFullState(),
        });
        break;
      }

      case 'loop': {
        this.state.loopPlayback = Boolean(msg.enabled);
        await this.saveState();
        this.broadcast({
          type: 'state',
          state: this.getFullState(),
        });
        break;
      }

      case 'auto_advance': {
        this.state.autoAdvance = Boolean(msg.enabled);
        await this.saveState();
        this.broadcast({
          type: 'state',
          state: this.getFullState(),
        });
        break;
      }

      case 'set_intermission': {
        if (typeof msg.delaySecs !== 'number' || Number.isNaN(msg.delaySecs) || msg.delaySecs < 0) {
          this.sendToSocket(ws, {
            type: 'error',
            code: 'INVALID_INTERMISSION',
            message: 'Intermission delay must be a non-negative number',
          });
          return;
        }
        this.state.intermissionDelaySecs = msg.delaySecs;
        await this.saveState();
        this.broadcast({
          type: 'state',
          state: this.getFullState(),
        });
        break;
      }

      case 'playlist_add': {
        const item: PlaylistItem = {
          filmId: msg.filmId,
          youtubeVideoId: msg.youtubeVideoId,
          title: msg.title,
          thumbnailUrl: msg.thumbnailUrl ?? null,
        };
        this.state.playlist.push(item);
        await this.saveState();
        this.broadcast({
          type: 'playlist_updated',
          playlist: this.state.playlist,
        });
        break;
      }

      case 'playlist_remove': {
        if (
          !Number.isInteger(msg.index) ||
          msg.index < 0 ||
          msg.index >= this.state.playlist.length
        ) {
          this.sendToSocket(ws, {
            type: 'error',
            code: 'INVALID_INDEX',
            message: 'Playlist index out of bounds',
          });
          return;
        }
        this.state.playlist.splice(msg.index, 1);
        if (this.state.playlist.length === 0) {
          this.state.currentIndex = 0;
          this.state.isPlaying = false;
          this.state.currentTimestampSecs = 0;
        } else if (msg.index < this.state.currentIndex) {
          this.state.currentIndex -= 1;
        } else if (this.state.currentIndex >= this.state.playlist.length) {
          this.state.currentIndex = this.state.playlist.length - 1;
        }
        await this.saveState();
        this.broadcast({
          type: 'playlist_updated',
          playlist: this.state.playlist,
        });
        break;
      }

      case 'playlist_reorder': {
        const len = this.state.playlist.length;
        if (
          !Number.isInteger(msg.fromIndex) ||
          !Number.isInteger(msg.toIndex) ||
          msg.fromIndex < 0 ||
          msg.fromIndex >= len ||
          msg.toIndex < 0 ||
          msg.toIndex >= len
        ) {
          this.sendToSocket(ws, {
            type: 'error',
            code: 'INVALID_INDEX',
            message: 'Playlist reorder indices out of bounds',
          });
          return;
        }
        const [moved] = this.state.playlist.splice(msg.fromIndex, 1);
        this.state.playlist.splice(msg.toIndex, 0, moved);

        if (this.state.currentIndex === msg.fromIndex) {
          this.state.currentIndex = msg.toIndex;
        } else if (
          msg.fromIndex < this.state.currentIndex &&
          msg.toIndex >= this.state.currentIndex
        ) {
          this.state.currentIndex -= 1;
        } else if (
          msg.fromIndex > this.state.currentIndex &&
          msg.toIndex <= this.state.currentIndex
        ) {
          this.state.currentIndex += 1;
        }

        await this.saveState();
        this.broadcast({
          type: 'playlist_updated',
          playlist: this.state.playlist,
        });
        break;
      }
    }
  }

  private async changeTrack(index: number, now: number): Promise<void> {
    if (!this.state) {
      return;
    }
    this.state.currentIndex = index;
    this.state.currentTimestampSecs = 0;
    this.state.lastSyncAt = now;
    await this.saveState();

    const item = this.state.playlist[index];
    this.broadcast({
      type: 'track_change',
      index,
      youtubeVideoId: item?.youtubeVideoId ?? '',
      serverTimestamp: now,
    });
  }

  private async loadState(partyId: string): Promise<void> {
    const stored = await this.ctx.storage.get<PartyState>(STORAGE_KEY_STATE);
    if (stored) {
      this.state = stored;
      return;
    }

    const partyRow = await this.env.DB.prepare(
      `SELECT id, host_id, status, current_index, is_playing, current_timestamp_secs,
              loop_playback, is_shuffled, auto_advance, intermission_delay_secs
       FROM watch_parties
       WHERE id = ?`
    )
      .bind(partyId)
      .first<D1WatchPartyRow>();

    if (!partyRow) {
      this.state = null;
      return;
    }

    const playlistResult = await this.env.DB.prepare(
      `SELECT wpi.film_id, f.youtube_video_id, f.title, f.youtube_thumbnail, f.custom_thumbnail_r2
       FROM wp_playlist_items wpi
       JOIN films f ON f.id = wpi.film_id
       WHERE wpi.watch_party_id = ?
       ORDER BY wpi.position ASC`
    )
      .bind(partyId)
      .all<D1PlaylistRow>();

    const playlist: PlaylistItem[] = (playlistResult.results ?? []).map((row) => ({
      filmId: row.film_id,
      youtubeVideoId: row.youtube_video_id ?? '',
      title: row.title,
      thumbnailUrl: row.custom_thumbnail_r2 ?? row.youtube_thumbnail ?? null,
    }));

    this.state = {
      partyId: partyRow.id,
      hostId: partyRow.host_id,
      status: partyRow.status,
      playlist,
      currentIndex: partyRow.current_index,
      isPlaying: partyRow.is_playing === 1,
      currentTimestampSecs: partyRow.current_timestamp_secs,
      lastSyncAt: Date.now(),
      loopPlayback: partyRow.loop_playback === 1,
      isShuffled: partyRow.is_shuffled === 1,
      autoAdvance: partyRow.auto_advance === 1,
      intermissionDelaySecs: partyRow.intermission_delay_secs,
    };

    await this.saveState();
  }

  private async saveState(): Promise<void> {
    if (!this.state) {
      return;
    }
    await this.ctx.storage.put(STORAGE_KEY_STATE, this.state);
  }

  private async persistToD1(): Promise<void> {
    if (!this.state) {
      return;
    }

    const timestampSecs = this.getCurrentTimestamp();
    await this.env.DB.prepare(
      `UPDATE watch_parties
       SET status = ?,
           current_index = ?,
           is_playing = ?,
           current_timestamp_secs = ?,
           loop_playback = ?,
           is_shuffled = ?,
           auto_advance = ?,
           intermission_delay_secs = ?,
           active_viewer_count = ?,
           updated_at = datetime('now')
       WHERE id = ?`
    )
      .bind(
        this.state.status,
        this.state.currentIndex,
        this.state.isPlaying ? 1 : 0,
        timestampSecs,
        this.state.loopPlayback ? 1 : 0,
        this.state.isShuffled ? 1 : 0,
        this.state.autoAdvance ? 1 : 0,
        this.state.intermissionDelaySecs,
        this.viewers.size,
        this.state.partyId
      )
      .run();

    this.lastD1Persist = Date.now();
  }

  private async persistChat(
    viewer: ViewerInfo,
    message: string,
    videoTimestampSecs: number
  ): Promise<void> {
    if (!this.state) {
      return;
    }

    await this.env.DB.prepare(
      `INSERT INTO wp_chat_messages (id, watch_party_id, sender_id, message, timestamp_secs, is_system)
       VALUES (?, ?, ?, ?, ?, 0)`
    )
      .bind(
        crypto.randomUUID(),
        this.state.partyId,
        viewer.userId,
        message,
        videoTimestampSecs
      )
      .run();
  }

  private getCurrentTimestamp(): number {
    if (!this.state) {
      return 0;
    }
    if (!this.state.isPlaying) {
      return this.state.currentTimestampSecs;
    }
    const elapsedSecs = Math.max(0, (Date.now() - this.state.lastSyncAt) / 1000);
    return this.state.currentTimestampSecs + elapsedSecs;
  }

  private getFullState(): WatchPartyState {
    if (!this.state) {
      throw new Error('Room state not loaded');
    }
    const now = Date.now();
    return {
      partyId: this.state.partyId,
      hostId: this.state.hostId,
      status: this.state.status,
      playlist: this.state.playlist,
      currentIndex: this.state.currentIndex,
      isPlaying: this.state.isPlaying,
      currentTimestampSecs: this.getCurrentTimestamp(),
      serverTimestamp: now,
      loopPlayback: this.state.loopPlayback,
      isShuffled: this.state.isShuffled,
      autoAdvance: this.state.autoAdvance,
      intermissionDelaySecs: this.state.intermissionDelaySecs,
      viewers: Array.from(this.viewers.values()),
      activeViewerCount: this.viewers.size,
    };
  }

  private broadcast(msg: ServerMessage, exclude?: WebSocket): void {
    const payload = JSON.stringify(msg);
    for (const ws of this.viewers.keys()) {
      if (ws === exclude) {
        continue;
      }
      try {
        ws.send(payload);
      } catch {
        // Stale socket will be cleaned up on close/error
      }
    }
  }

  private sendToSocket(ws: WebSocket, msg: ServerMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Ignore send failures on closed sockets
    }
  }

  private async scheduleSyncAlarm(): Promise<void> {
    await this.ctx.storage.setAlarm(Date.now() + SYNC_ALARM_INTERVAL_MS);
  }

  private ensureViewersHydrated(): void {
    if (this.viewers.size > 0) {
      return;
    }
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment() as ViewerInfo | null;
      if (attachment) {
        this.viewers.set(ws, attachment);
      }
    }
  }

  private getViewerForSocket(ws: WebSocket): ViewerInfo | undefined {
    const existing = this.viewers.get(ws);
    if (existing) {
      return existing;
    }
    const attachment = ws.deserializeAttachment() as ViewerInfo | null;
    if (attachment) {
      this.viewers.set(ws, attachment);
      return attachment;
    }
    return undefined;
  }

  private extractPartyId(url: URL): string | null {
    const paramId = url.searchParams.get('partyId');
    if (paramId) {
      return paramId;
    }
    const match = url.pathname.match(/\/room\/([^/]+)\/websocket$/);
    return match ? match[1] : null;
  }
}
