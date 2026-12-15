-- Orders the owner counts by hand for a date (taken outside the admin, for example by phone or in person). Kept apart from recorded orders.
CREATE TABLE day_orders (
  date TEXT PRIMARY KEY CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  count INTEGER NOT NULL CHECK (count BETWEEN 1 AND 99),
  updated_at INTEGER NOT NULL,
  actor TEXT NOT NULL
) STRICT;
