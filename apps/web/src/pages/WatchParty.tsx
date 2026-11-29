import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Pause, Play, Share2, SkipBack, SkipForward } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWatchParty } from '@/hooks/useWatchParty';
import { PlayerSync } from '@/components/watch-party/PlayerSync';
import { ChatPanel } from '@/components/watch-party/ChatPanel';
import { ViewerList } from '@/components/watch-party/ViewerList';
import { Button } from '@/components/ui/Button';

export default function WatchParty() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const { state, chat, send, isConnected } = useWatchParty(id);
  const [localTime, setLocalTime] = useState(0);

  const isHost = Boolean(user && state.hostId === user.id);

  const handleShare = () => {
    const shareUrl = `https://wa.me/?text=${encodeURIComponent(
      `Join my WTWT Watch Party: ${window.location.href}`
    )}`;
    window.open(shareUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-wtwt-text">
            {state.title || 'Watch Party Room'}
          </h1>
          <p className="text-xs text-wtwt-muted">
            {isConnected ? 'Live synced' : 'Connecting to room...'}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={handleShare}>
          <Share2 className="h-4 w-4" />
          Invite via WhatsApp
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <PlayerSync partyState={state} onTimeUpdate={setLocalTime} />

          {isHost && (
            <div className="flex items-center justify-center gap-3 rounded-xl border border-wtwt-border bg-wtwt-surface p-3">
              <Button variant="ghost" size="sm" onClick={() => send({ type: 'prev' })}>
                <SkipBack className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                onClick={() =>
                  send({
                    type: state.isPlaying ? 'pause' : 'play',
                    currentTime: localTime,
                  })
                }
              >
                {state.isPlaying ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => send({ type: 'next' })}>
                <SkipForward className="h-4 w-4" />
              </Button>
            </div>
          )}

          <ViewerList viewers={state.viewers} />
        </div>

        <div className="lg:col-span-1">
          <ChatPanel
            messages={chat}
            disabled={!isConnected}
            onSend={(text) =>
              send({ type: 'chat', text, videoTimestamp: localTime })
            }
          />
        </div>
      </div>
    </div>
  );
}
