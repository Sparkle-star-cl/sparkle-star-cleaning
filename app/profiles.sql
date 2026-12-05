-- Apply after schema.sql. Server must enforce account roles and ownership.
CREATE TABLE customer_profiles (
 account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 first_name TEXT NOT NULL, last_name TEXT NOT NULL, phone TEXT,
 cleaning_address TEXT, property_details TEXT, cleaning_preferences TEXT,
 preferred_cleaner_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
 frequency TEXT CHECK(frequency IN ('weekly','fortnightly') OR frequency IS NULL)
);
CREATE TABLE cleaner_profiles (
 account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 first_name TEXT NOT NULL, last_name TEXT NOT NULL, phone TEXT,
 service_areas TEXT, experience TEXT,
 verification_status TEXT NOT NULL DEFAULT 'pending' CHECK(verification_status IN ('pending','verified','rejected')),
 hourly_rate_pence INTEGER CHECK(hourly_rate_pence>=0)
);
CREATE TABLE cleaner_availability (
 cleaner_id TEXT NOT NULL REFERENCES cleaner_profiles(account_id) ON DELETE CASCADE,
 weekday INTEGER NOT NULL CHECK(weekday BETWEEN 1 AND 6),
 start_minute INTEGER NOT NULL CHECK(start_minute>=510 AND start_minute%30=0),
 end_minute INTEGER NOT NULL CHECK(end_minute<=1230 AND end_minute%30=0 AND end_minute>start_minute),
 PRIMARY KEY(cleaner_id,weekday,start_minute)
);
-- Booking/payment/ratings history remains in existing tables.
-- No identity documents or bank/card details stored here.
-- Profile endpoints, consent, retention, deletion and role enforcement still required.
