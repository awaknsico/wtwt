import React, { useEffect, useRef } from 'react';
import type { PartySyncState } from '@/store/watchPartyStore';

interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  loadVideoById: (videoId: string) => void;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement,
        opts: {
          videoId: string;
          playerVars?: Record<string, number | string>;
          events?: {
            onReady?: () => void;
          };
        }
      ) => YTPlayer;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

export interface PlayerSyncProps {
  partyState: PartySyncState;
  onTimeUpdate?: (seconds: number) => void;
}

export const PlayerSync: React.FC<PlayerSyncProps> = ({ partyState, onTimeUpdate }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const readyRef = useRef(false);
  const activeTrack = partyState.playlist[partyState.currentTrackIndex];
  const videoId = activeTrack?.youtubeId;

  useEffect(() => {
    if (!videoId || !containerRef.current) return;

    const initPlayer = () => {
      if (!containerRef.current || !window.YT?.Player) return;
      playerRef.current?.destroy();
      readyRef.current = false;

      playerRef.current = new window.YT.Player(containerRef.current, {
        videoId,
        playerVars: {
          autoplay: partyState.isPlaying ? 1 : 0,
          rel: 0,
          modestbranding: 1,
        },
        events: {
          onReady: () => {
            readyRef.current = true;
            if (partyState.currentTime > 0) {
              playerRef.current?.seekTo(partyState.currentTime, true);
            }
            if (partyState.isPlaying) {
              playerRef.current?.playVideo();
            }
          },
        },
      });
    };

    if (window.YT?.Player) {
      initPlayer();
    } else {
      const existingScript = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
      if (!existingScript) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.body.appendChild(tag);
      }
      window.onYouTubeIframeAPIReady = initPlayer;
    }

    return () => {
      playerRef.current?.destroy();
      playerRef.current = null;
      readyRef.current = false;
    };
  }, [videoId]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player || !readyRef.current) return;

    const localTime = player.getCurrentTime?.() ?? 0;
    const drift = Math.abs(partyState.currentTime - localTime);
    if (drift > 2.0) {
      player.seekTo(partyState.currentTime, true);
    }

    if (partyState.isPlaying) {
      player.playVideo();
    } else {
      player.pauseVideo();
    }
  }, [partyState.isPlaying, partyState.currentTime, partyState.updatedAt]);

  useEffect(() => {
    if (!onTimeUpdate) return;
    const interval = window.setInterval(() => {
      if (playerRef.current && readyRef.current) {
        onTimeUpdate(playerRef.current.getCurrentTime?.() ?? 0);
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [onTimeUpdate]);

  return (
    <div className="w-full aspect-video rounded-xl overflow-hidden bg-black border border-wtwt-border">
      {videoId ? (
        <div ref={containerRef} className="w-full h-full" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-sm text-wtwt-muted">
          No film queued in this Watch Party yet.
        </div>
      )}
    </div>
  );
};
