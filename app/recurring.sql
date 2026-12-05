-- Apply after schema.sql and profiles.sql.
-- Recurrence uses London local calendar dates and times.
CREATE TABLE recurring_plans (
 id TEXT PRIMARY KEY,
 customer_id TEXT NOT NULL REFERENCES accounts(id),
 preferred_cleaner_id TEXT REFERENCES accounts(id),
 interval_weeks INTEGER NOT NULL CHECK(interval_weeks IN (1,2)),
 anchor_date TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','approved','paused','cancelled'))
);
CREATE TABLE recurring_visits (
 plan_id TEXT NOT NULL REFERENCES recurring_plans(id) ON DELETE CASCADE,
 weekday INTEGER NOT NULL CHECK(weekday BETWEEN 1 AND 6),
 start_minute INTEGER NOT NULL CHECK(start_minute>=510 AND start_minute%30=0),
 duration_minutes INTEGER NOT NULL CHECK(duration_minutes BETWEEN 180 AND 600 AND duration_minutes%30=0),
 CHECK(start_minute+duration_minutes<=1230),
 PRIMARY KEY(plan_id,weekday)
);
CREATE TABLE recurring_occurrences (
 plan_id TEXT NOT NULL REFERENCES recurring_plans(id),
 local_date TEXT NOT NULL,
 booking_id TEXT NOT NULL UNIQUE REFERENCES bookings(id),
 PRIMARY KEY(plan_id,local_date)
);
-- Server must enforce one visit for fortnightly plans, 1-6 for weekly plans,
-- customer ownership, business approval, cleaner acceptance and availability,
-- blocked dates, overlap checks, and London daylight saving conversion.
-- Recurring plans are authoritative; legacy profile frequency is not used for scheduling.
-- Charge each completed visit separately; introductory eligibility verified server-side.
