import { WatchPartyRoom } from './watch-party-room';
import type { Env } from './types';

export { WatchPartyRoom };

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // Route: /ws/watch-party/:id
    const match = url.pathname.match(/^\/ws\/watch-party\/([a-zA-Z0-9_-]+)$/);
    if (!match) {
      return new Response('Not found', { status: 404 });
    }

    const partyId = match[1];

    // Validate JWT from query param
    const token = url.searchParams.get('token');
    if (!token) {
      return new Response('Unauthorized', { status: 401 });
    }

    // TODO: Validate JWT token against SESSIONS KV or decode
    // For now, extract userId from token (will be properly implemented)

    // Get Durable Object stub
    const id = env.WATCH_PARTY_ROOM.idFromName(partyId);
    const stub = env.WATCH_PARTY_ROOM.get(id);

    // Forward to DO with user info in URL params
    const doUrl = new URL(request.url);
    doUrl.pathname = `/room/${partyId}/websocket`;
    // userId and displayName would be extracted from validated JWT
    doUrl.searchParams.set('partyId', partyId);

    return stub.fetch(new Request(doUrl.toString(), request));
  },
};
