-- Penalty runs and free hits.
ALTER TABLE balls DROP CONSTRAINT IF EXISTS balls_extras_type_check;
ALTER TABLE balls ADD CONSTRAINT balls_extras_type_check
  CHECK (extras_type IN ('wide', 'noball', 'bye', 'legbye', 'penalty'));
ALTER TABLE balls ADD COLUMN IF NOT EXISTS free_hit boolean NOT NULL DEFAULT false;
