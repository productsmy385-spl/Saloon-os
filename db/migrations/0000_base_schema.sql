DO $$ BEGIN CREATE TYPE tenant_status AS ENUM ('trial','active','past_due','suspended','cancelled'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE member_role AS ENUM ('owner','admin','manager','receptionist','stylist','accountant'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE appointment_status AS ENUM ('requested','confirmed','checked_in','in_service','completed','cancelled','no_show'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE print_status AS ENUM ('queued','claimed','printing','printed','failed','cancelled'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE payment_status AS ENUM ('pending','paid','partially_paid','refunded','void'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(40) NOT NULL UNIQUE,
  name varchar(100) NOT NULL,
  price_monthly numeric(12,2) NOT NULL DEFAULT 0,
  limits jsonb NOT NULL DEFAULT '{}'::jsonb,
  features jsonb NOT NULL DEFAULT '{}'::jsonb,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(180) NOT NULL,
  slug varchar(63) NOT NULL UNIQUE,
  status tenant_status NOT NULL DEFAULT 'trial',
  plan_id uuid REFERENCES plans(id),
  timezone varchar(80) NOT NULL DEFAULT 'Asia/Kolkata',
  currency varchar(3) NOT NULL DEFAULT 'INR',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  name varchar(150) NOT NULL,
  code varchar(30) NOT NULL,
  address jsonb,
  phone varchar(30),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS branches_tenant_code_uq ON branches(tenant_id, code);
CREATE INDEX IF NOT EXISTS branches_tenant_idx ON branches(tenant_id);

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(320) NOT NULL UNIQUE,
  full_name varchar(180) NOT NULL,
  password_hash text,
  platform_admin boolean NOT NULL DEFAULT false,
  disabled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  user_id uuid NOT NULL REFERENCES users(id),
  role member_role NOT NULL,
  permissions jsonb NOT NULL DEFAULT '[]'::jsonb,
  branch_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS membership_tenant_user_uq ON memberships(tenant_id, user_id);
CREATE INDEX IF NOT EXISTS membership_user_idx ON memberships(user_id);

CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid REFERENCES branches(id),
  full_name varchar(180) NOT NULL,
  phone varchar(30),
  email varchar(320),
  birthday timestamptz,
  preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  allergy_notes text,
  consent_marketing boolean NOT NULL DEFAULT false,
  consent_photos boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS customers_tenant_phone_idx ON customers(tenant_id, phone);
CREATE INDEX IF NOT EXISTS customers_tenant_name_idx ON customers(tenant_id, full_name);

CREATE TABLE IF NOT EXISTS services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  name varchar(150) NOT NULL,
  category varchar(100),
  duration_minutes integer NOT NULL,
  price numeric(12,2) NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS services_tenant_idx ON services(tenant_id);

CREATE TABLE IF NOT EXISTS appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid NOT NULL REFERENCES branches(id),
  customer_id uuid NOT NULL REFERENCES customers(id),
  stylist_id uuid REFERENCES users(id),
  status appointment_status NOT NULL DEFAULT 'requested',
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  source varchar(30) NOT NULL DEFAULT 'frontdesk',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS appointments_tenant_start_idx ON appointments(tenant_id, starts_at);
CREATE INDEX IF NOT EXISTS appointments_stylist_start_idx ON appointments(stylist_id, starts_at);

CREATE TABLE IF NOT EXISTS service_visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  customer_id uuid NOT NULL REFERENCES customers(id),
  branch_id uuid NOT NULL REFERENCES branches(id),
  stylist_id uuid REFERENCES users(id),
  appointment_id uuid REFERENCES appointments(id),
  visit_at timestamptz NOT NULL DEFAULT now(),
  haircut_style varchar(180),
  hair_length varchar(80),
  technique_notes text,
  colour_brand varchar(120),
  colour_shade varchar(120),
  colour_formula text,
  developer varchar(80),
  processing_minutes integer,
  products_used jsonb NOT NULL DEFAULT '[]'::jsonb,
  customer_feedback text,
  photo_keys jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS visits_customer_history_idx ON service_visits(tenant_id, customer_id, visit_at);

CREATE TABLE IF NOT EXISTS invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid NOT NULL REFERENCES branches(id),
  customer_id uuid REFERENCES customers(id),
  invoice_number varchar(40) NOT NULL,
  status payment_status NOT NULL DEFAULT 'pending',
  subtotal numeric(12,2) NOT NULL,
  discount numeric(12,2) NOT NULL DEFAULT 0,
  tax numeric(12,2) NOT NULL DEFAULT 0,
  total numeric(12,2) NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS invoice_tenant_number_uq ON invoices(tenant_id, invoice_number);
CREATE INDEX IF NOT EXISTS invoice_tenant_issued_idx ON invoices(tenant_id, issued_at);

CREATE TABLE IF NOT EXISTS print_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  branch_id uuid NOT NULL REFERENCES branches(id),
  idempotency_key varchar(160) NOT NULL,
  printer_id varchar(180),
  template_key varchar(80) NOT NULL,
  template_version integer NOT NULL DEFAULT 1,
  payload jsonb NOT NULL,
  status print_status NOT NULL DEFAULT 'queued',
  attempts integer NOT NULL DEFAULT 0,
  claimed_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS print_job_tenant_idempotency_uq ON print_jobs(tenant_id, idempotency_key);
CREATE INDEX IF NOT EXISTS print_job_queue_idx ON print_jobs(tenant_id, branch_id, status, created_at);

CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id),
  actor_user_id uuid REFERENCES users(id),
  action varchar(120) NOT NULL,
  entity_type varchar(100) NOT NULL,
  entity_id varchar(100),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address varchar(64),
  created_at timestamptz NOT NULL DEFAULT now()
);
