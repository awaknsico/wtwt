import React from 'react';
import type { Film } from '@/api/catalog';
import { FilmCard, FilmCardSkeleton } from './FilmCard';

export interface FilmGridProps {
  films: Film[];
  isLoading?: boolean;
  skeletonCount?: number;
  emptyMessage?: string;
}

export const FilmGrid: React.FC<FilmGridProps> = ({
  films,
  isLoading = false,
  skeletonCount = 8,
  emptyMessage = 'No films match your current filters.',
}) => {
  if (isLoading && films.length === 0) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {Array.from({ length: skeletonCount }).map((_, idx) => (
          <FilmCardSkeleton key={idx} />
        ))}
      </div>
    );
  }

  if (!isLoading && films.length === 0) {
    return (
      <div className="rounded-xl border border-wtwt-border bg-wtwt-surface p-10 text-center">
        <p className="text-sm text-wtwt-muted">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {films.map((film) => (
        <FilmCard key={film.id} film={film} />
      ))}
    </div>
  );
};
