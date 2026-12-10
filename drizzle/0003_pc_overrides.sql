CREATE TABLE IF NOT EXISTS pc_overrides (
  source_id TEXT PRIMARY KEY,
  management_no TEXT NOT NULL UNIQUE,
  data_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
