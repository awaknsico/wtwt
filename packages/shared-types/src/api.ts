import type { FilmFormat, NollywoodEra, Provenance } from './film';

/**
 * Standard paginated API response envelope.
 */
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

/**
 * Standard API error payload.
 */
export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

/**
 * Query filter parameters for the film catalog endpoint.
 */
export interface CatalogFilters {
  format?: FilmFormat;
  genre?: string;
  mood?: string;
  provenance?: Provenance;
  country?: string;
  lang?: string;
  era?: NollywoodEra;
  q?: string;
  sort?: 'trending' | 'newest' | 'rating' | 'title';
  page?: number;
  limit?: number;
}
