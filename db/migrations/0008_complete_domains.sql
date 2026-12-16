ALTER TABLE invoices ADD COLUMN IF NOT EXISTS tip numeric(12,2) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS appointment_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  appointment_id uuid NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  from_status appointment_status,
  to_status appointment_status NOT NULL,
  changed_by uuid REFERENCES users(id),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS appt_status_history_appt_idx ON appointment_status_history(tenant_id, appointment_id, created_at);

CREATE TABLE IF NOT EXISTS refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  invoice_id uuid NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  payment_id uuid REFERENCES payments(id),
  idempotency_key varchar(160) NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  method varchar(30) NOT NULL CHECK (method IN ('cash','upi','card','bank_transfer','other')),
  reason text,
  status varchar(20) NOT NULL DEFAULT 'completed',
  refunded_by uuid REFERENCES users(id),
  refunded_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT refunds_tenant_idempotency_uq UNIQUE (tenant_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS refunds_invoice_idx ON refunds(tenant_id, invoice_id);

CREATE TABLE IF NOT EXISTS inventory_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid NOT NULL REFERENCES branches(id),
  product_id uuid NOT NULL REFERENCES inventory_products(id),
  purchase_item_id uuid REFERENCES purchase_items(id),
  batch_number varchar(80) NOT NULL,
  quantity_received numeric(12,3) NOT NULL CHECK (quantity_received > 0),
  quantity_remaining numeric(12,3) NOT NULL CHECK (quantity_remaining >= 0),
  unit_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  expires_at timestamptz,
  received_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS inventory_batches_fifo_idx ON inventory_batches(tenant_id, branch_id, product_id, received_at);

CREATE TABLE IF NOT EXISTS website_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
  published boolean NOT NULL DEFAULT true,
  tagline varchar(160),
  headline varchar(180),
  subheadline varchar(320),
  about_text text,
  primary_color varchar(20) NOT NULL DEFAULT '#d52d6b',
  accent_color varchar(20) NOT NULL DEFAULT '#311c2b',
  logo_url text,
  cover_image_url text,
  contact_phone varchar(40),
  contact_email varchar(320),
  instagram_url text,
  seo_title varchar(160),
  seo_description varchar(320),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS print_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid NOT NULL REFERENCES branches(id),
  name varchar(120) NOT NULL,
  printer_type varchar(20) NOT NULL CHECK (printer_type IN ('windows','network','usb')),
  connection_target varchar(240) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'offline',
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS print_devices_branch_idx ON print_devices(tenant_id, branch_id);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  user_id uuid REFERENCES users(id),
  title varchar(160) NOT NULL,
  message text NOT NULL,
  category varchar(40) NOT NULL DEFAULT 'system',
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_tenant_idx ON notifications(tenant_id, created_at);

CREATE TABLE IF NOT EXISTS subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  plan_id uuid NOT NULL REFERENCES plans(id),
  status tenant_status NOT NULL DEFAULT 'trial',
  current_period_start timestamptz NOT NULL DEFAULT now(),
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  external_ref varchar(160),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS subscriptions_tenant_idx ON subscriptions(tenant_id, created_at);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['appointment_status_history','refunds','inventory_batches','website_configs','print_devices','notifications','subscriptions']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', t||'_tenant_policy', t);
    EXECUTE format('CREATE POLICY %I ON %I USING (tenant_id = NULLIF(current_setting(''app.tenant_id'', true), '''')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting(''app.tenant_id'', true), '''')::uuid)', t||'_tenant_policy', t);
  END LOOP;
END $$;
