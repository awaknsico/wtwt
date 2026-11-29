-- 0006_watch_parties.sql
-- Watch parties, playlist items, and chat messages.

CREATE TABLE IF NOT EXISTS watch_parties (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  host_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'standard' CHECK (type IN ('standard', 'premiere')),
  status TEXT NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'live', 'ended')),
  max_viewers INTEGER NOT NULL DEFAULT 10 CHECK (max_viewers > 0),
  current_index INTEGER NOT NULL DEFAULT 0,
  is_playing INTEGER NOT NULL DEFAULT 0 CHECK (is_playing IN (0, 1)),
  current_timestamp_secs REAL NOT NULL DEFAULT 0,
  loop_playback INTEGER NOT NULL DEFAULT 0 CHECK (loop_playback IN (0, 1)),
  is_shuffled INTEGER NOT NULL DEFAULT 0 CHECK (is_shuffled IN (0, 1)),
  auto_advance INTEGER NOT NULL DEFAULT 1 CHECK (auto_advance IN (0, 1)),
  intermission_delay_secs INTEGER NOT NULL DEFAULT 5,
  active_viewer_count INTEGER NOT NULL DEFAULT 0,
  invite_code TEXT UNIQUE NOT NULL,
  circle_id TEXT REFERENCES circles(id) ON DELETE SET NULL,
  started_at TEXT,
  ended_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS wp_playlist_items (
  id TEXT PRIMARY KEY,
  watch_party_id TEXT NOT NULL REFERENCES watch_parties(id) ON DELETE CASCADE,
  film_id TEXT NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  added_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (watch_party_id, position)
);

CREATE TABLE IF NOT EXISTS wp_chat_messages (
  id TEXT PRIMARY KEY,
  watch_party_id TEXT NOT NULL REFERENCES watch_parties(id) ON DELETE CASCADE,
  sender_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  message TEXT NOT NULL,
  timestamp_secs REAL NOT NULL DEFAULT 0,
  is_system INTEGER NOT NULL DEFAULT 0 CHECK (is_system IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_watch_parties_host_id ON watch_parties(host_id);
CREATE INDEX IF NOT EXISTS idx_watch_parties_status ON watch_parties(status);
CREATE INDEX IF NOT EXISTS idx_watch_parties_circle_id ON watch_parties(circle_id);
CREATE INDEX IF NOT EXISTS idx_wp_playlist_items_party_pos ON wp_playlist_items(watch_party_id, position);
CREATE INDEX IF NOT EXISTS idx_wp_chat_messages_party_created ON wp_chat_messages(watch_party_id, created_at ASC);
