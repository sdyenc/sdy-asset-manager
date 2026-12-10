CREATE TABLE IF NOT EXISTS registered_assets (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK(kind IN ('pc', 'vehicle')),
  management_no TEXT NOT NULL,
  data_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(kind, management_no)
);
