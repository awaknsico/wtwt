import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, Star } from 'lucide-react';
import type { Film } from '@/api/catalog';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDuration } from '@/utils/format';
import { getYouTubeThumbnail } from '@/utils/youtube';

export interface FilmCardProps {
  film: Film;
}

export const FilmCard: React.FC<FilmCardProps> = ({ film }) => {
  const thumb = film.thumbnailUrl || getYouTubeThumbnail(film.youtubeId, 'hqdefault');
  const rating = film.curatorRating ?? film.averageRating;

  return (
    <Link to={`/catalog/${encodeURIComponent(film.slug)}`} className="group block">
      <Card hoverable className="overflow-hidden h-full flex flex-col">
        <div className="relative aspect-video bg-wtwt-dark overflow-hidden">
          <img
            src={thumb}
            alt={film.title}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <div className="absolute top-2 left-2 flex items-center gap-1.5">
            <Badge variant="accent">{film.format}</Badge>
            {film.isEditorsPick && <Badge variant="green">Pick</Badge>}
          </div>
          <div className="absolute bottom-2 right-2 flex items-center gap-1 rounded bg-black/75 px-1.5 py-0.5 text-[11px] font-medium text-white">
            <Clock className="h-3 w-3" />
            <span>{formatDuration(film.durationSeconds)}</span>
          </div>
        </div>

        <div className="p-3 flex-1 flex flex-col justify-between gap-2">
          <div>
            <h3 className="font-semibold text-sm text-wtwt-text line-clamp-2 group-hover:text-wtwt-accent transition-colors">
              {film.title}
            </h3>
            <p className="text-xs text-wtwt-muted mt-0.5 truncate">
              {film.director} · {film.releaseYear}
            </p>
          </div>

          <div className="flex items-center justify-between text-xs text-wtwt-muted pt-1 border-t border-wtwt-border/60">
            <span className="truncate">{film.country}</span>
            {rating !== undefined && rating > 0 && (
              <span className="inline-flex items-center gap-1 font-medium text-wtwt-accent shrink-0">
                <Star className="h-3.5 w-3.5 fill-wtwt-accent" />
                {rating.toFixed(1)}
              </span>
            )}
          </div>
        </div>
      </Card>
    </Link>
  );
};

export const FilmCardSkeleton: React.FC = () => (
  <Card className="overflow-hidden">
    <Skeleton className="aspect-video w-full rounded-none" />
    <div className="p-3 space-y-2">
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-3 w-1/2" />
    </div>
  </Card>
);
