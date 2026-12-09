-- Public gallery photographs the owner manages from the admin page. Separate from customer inspiration uploads (private, other bucket).
-- A photograph is public only when status = 'published'; the static site pulls published rows at build time.
CREATE TABLE gallery_items (
  id TEXT PRIMARY KEY CHECK (length(id) = 10 AND id LIKE 'g-%'),
  category TEXT NOT NULL CHECK (category IN ('floral', 'custom-theme', 'vintage')),
  alt TEXT NOT NULL CHECK (length(alt) BETWEEN 5 AND 300),
  status TEXT NOT NULL CHECK (status IN ('draft', 'published')),
  content_type TEXT NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;
