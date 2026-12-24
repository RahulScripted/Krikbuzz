ALTER TABLE players
  ADD COLUMN IF NOT EXISTS batting_hand text NOT NULL DEFAULT 'right'
  CHECK (batting_hand IN ('right', 'left'));
