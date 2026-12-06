CREATE TABLE IF NOT EXISTS cleaner_pay_rates (
 cleaner_id TEXT PRIMARY KEY REFERENCES accounts(id),
 rate_pence INTEGER NOT NULL CHECK(rate_pence BETWEEN 1 AND 100000),
 updated_by TEXT NOT NULL REFERENCES accounts(id), updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS marketplace_requests (
 booking_id TEXT PRIMARY KEY REFERENCES bookings(id),
 mode TEXT NOT NULL CHECK(mode IN ('direct','board')),
 preferred_cleaner_id TEXT REFERENCES accounts(id),
 area TEXT NOT NULL CHECK(length(area) BETWEEN 1 AND 100),
 tasks TEXT NOT NULL CHECK(length(tasks) BETWEEN 1 AND 2000),
 state TEXT NOT NULL DEFAULT 'open' CHECK(state IN ('open','confirmed','withdrawn')),
 created_at INTEGER NOT NULL,
 CHECK((mode='direct' AND preferred_cleaner_id IS NOT NULL) OR (mode='board' AND preferred_cleaner_id IS NULL))
);
CREATE TABLE IF NOT EXISTS marketplace_applications (
 booking_id TEXT NOT NULL REFERENCES marketplace_requests(booking_id),
 cleaner_id TEXT NOT NULL REFERENCES accounts(id),
 rate_pence INTEGER NOT NULL CHECK(rate_pence BETWEEN 1 AND 100000),
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','selected','withdrawn','closed')),
 created_at INTEGER NOT NULL,
 PRIMARY KEY(booking_id,cleaner_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS marketplace_one_selected ON marketplace_applications(booking_id) WHERE state='selected';
CREATE INDEX IF NOT EXISTS marketplace_open ON marketplace_requests(state,mode);
