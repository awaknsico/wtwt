import { useEffect } from 'react';
import { useWatchPartyStore } from '@/store/watchPartyStore';

export function useWatchParty(partyId?: string) {
  const { partyState, messages, isConnected, connect, disconnect, send } =
    useWatchPartyStore();

  useEffect(() => {
    if (!partyId) return;
    connect(partyId);
    return () => {
      disconnect();
    };
  }, [partyId, connect, disconnect]);

  return {
    state: partyState,
    chat: messages,
    send,
    isConnected,
  };
}
