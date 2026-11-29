import { apiFetch } from './client';

export interface Film {
  id: string;
  slug: string;
  title: string;
  synopsis: string;
  director: string;
  releaseYear: number;
  country: string;
  language: string;
  durationSeconds: number;
  format: string;
  era?: string;
  genres: string[];
  moods: string[];
  contentWarnings?: string[];
  provenance?: string;
  youtubeId: string;
  thumbnailUrl?: string;
  curatorRating?: number;
  averageRating?: number;
  reviewCount?: number;
  isEditorsPick?: boolean;
  createdAt: string;
}

export interface CatalogFilters {
  search?: string;
  format?: string;
  genre?: string;
  mood?: string;
  country?: string;
  language?: string;
  era?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedFilms {
  films: Film[];
  total: number;
  page: number;
  hasMore: boolean;
}

function buildQuery(filters: CatalogFilters): string {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      params.set(key, String(value));
    }
  });
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function getFilms(filters: CatalogFilters = {}): Promise<PaginatedFilms> {
  return apiFetch<PaginatedFilms>(`/api/catalog${buildQuery(filters)}`);
}

export function getFilm(slug: string): Promise<{ film: Film; related?: Film[] }> {
  return apiFetch<{ film: Film; related?: Film[] }>(`/api/catalog/${encodeURIComponent(slug)}`);
}

export function getTrending(): Promise<{ films: Film[] }> {
  return apiFetch<{ films: Film[] }>('/api/catalog/trending');
}

export function getNew(): Promise<{ films: Film[] }> {
  return apiFetch<{ films: Film[] }>('/api/catalog/new');
}

export function getEditorsPicks(): Promise<{ films: Film[] }> {
  return apiFetch<{ films: Film[] }>('/api/catalog/editors-picks');
}

export function getRecommended(): Promise<{ films: Film[] }> {
  return apiFetch<{ films: Film[] }>('/api/catalog/recommended');
}
