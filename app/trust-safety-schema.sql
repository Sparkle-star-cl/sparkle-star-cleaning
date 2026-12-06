CREATE TABLE IF NOT EXISTS safety_cases (
 id TEXT PRIMARY KEY, reporter_id TEXT NOT NULL REFERENCES accounts(id),
 subject_id TEXT NOT NULL REFERENCES accounts(id), booking_id TEXT REFERENCES bookings(id),
 category TEXT NOT NULL, description TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewing','resolved','dismissed')),
 created_at INTEGER NOT NULL, resolved_at INTEGER
);
CREATE TABLE IF NOT EXISTS account_restrictions (
 account_id TEXT PRIMARY KEY REFERENCES accounts(id),
 state TEXT NOT NULL CHECK(state IN ('suspended','banned')),
 reason TEXT NOT NULL, imposed_by TEXT NOT NULL REFERENCES accounts(id),
 imposed_at INTEGER NOT NULL, expires_at INTEGER
);
CREATE TABLE IF NOT EXISTS safety_actions (
 id TEXT PRIMARY KEY, case_id TEXT REFERENCES safety_cases(id),
 subject_id TEXT NOT NULL REFERENCES accounts(id), admin_id TEXT NOT NULL REFERENCES accounts(id),
 action TEXT NOT NULL CHECK(action IN ('warning','suspend','ban','reinstate','replacement_requested','cancellation_requested','deletion_review')),
 reason TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS blocked_connections (
 client_id TEXT NOT NULL REFERENCES accounts(id), cleaner_id TEXT NOT NULL REFERENCES accounts(id),
 created_by TEXT NOT NULL REFERENCES accounts(id), created_at INTEGER NOT NULL,
 PRIMARY KEY(client_id,cleaner_id)
);
