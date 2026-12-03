CREATE TABLE database_metadata (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  version INTEGER NOT NULL
);

INSERT INTO database_metadata (id, version) VALUES (1, 0);

CREATE TABLE upc_items (
  id INTEGER PRIMARY KEY,
  barcode TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  brand TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT ''
);
