CREATE TABLE IF NOT EXISTS price_versions (
 id TEXT PRIMARY KEY, service TEXT NOT NULL CHECK(service IN ('regular-intro','regular','one-off','deep','tenancy')),
 amount_pence INTEGER NOT NULL CHECK(amount_pence BETWEEN 1 AND 10000000),
 effective_at INTEGER NOT NULL, admin_id TEXT REFERENCES accounts(id),
 created_at INTEGER NOT NULL, UNIQUE(service,effective_at)
);
INSERT OR IGNORE INTO price_versions(id,service,amount_pence,effective_at,created_at) VALUES
 ('initial-intro','regular-intro',1500,0,0),('initial-regular','regular',1800,0,0),
 ('initial-oneoff','one-off',2300,0,0),('initial-deep','deep',2500,0,0),('initial-tenancy','tenancy',16000,0,0);
CREATE TABLE IF NOT EXISTS promotions (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, code TEXT UNIQUE COLLATE NOCASE,
 service TEXT NOT NULL CHECK(service IN ('all','regular','one-off','deep','tenancy')),
 kind TEXT NOT NULL CHECK(kind IN ('percent','fixed')),
 value INTEGER NOT NULL CHECK(value>0 AND (kind!='percent' OR value<=100)),
 starts_at INTEGER NOT NULL, ends_at INTEGER NOT NULL CHECK(ends_at>starts_at),
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 redemption_limit INTEGER CHECK(redemption_limit>0),
 admin_id TEXT NOT NULL REFERENCES accounts(id), created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS promotion_redemptions (
 booking_id TEXT PRIMARY KEY REFERENCES bookings(id), promotion_id TEXT NOT NULL REFERENCES promotions(id),
 discount_pence INTEGER NOT NULL CHECK(discount_pence>=0)
);
CREATE TABLE IF NOT EXISTS pricing_audit (
 id TEXT PRIMARY KEY, admin_id TEXT NOT NULL REFERENCES accounts(id), action TEXT NOT NULL,
 target_id TEXT NOT NULL, created_at INTEGER NOT NULL
);
