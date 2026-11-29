-- seed.sql
-- Idempotent seed data for genres, moods, languages, subscription plans, and content warnings.

-- 10 Genres
INSERT OR IGNORE INTO genres (id, name, slug) VALUES
  ('genre_drama', 'Drama', 'drama'),
  ('genre_comedy', 'Comedy', 'comedy'),
  ('genre_thriller', 'Thriller', 'thriller'),
  ('genre_romance', 'Romance', 'romance'),
  ('genre_action', 'Action', 'action'),
  ('genre_horror', 'Horror', 'horror'),
  ('genre_sci_fi', 'Sci-Fi', 'sci-fi'),
  ('genre_animation', 'Animation', 'animation'),
  ('genre_experimental', 'Experimental', 'experimental'),
  ('genre_musical', 'Musical', 'musical');

-- 10 Moods
INSERT OR IGNORE INTO moods (id, name, slug) VALUES
  ('mood_inspiring', 'Inspiring', 'inspiring'),
  ('mood_thought_provoking', 'Thought-Provoking', 'thought-provoking'),
  ('mood_feel_good', 'Feel-Good', 'feel-good'),
  ('mood_intense', 'Intense', 'intense'),
  ('mood_nostalgic', 'Nostalgic', 'nostalgic'),
  ('mood_cultural', 'Cultural', 'cultural'),
  ('mood_social_commentary', 'Social Commentary', 'social-commentary'),
  ('mood_family_friendly', 'Family-Friendly', 'family-friendly'),
  ('mood_dark', 'Dark', 'dark'),
  ('mood_whimsical', 'Whimsical', 'whimsical');

-- 8 Languages
INSERT OR IGNORE INTO languages (id, name, code) VALUES
  ('lang_en', 'English', 'en'),
  ('lang_pcm', 'Nigerian Pidgin', 'pcm'),
  ('lang_yo', 'Yoruba', 'yo'),
  ('lang_ig', 'Igbo', 'ig'),
  ('lang_ha', 'Hausa', 'ha'),
  ('lang_fr', 'French', 'fr'),
  ('lang_sw', 'Swahili', 'sw'),
  ('lang_zu', 'Zulu', 'zu');

-- 5 Subscription Plans (amounts in kobo)
INSERT OR IGNORE INTO subscription_plans (id, name, tier, billing_period, amount_ngn, paystack_plan_code, is_active) VALUES
  ('plan_premium_weekly', 'Premium Weekly', 'premium', 'weekly', 50000, 'PLN_wtwt_premium_weekly', 1),
  ('plan_premium_monthly', 'Premium Monthly', 'premium', 'monthly', 150000, 'PLN_wtwt_premium_monthly', 1),
  ('plan_premium_annual', 'Premium Annual', 'premium', 'annual', 1500000, 'PLN_wtwt_premium_annual', 1),
  ('plan_filmmaker_monthly', 'Filmmaker Monthly', 'filmmaker', 'monthly', 300000, 'PLN_wtwt_filmmaker_monthly', 1),
  ('plan_filmmaker_annual', 'Filmmaker Annual', 'filmmaker', 'annual', 3000000, 'PLN_wtwt_filmmaker_annual', 1);

-- 6 Content Warnings
INSERT OR IGNORE INTO content_warnings (id, name, slug, description) VALUES
  ('cw_violence', 'Violence', 'violence', 'Depictions of physical violence or combat.'),
  ('cw_strong_language', 'Strong Language', 'strong_language', 'Frequent profanity or mature verbal expressions.'),
  ('cw_nudity', 'Nudity', 'nudity', 'Contains partial or full nudity.'),
  ('cw_drug_use', 'Drug Use', 'drug_use', 'Depictions of substance or alcohol abuse.'),
  ('cw_flashing_lights', 'Flashing Lights', 'flashing_lights', 'Rapidly flashing lights or strobing visual effects.'),
  ('cw_disturbing_content', 'Disturbing Content', 'disturbing_content', 'Themes or imagery that some viewers may find distressing.');
