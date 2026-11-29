/**
 * Format classification of a film or episodic work.
 */
export type FilmFormat = 'short' | 'feature' | 'series' | 'documentary';

/**
 * Rights and distribution provenance of a catalog entry.
 */
export type Provenance =
  | 'public_domain'
  | 'licensed'
  | 'uploader_claimed'
  | 'creative_commons';

/**
 * Historical era classification for Nollywood and African cinema.
 */
export type NollywoodEra =
  | 'classic'
  | 'golden_age'
  | 'new_nollywood'
  | 'contemporary';

/**
 * Film genre taxonomy entry.
 */
export interface Genre {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

/**
 * Film mood / vibe tag entry.
 */
export interface Mood {
  id: string;
  name: string;
  slug: string;
  color_hex: string | null;
}

/**
 * Spoken or subtitled language metadata.
 */
export interface Language {
  id: string;
  code: string;
  name: string;
  native_name: string | null;
}

/**
 * Content advisory / warning tag.
 */
export interface ContentWarning {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  severity: 'mild' | 'moderate' | 'strong';
}

/**
 * Full film catalog record.
 */
export interface Film {
  id: string;
  title: string;
  slug: string;
  synopsis: string | null;
  youtube_video_id: string;
  youtube_thumbnail: string | null;
  custom_thumbnail_r2: string | null;
  format: FilmFormat;
  provenance: Provenance;
  era: NollywoodEra | null;
  release_year: number | null;
  duration_seconds: number;
  origin_country: string;
  director: string | null;
  cast_members: string[];
  curator_rating: number | null;
  avg_user_rating: number;
  rating_count: number;
  view_count: number;
  is_featured: boolean;
  is_published: boolean;
  submitted_by: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Lightweight film summary for cards, search results, and lists.
 */
export interface FilmSummary {
  id: string;
  title: string;
  slug: string;
  youtube_video_id: string;
  youtube_thumbnail: string | null;
  custom_thumbnail_r2: string | null;
  format: FilmFormat;
  curator_rating: number | null;
  avg_user_rating: number;
  duration_seconds: number;
  origin_country: string;
  director: string | null;
}

/**
 * Detailed film record including resolved relational taxonomy arrays.
 */
export interface FilmDetail extends Film {
  genres: Genre[];
  moods: Mood[];
  languages: Language[];
  content_warnings: ContentWarning[];
}
