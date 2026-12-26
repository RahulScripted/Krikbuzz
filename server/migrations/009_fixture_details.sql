ALTER TABLE tournament_fixtures
  ADD COLUMN IF NOT EXISTS home_wickets integer,
  ADD COLUMN IF NOT EXISTS away_wickets integer,
  ADD COLUMN IF NOT EXISTS result_text text,
  ADD COLUMN IF NOT EXISTS mvp_name text,
  ADD COLUMN IF NOT EXISTS mvp_stat text,
  ADD COLUMN IF NOT EXISTS top_batter_name text,
  ADD COLUMN IF NOT EXISTS top_batter_stat text,
  ADD COLUMN IF NOT EXISTS top_bowler_name text,
  ADD COLUMN IF NOT EXISTS top_bowler_stat text,
  ADD COLUMN IF NOT EXISTS cycle integer;
