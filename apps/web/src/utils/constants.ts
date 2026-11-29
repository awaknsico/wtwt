export const API_BASE_URL = import.meta.env.VITE_API_URL || '';
export const WS_BASE_URL = import.meta.env.VITE_WS_URL || `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`;

export const MAX_FREE_CIRCLES = 3;

export const GENRES = [
  'Drama',
  'Comedy',
  'Thriller',
  'Sci-Fi',
  'Documentary',
  'Animation',
  'Romance',
  'Horror',
  'Experimental',
  'Music Film',
] as const;

export const MOODS = [
  'Tense',
  'Nostalgic',
  'Uplifting',
  'Dark',
  'Meditative',
  'Electric',
  'Bittersweet',
  'Satirical',
] as const;

export const FORMATS = [
  'Short Film',
  'Feature',
  'Web Series',
  'Docuseries',
  'Video Essay',
  'Music Video',
] as const;

export const COUNTRIES = [
  'Nigeria',
  'Ghana',
  'South Africa',
  'Kenya',
  'Senegal',
  'Egypt',
  'UK',
  'USA',
  'France',
  'Brazil',
] as const;

export const LANGUAGES = [
  'English',
  'Pidgin',
  'Yoruba',
  'Igbo',
  'Hausa',
  'French',
  'Twi',
  'Swahili',
  'Zulu',
  'Arabic',
] as const;

export const ERAS = [
  '2020s',
  '2010s',
  '2000s',
  '1990s',
  'Classic',
] as const;
