ALTER TABLE print_jobs ADD COLUMN IF NOT EXISTS last_error text;
CREATE INDEX IF NOT EXISTS print_jobs_branch_status_created_idx ON print_jobs(tenant_id, branch_id, status, created_at);
