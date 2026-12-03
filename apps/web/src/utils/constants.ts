export const API_BASE_URL = import.meta.env.VITE_API_URL || '';
export const WS_BASE_URL =
  import.meta.env.VITE_WS_URL ||
  `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`;

export const MAX_FREE_CIRCLES = 3;

export interface FilterOption {
  label: string;
  value: string;
}

export const GENRES: readonly FilterOption[] = [
  { label: 'Drama', value: 'drama' },
  { label: 'Comedy', value: 'comedy' },
  { label: 'Thriller', value: 'thriller' },
  { label: 'Romance', value: 'romance' },
  { label: 'Action', value: 'action' },
  { label: 'Horror', value: 'horror' },
  { label: 'Sci-Fi', value: 'sci-fi' },
  { label: 'Animation', value: 'animation' },
  { label: 'Experimental', value: 'experimental' },
  { label: 'Musical', value: 'musical' },
];

export const MOODS: readonly FilterOption[] = [
  { label: 'Inspiring', value: 'inspiring' },
  { label: 'Thought-Provoking', value: 'thought-provoking' },
  { label: 'Feel-Good', value: 'feel-good' },
  { label: 'Intense', value: 'intense' },
  { label: 'Nostalgic', value: 'nostalgic' },
  { label: 'Cultural', value: 'cultural' },
  { label: 'Social Commentary', value: 'social-commentary' },
  { label: 'Family-Friendly', value: 'family-friendly' },
  { label: 'Dark', value: 'dark' },
  { label: 'Whimsical', value: 'whimsical' },
];

export const FORMATS: readonly FilterOption[] = [
  { label: 'Short Film', value: 'short' },
  { label: 'Feature', value: 'feature' },
  { label: 'Series', value: 'series' },
  { label: 'Documentary', value: 'documentary' },
];

export const COUNTRIES: readonly FilterOption[] = [
  { label: 'Nigeria', value: 'NG' },
  { label: 'Ghana', value: 'GH' },
  { label: 'South Africa', value: 'ZA' },
  { label: 'Kenya', value: 'KE' },
  { label: 'Senegal', value: 'SN' },
  { label: 'Egypt', value: 'EG' },
  { label: 'UK', value: 'GB' },
  { label: 'USA', value: 'US' },
  { label: 'France', value: 'FR' },
  { label: 'Brazil', value: 'BR' },
];

export const LANGUAGES: readonly FilterOption[] = [
  { label: 'English', value: 'en' },
  { label: 'Nigerian Pidgin', value: 'pcm' },
  { label: 'Yoruba', value: 'yo' },
  { label: 'Igbo', value: 'ig' },
  { label: 'Hausa', value: 'ha' },
  { label: 'French', value: 'fr' },
  { label: 'Swahili', value: 'sw' },
  { label: 'Zulu', value: 'zu' },
];

export const ERAS: readonly FilterOption[] = [
  { label: 'Contemporary', value: 'contemporary' },
  { label: 'New Nollywood', value: 'new_nollywood' },
  { label: 'Golden Age', value: 'golden_age' },
  { label: 'Classic', value: 'classic' },
];
