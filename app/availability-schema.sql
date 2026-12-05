CREATE TABLE IF NOT EXISTS cleaner_availability (
 cleaner_id TEXT NOT NULL REFERENCES accounts(id),
 weekday INTEGER NOT NULL CHECK(weekday BETWEEN 1 AND 6),
 start_minute INTEGER NOT NULL CHECK(start_minute BETWEEN 510 AND 1200 AND start_minute%30=0),
 end_minute INTEGER NOT NULL CHECK(end_minute BETWEEN 540 AND 1230 AND end_minute%30=0 AND end_minute>start_minute),
 PRIMARY KEY(cleaner_id,weekday,start_minute)
);
CREATE TABLE IF NOT EXISTS cleaner_time_off (
 id TEXT PRIMARY KEY, cleaner_id TEXT NOT NULL REFERENCES accounts(id),
 starts_at INTEGER NOT NULL, ends_at INTEGER NOT NULL CHECK(ends_at>starts_at)
);
CREATE TABLE IF NOT EXISTS regular_preferences (
 booking_id TEXT PRIMARY KEY REFERENCES bookings(id),
 customer_id TEXT NOT NULL REFERENCES accounts(id),
 decision TEXT NOT NULL CHECK(decision IN ('continue','later','decline')),
 frequency TEXT CHECK(frequency IN ('weekly','fortnightly')),
 preferred_cleaner_id TEXT REFERENCES accounts(id),
 duration_minutes INTEGER CHECK(duration_minutes BETWEEN 180 AND 600 AND duration_minutes%30=0),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(decision!='continue' OR (frequency IS NOT NULL AND duration_minutes IS NOT NULL))
);
