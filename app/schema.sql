PRAGMA foreign_keys=ON;
CREATE TABLE accounts (
 id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
 role TEXT NOT NULL CHECK(role IN ('customer','cleaner','admin')),
 approved INTEGER NOT NULL DEFAULT 0 CHECK(approved IN (0,1)),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE sessions (
 token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL
);
CREATE TABLE bookings (
 id TEXT PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES accounts(id),
 cleaner_id TEXT REFERENCES accounts(id), service TEXT NOT NULL,
 starts_at INTEGER NOT NULL, duration_minutes INTEGER NOT NULL CHECK(duration_minutes BETWEEN 180 AND 600 AND duration_minutes%30=0),
 status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','assigned','accepted','completed','cancelled')),
 customer_amount_pence INTEGER NOT NULL CHECK(customer_amount_pence>=0),
 cleaner_rate_pence INTEGER CHECK(cleaner_rate_pence>=0),
 checklist_completed INTEGER NOT NULL DEFAULT 0 CHECK(checklist_completed IN (0,1))
);
CREATE INDEX bookings_cleaner_time ON bookings(cleaner_id,starts_at);
CREATE TABLE payments (
 booking_id TEXT PRIMARY KEY REFERENCES bookings(id),
 stripe_session_id TEXT UNIQUE, amount_pence INTEGER NOT NULL CHECK(amount_pence>=0),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid')),
 paid_at TEXT
);
CREATE TABLE stripe_events (id TEXT PRIMARY KEY, received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE email_outbox (
 id TEXT PRIMARY KEY, booking_id TEXT NOT NULL REFERENCES bookings(id),
 kind TEXT NOT NULL CHECK(kind IN ('payment_request','payment_thanks')),
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','sending','sent')),
 attempts INTEGER NOT NULL DEFAULT 0, lease_until INTEGER, provider_id TEXT,
 UNIQUE(booking_id,kind)
);
CREATE TABLE messages (
 id TEXT PRIMARY KEY, booking_id TEXT NOT NULL REFERENCES bookings(id),
 sender_id TEXT NOT NULL REFERENCES accounts(id), body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 4000),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE ratings (
 booking_id TEXT NOT NULL REFERENCES bookings(id), author_id TEXT NOT NULL REFERENCES accounts(id),
 stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5), feedback TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(booking_id,author_id)
);
