CREATE TABLE IF NOT EXISTS onboarding_sessions (token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id), expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS onboarding_expiry ON onboarding_sessions(expires_at);
