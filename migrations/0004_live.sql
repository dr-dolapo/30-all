-- LIVE scoring.
-- Umpires: players an admin has allowed to umpire LIVE matches. Admins can always umpire.
ALTER TABLE users ADD COLUMN is_umpire INTEGER NOT NULL DEFAULT 0;

-- One row per umpired match. The score is rebuilt from `points` (one letter per point: who won it),
-- so undo is dropping the last letter. When the umpire saves the result it becomes a confirmed match (match_id).
CREATE TABLE live_matches (
  id           TEXT PRIMARY KEY,
  umpire_id    TEXT NOT NULL REFERENCES users(id),
  court_id     TEXT NOT NULL REFERENCES courts(id),
  type         TEXT NOT NULL CHECK (type IN ('singles','doubles')),
  format       TEXT NOT NULL CHECK (format IN ('bo3','set6','set4','stb')),
  team_a       TEXT NOT NULL,                  -- JSON array of user ids
  team_b       TEXT NOT NULL,
  serve_order  TEXT NOT NULL,                  -- JSON array of user ids, in serving turn
  points       TEXT NOT NULL DEFAULT '',       -- e.g. "AABAB"
  breaks       TEXT NOT NULL DEFAULT '[]',     -- JSON [{kind,start,end}]
  status       TEXT NOT NULL DEFAULT 'live' CHECK (status IN ('live','finished','abandoned')),
  match_date   TEXT NOT NULL,                  -- YYYY-MM-DD (Lagos) when it started
  started_at   INTEGER NOT NULL,
  ended_at     INTEGER,
  updated_at   INTEGER NOT NULL,
  version      INTEGER NOT NULL DEFAULT 0,     -- goes up on every change; stops double taps applying twice
  match_id     TEXT REFERENCES matches(id)
);
CREATE INDEX idx_live_status ON live_matches(status, updated_at);
CREATE INDEX idx_live_umpire ON live_matches(umpire_id, status);
