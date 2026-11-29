-- 0002_catalog.sql
-- Film catalog, taxonomy tables, FTS5 search index, and junction tables.

CREATE TABLE IF NOT EXISTS genres (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS moods (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS languages (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  code TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS content_warnings (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS films (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  format TEXT NOT NULL CHECK (format IN ('short', 'feature', 'series', 'documentary')),
  provenance TEXT NOT NULL CHECK (provenance IN ('public_domain', 'licensed', 'uploader_claimed', 'creative_commons')),
  youtube_video_id TEXT,
  youtube_playlist_id TEXT,
  youtube_channel_id TEXT,
  youtube_title TEXT,
  youtube_thumbnail TEXT,
  custom_thumbnail_r2 TEXT,
  duration_seconds INTEGER CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  release_year INTEGER CHECK (release_year IS NULL OR (release_year >= 1900 AND release_year <= 2100)),
  origin_country TEXT NOT NULL DEFAULT 'NG',
  nollywood_era TEXT CHECK (nollywood_era IS NULL OR nollywood_era IN ('classic', 'golden_age', 'new_nollywood', 'contemporary')),
  director TEXT,
  cast_names TEXT,
  curator_rating REAL CHECK (curator_rating IS NULL OR (curator_rating >= 0.5 AND curator_rating <= 5.0)),
  avg_user_rating REAL NOT NULL DEFAULT 0 CHECK (avg_user_rating >= 0 AND avg_user_rating <= 5.0),
  review_count INTEGER NOT NULL DEFAULT 0,
  view_count INTEGER NOT NULL DEFAULT 0,
  trending_score REAL NOT NULL DEFAULT 0,
  is_editors_pick INTEGER NOT NULL DEFAULT 0 CHECK (is_editors_pick IN (0, 1)),
  is_published INTEGER NOT NULL DEFAULT 0 CHECK (is_published IN (0, 1)),
  published_at TEXT,
  submitted_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  approved_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE VIRTUAL TABLE IF NOT EXISTS films_fts USING fts5(
  title,
  description,
  director,
  cast_names,
  content='films',
  content_rowid='rowid'
);

CREATE TRIGGER IF NOT EXISTS films_fts_ai AFTER INSERT ON films BEGIN
  INSERT INTO films_fts(rowid, title, description, director, cast_names)
  VALUES (new.rowid, new.title, new.description, new.director, new.cast_names);
END;

CREATE TRIGGER IF NOT EXISTS films_fts_ad AFTER DELETE ON films BEGIN
  INSERT INTO films_fts(films_fts, rowid, title, description, director, cast_names)
  VALUES ('delete', old.rowid, old.title, old.description, old.director, old.cast_names);
END;

CREATE TRIGGER IF NOT EXISTS films_fts_au AFTER UPDATE ON films BEGIN
  INSERT INTO films_fts(films_fts, rowid, title, description, director, cast_names)
  VALUES ('delete', old.rowid, old.title, old.description, old.director, old.cast_names);
  INSERT INTO films_fts(rowid, title, description, director, cast_names)
  VALUES (new.rowid, new.title, new.description, new.director, new.cast_names);
END;

CREATE TABLE IF NOT EXISTS film_genres (
  film_id TEXT NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  genre_id TEXT NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
  PRIMARY KEY (film_id, genre_id)
);

CREATE TABLE IF NOT EXISTS film_moods (
  film_id TEXT NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  mood_id TEXT NOT NULL REFERENCES moods(id) ON DELETE CASCADE,
  PRIMARY KEY (film_id, mood_id)
);

CREATE TABLE IF NOT EXISTS film_languages (
  film_id TEXT NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  language_id TEXT NOT NULL REFERENCES languages(id) ON DELETE CASCADE,
  PRIMARY KEY (film_id, language_id)
);

CREATE TABLE IF NOT EXISTS film_content_warnings (
  film_id TEXT NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  warning_id TEXT NOT NULL REFERENCES content_warnings(id) ON DELETE CASCADE,
  PRIMARY KEY (film_id, warning_id)
);

CREATE INDEX IF NOT EXISTS idx_films_published_trending ON films(trending_score DESC) WHERE is_published = 1;
CREATE INDEX IF NOT EXISTS idx_films_published_at ON films(published_at DESC) WHERE is_published = 1;
CREATE INDEX IF NOT EXISTS idx_films_published_format ON films(format) WHERE is_published = 1;
CREATE INDEX IF NOT EXISTS idx_films_published_country ON films(origin_country) WHERE is_published = 1;
CREATE INDEX IF NOT EXISTS idx_films_published_editors_pick ON films(is_editors_pick) WHERE is_published = 1 AND is_editors_pick = 1;
CREATE INDEX IF NOT EXISTS idx_films_youtube_video_id ON films(youtube_video_id);
CREATE INDEX IF NOT EXISTS idx_films_submitted_by ON films(submitted_by);
CREATE INDEX IF NOT EXISTS idx_film_genres_genre_id ON film_genres(genre_id);
CREATE INDEX IF NOT EXISTS idx_film_moods_mood_id ON film_moods(mood_id);
CREATE INDEX IF NOT EXISTS idx_film_languages_language_id ON film_languages(language_id);
CREATE INDEX IF NOT EXISTS idx_film_content_warnings_warning_id ON film_content_warnings(warning_id);
