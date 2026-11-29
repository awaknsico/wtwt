import React, { useState } from 'react';
import { Play } from 'lucide-react';
import { useDataSaver } from '@/hooks/useDataSaver';
import { getYouTubeThumbnail } from '@/utils/youtube';

export interface YouTubeFacadeProps {
  videoId: string;
  title: string;
  thumbnailUrl?: string;
}

export const YouTubeFacade: React.FC<YouTubeFacadeProps> = ({
  videoId,
  title,
  thumbnailUrl,
}) => {
  const [loaded, setLoaded] = useState(false);
  const { dataSaver } = useDataSaver();

  if (loaded) {
    return (
      <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black">
        <iframe
          src={`https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 w-full h-full border-0"
        />
      </div>
    );
  }

  const thumb =
    thumbnailUrl || getYouTubeThumbnail(videoId, dataSaver ? 'mqdefault' : 'hqdefault');

  return (
    <button
      type="button"
      onClick={() => setLoaded(true)}
      aria-label={`Play ${title}`}
      className="relative w-full aspect-video rounded-xl overflow-hidden bg-wtwt-surface group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-wtwt-accent"
    >
      <img
        src={thumb}
        alt={title}
        loading="lazy"
        className="w-full h-full object-cover"
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/35 group-hover:bg-black/45 transition-colors">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-wtwt-accent text-wtwt-dark shadow-lg transition-transform group-hover:scale-105">
          <Play className="h-7 w-7 fill-current ml-0.5" />
        </div>
        {dataSaver && (
          <span className="mt-2 rounded bg-black/70 px-2 py-0.5 text-[11px] text-wtwt-text">
            Data Saver: tap to load video
          </span>
        )}
      </div>
    </button>
  );
};
