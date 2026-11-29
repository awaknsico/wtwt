/**
 * User account subscription tier.
 */
export type SubscriptionTier = 'free' | 'premium' | 'filmmaker';

/**
 * Full user record corresponding to the D1 `users` table.
 */
export interface User {
  id: string;
  email: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  country_code: string | null;
  preferred_lang: string;
  subscription_tier: SubscriptionTier;
  is_verified_filmmaker: boolean;
  is_admin: boolean;
  created_at: string;
  updated_at: string;
  last_active_at: string | null;
}

/**
 * Public-facing user profile subset safe for client display.
 */
export interface PublicUser {
  id: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  is_verified_filmmaker: boolean;
  country_code: string | null;
}

/**
 * User onboarding and personalization preferences.
 */
export interface UserPreferences {
  preferred_lang: string;
  genre_ids: string[];
  mood_ids: string[];
}
