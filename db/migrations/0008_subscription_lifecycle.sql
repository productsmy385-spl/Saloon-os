ALTER TABLE plans ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE plans ADD COLUMN IF NOT EXISTS price_yearly numeric(12,2) NOT NULL DEFAULT 0;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS trial_ends_at timestamptz;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS subscription_started_at timestamptz;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS current_period_end timestamptz;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;
CREATE INDEX IF NOT EXISTS tenants_subscription_status_idx ON tenants(status,current_period_end);
