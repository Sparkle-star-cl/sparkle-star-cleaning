CREATE TABLE IF NOT EXISTS attendance_events (
 id TEXT PRIMARY KEY, booking_id TEXT NOT NULL REFERENCES bookings(id),
 cleaner_id TEXT NOT NULL REFERENCES accounts(id),
 kind TEXT NOT NULL CHECK(kind IN ('in','out')),
 recorded_at INTEGER NOT NULL, received_at INTEGER NOT NULL,
 source TEXT NOT NULL CHECK(source IN ('online','offline')),
 location_status TEXT NOT NULL DEFAULT 'unverified',
 UNIQUE(booking_id,kind)
);
CREATE TABLE IF NOT EXISTS attendance_corrections (
 id TEXT PRIMARY KEY, booking_id TEXT NOT NULL REFERENCES bookings(id),
 cleaner_id TEXT NOT NULL REFERENCES accounts(id),
 proposed_start INTEGER NOT NULL, proposed_end INTEGER NOT NULL,
 reason TEXT NOT NULL, created_at INTEGER NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','disputed')),
 decided_at INTEGER,
 CHECK(proposed_end>proposed_start)
);
CREATE UNIQUE INDEX IF NOT EXISTS attendance_pending ON attendance_corrections(booking_id) WHERE status='pending';
CREATE TABLE IF NOT EXISTS schedule_revisions (
 id TEXT PRIMARY KEY, booking_id TEXT NOT NULL REFERENCES bookings(id),
 proposed_start INTEGER NOT NULL, duration_minutes INTEGER NOT NULL CHECK(duration_minutes BETWEEN 180 AND 600 AND duration_minutes%30=0),
 proposed_by TEXT NOT NULL REFERENCES accounts(id),
 client_agreed INTEGER NOT NULL DEFAULT 0, cleaner_agreed INTEGER NOT NULL DEFAULT 0,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','applied','declined')),
 created_at INTEGER NOT NULL
);
