-- 0009_marketplace.sql
-- Watch history, user taste preferences, and curated playlist marketplace.

CREATE TABLE IF NOT EXISTS watch_history (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  film_id TEXT NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  watched_at TEXT NOT NULL DEFAULT (datetime('now')),
  watch_pct REAL NOT NULL DEFAULT 0 CHECK (watch_pct >= 0 AND watch_pct <= 100),
  source TEXT NOT NULL DEFAULT 'browse' CHECK (source IN ('browse', 'recommendation', 'circle', 'watch_party'))
);

CREATE TABLE IF NOT EXISTS user_genre_preferences (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  genre_id TEXT NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
  weight REAL NOT NULL DEFAULT 1.0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, genre_id)
);

CREATE TABLE IF NOT EXISTS user_mood_preferences (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mood_id TEXT NOT NULL REFERENCES moods(id) ON DELETE CASCADE,
  weight REAL NOT NULL DEFAULT 1.0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, mood_id)
);

CREATE TABLE IF NOT EXISTS curated_playlists (
  id TEXT PRIMARY KEY,
  curator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  cover_r2_key TEXT,
  is_free INTEGER NOT NULL DEFAULT 1 CHECK (is_free IN (0, 1)),
  price_ngn INTEGER NOT NULL DEFAULT 0 CHECK (price_ngn >= 0),
  purchase_count INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 0 CHECK (is_published IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS playlist_films (
  playlist_id TEXT NOT NULL REFERENCES curated_playlists(id) ON DELETE CASCADE,
  film_id TEXT NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  added_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (playlist_id, film_id)
);

CREATE TABLE IF NOT EXISTS playlist_purchases (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  playlist_id TEXT NOT NULL REFERENCES curated_playlists(id) ON DELETE CASCADE,
  txn_id TEXT REFERENCES payment_transactions(id) ON DELETE SET NULL,
  purchased_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, playlist_id)
);

CREATE INDEX IF NOT EXISTS idx_watch_history_user_watched ON watch_history(user_id, watched_at DESC);
CREATE INDEX IF NOT EXISTS idx_watch_history_film_id ON watch_history(film_id);
CREATE INDEX IF NOT EXISTS idx_curated_playlists_curator_id ON curated_playlists(curator_id);
CREATE INDEX IF NOT EXISTS idx_curated_playlists_published ON curated_playlists(is_published, purchase_count DESC) WHERE is_published = 1;
CREATE INDEX IF NOT EXISTS idx_playlist_films_playlist_pos ON playlist_films(playlist_id, position);
CREATE INDEX IF NOT EXISTS idx_playlist_purchases_playlist_id ON playlist_purchases(playlist_id);
