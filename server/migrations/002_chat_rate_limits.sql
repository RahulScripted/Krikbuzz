-- Shared, atomic chat rate windows across API processes.
CREATE TABLE IF NOT EXISTS chat_rate_limits (
  user_id       uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  window_started timestamptz NOT NULL,
  message_count int NOT NULL CHECK (message_count >= 0)
);
