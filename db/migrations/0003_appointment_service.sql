ALTER TABLE appointments ADD COLUMN IF NOT EXISTS service_id uuid REFERENCES services(id);
CREATE INDEX IF NOT EXISTS appointments_service_idx ON appointments(service_id);
