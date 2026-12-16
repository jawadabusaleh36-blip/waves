CREATE TABLE IF NOT EXISTS waves_content (
  id integer PRIMARY KEY CHECK (id = 1),
  document jsonb NOT NULL,
  modified_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS waves_revisions (
  id text PRIMARY KEY,
  document jsonb NOT NULL,
  saved_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS waves_revisions_saved_at ON waves_revisions (saved_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS waves_settings (
  key text PRIMARY KEY,
  document jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS waves_imports (
  id text PRIMARY KEY
);
