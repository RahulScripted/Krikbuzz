-- Archive completed tournament seasons so fans can browse Past Tournaments & Podiums forever.
CREATE TABLE IF NOT EXISTS past_tournaments (
  id             bigserial PRIMARY KEY,
  season_number  int NOT NULL,
  champion       text NOT NULL,
  runner_up      text NOT NULL,
  third_place    text,
  mvp_name       text,
  mvp_stat       text,
  group_a_json   jsonb NOT NULL DEFAULT '[]'::jsonb,
  group_b_json   jsonb NOT NULL DEFAULT '[]'::jsonb,
  fixtures_json  jsonb NOT NULL DEFAULT '[]'::jsonb,
  completed_at   timestamptz NOT NULL DEFAULT now()
);
