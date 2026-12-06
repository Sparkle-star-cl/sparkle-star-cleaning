-- Apply as a separate migration after checking existing schema.
CREATE TABLE IF NOT EXISTS registration_profiles (
 account_id TEXT PRIMARY KEY REFERENCES accounts(id),
 first_name TEXT NOT NULL,
 last_name TEXT NOT NULL,
 phone TEXT NOT NULL,
 service_area TEXT NOT NULL,
 experience TEXT,
 biography TEXT,
 terms_version TEXT NOT NULL,
 privacy_version TEXT NOT NULL,
 accepted_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS identity_checks (
 account_id TEXT PRIMARY KEY REFERENCES accounts(id),
 provider_reference TEXT UNIQUE,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processing','verified','review_required','expired')),
 verified_at INTEGER,
 updated_at INTEGER NOT NULL,
 CHECK(status <> 'verified' OR (provider_reference IS NOT NULL AND verified_at IS NOT NULL))
);
-- No raw documents, document numbers, or biometric images stored here.
