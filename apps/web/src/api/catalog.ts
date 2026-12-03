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

interface RawFilmResponse {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  director?: string | null;
  release_year?: number | null;
  origin_country?: string;
  duration_seconds?: number | null;
  format: string;
  nollywood_era?: string | null;
  genres?: string[];
  moods?: string[];
  languages?: string[];
  content_warnings?: string[];
  provenance?: string;
  youtube_video_id?: string | null;
  youtube_thumbnail?: string | null;
  custom_thumbnail_r2?: string | null;
  curator_rating?: number | null;
  avg_user_rating?: number;
  review_count?: number;
  is_editors_pick?: boolean;
  published_at?: string | null;
}

interface RawFilmListResponse {
  items: RawFilmResponse[];
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
}

interface RawFilmDetailResponse {
  film: RawFilmResponse;
  related?: RawFilmResponse[];
}

function mapFilm(raw: RawFilmResponse): Film {
  return {
    id: raw.id,
    slug: raw.slug,
    title: raw.title,
    synopsis: raw.description ?? '',
    director: raw.director ?? 'Unknown Director',
    releaseYear: raw.release_year ?? 2024,
    country: raw.origin_country ?? 'NG',
    language: raw.languages?.[0] ?? 'en',
    durationSeconds: raw.duration_seconds ?? 0,
    format: raw.format,
    era: raw.nollywood_era ?? undefined,
    genres: raw.genres ?? [],
    moods: raw.moods ?? [],
    contentWarnings: raw.content_warnings ?? [],
    provenance: raw.provenance,
    youtubeId: raw.youtube_video_id ?? '',
    thumbnailUrl: raw.custom_thumbnail_r2 ?? raw.youtube_thumbnail ?? undefined,
    curatorRating: raw.curator_rating ?? undefined,
    averageRating: raw.avg_user_rating ?? 0,
    reviewCount: raw.review_count ?? 0,
    isEditorsPick: Boolean(raw.is_editors_pick),
    createdAt: raw.published_at ?? new Date().toISOString(),
  };
}

function buildQuery(filters: CatalogFilters): string {
  const params = new URLSearchParams();
  if (filters.search) params.set('q', filters.search);
  if (filters.format) params.set('format', filters.format);
  if (filters.genre) params.set('genre', filters.genre);
  if (filters.mood) params.set('mood', filters.mood);
  if (filters.country) params.set('country', filters.country);
  if (filters.language) params.set('lang', filters.language);
  if (filters.era) params.set('era', filters.era);
  if (filters.page !== undefined) params.set('page', String(filters.page));
  if (filters.limit !== undefined) params.set('limit', String(filters.limit));

  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export async function getFilms(filters: CatalogFilters = {}): Promise<PaginatedFilms> {
  const res = await apiFetch<RawFilmListResponse>(`/api/catalog/${buildQuery(filters)}`);
  return {
    films: (res.items ?? []).map(mapFilm),
    total: res.total ?? 0,
    page: res.page ?? 1,
    hasMore: Boolean(res.has_more),
  };
}

export async function getFilm(slug: string): Promise<{ film: Film; related?: Film[] }> {
  const res = await apiFetch<RawFilmDetailResponse>(`/api/catalog/${encodeURIComponent(slug)}`);
  return {
    film: mapFilm(res.film),
    related: (res.related ?? []).map(mapFilm),
  };
}

export async function getTrending(): Promise<{ films: Film[] }> {
  const rows = await apiFetch<RawFilmResponse[]>('/api/catalog/trending');
  return { films: rows.map(mapFilm) };
}

export async function getNew(): Promise<{ films: Film[] }> {
  const rows = await apiFetch<RawFilmResponse[]>('/api/catalog/new');
  return { films: rows.map(mapFilm) };
}

export async function getEditorsPicks(): Promise<{ films: Film[] }> {
  const rows = await apiFetch<RawFilmResponse[]>('/api/catalog/editors-picks');
  return { films: rows.map(mapFilm) };
}

export async function getRecommended(): Promise<{ films: Film[] }> {
  const rows = await apiFetch<RawFilmResponse[]>('/api/catalog/recommended');
  return { films: rows.map(mapFilm) };
}
