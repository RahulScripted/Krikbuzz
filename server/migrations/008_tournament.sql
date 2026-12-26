CREATE TABLE IF NOT EXISTS tournament_fixtures (
  id integer PRIMARY KEY,
  stage text NOT NULL CHECK (stage IN ('group', 'semi', 'third', 'final')),
  group_id text CHECK (group_id IN ('A', 'B')),
  label text NOT NULL,
  team_a text,
  team_b text,
  home_runs integer,
  home_overs numeric(5,1),
  away_runs integer,
  away_overs numeric(5,1),
  winner text,
  status text NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'live', 'completed'))
);
