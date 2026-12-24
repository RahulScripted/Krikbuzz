CREATE TABLE IF NOT EXISTS team_votes (
  match_id   text NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  cycle      int NOT NULL,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       text NOT NULL CHECK (kind IN ('winner', 'favorite')),
  team       text NOT NULL CHECK (team IN ('A', 'B')),
  points     int,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (match_id, cycle, user_id, kind)
);
CREATE INDEX IF NOT EXISTS team_votes_results_idx ON team_votes (match_id, cycle, kind, team);
