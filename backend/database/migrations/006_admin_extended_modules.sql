CREATE TABLE work_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  work_type TEXT NOT NULL DEFAULT '',
  responsible TEXT NOT NULL DEFAULT '',
  started_on DATE,
  due_on DATE,
  status TEXT NOT NULL DEFAULT 'pending',
  priority TEXT NOT NULL DEFAULT 'normal',
  observations TEXT NOT NULL DEFAULT '',
  created_by UUID NOT NULL REFERENCES admin_users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT work_items_title_not_blank CHECK (length(trim(title)) BETWEEN 1 AND 180),
  CONSTRAINT work_items_status_valid CHECK (status IN ('pending','in_progress','waiting','completed','cancelled')),
  CONSTRAINT work_items_priority_valid CHECK (priority IN ('low','normal','high','urgent'))
);

CREATE TABLE work_item_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_item_id UUID NOT NULL REFERENCES work_items(id) ON DELETE CASCADE,
  changed_by UUID NOT NULL REFERENCES admin_users(id) ON DELETE RESTRICT,
  previous_values JSONB NOT NULL,
  new_values JSONB NOT NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE tax_liquidations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  tax_type TEXT NOT NULL,
  period TEXT NOT NULL,
  jurisdiction TEXT,
  purchases NUMERIC(14,2),
  sales NUMERIC(14,2),
  fiscal_debit NUMERIC(14,2),
  fiscal_credit NUMERIC(14,2),
  advance_payment NUMERIC(14,2),
  taxable_base NUMERIC(14,2),
  balance NUMERIC(14,2),
  status TEXT NOT NULL DEFAULT 'draft',
  presented_on DATE,
  observations TEXT NOT NULL DEFAULT '',
  created_by UUID NOT NULL REFERENCES admin_users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT tax_liquidations_tax_valid CHECK (tax_type IN ('IVA','Ingresos Brutos')),
  CONSTRAINT tax_liquidations_status_valid CHECK (status IN ('draft','calculated','review','approved','presented','cancelled')),
  CONSTRAINT tax_liquidations_period_format CHECK (period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

CREATE UNIQUE INDEX tax_liquidations_unique
  ON tax_liquidations(client_id, tax_type, period, COALESCE(jurisdiction, ''));

CREATE TABLE payroll_employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employer_client_id UUID NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  employee_name TEXT NOT NULL,
  position TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  agreement TEXT NOT NULL DEFAULT '',
  start_date DATE,
  status TEXT NOT NULL DEFAULT 'active',
  observations TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT payroll_employee_status_valid CHECK (status IN ('active','inactive')),
  CONSTRAINT payroll_employee_name_not_blank CHECK (length(trim(employee_name)) BETWEEN 1 AND 180)
);

CREATE TABLE payroll_periods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES payroll_employees(id) ON DELETE RESTRICT,
  period TEXT NOT NULL,
  remuneration JSONB NOT NULL DEFAULT '{}',
  non_remuneration JSONB NOT NULL DEFAULT '{}',
  deductions JSONB NOT NULL DEFAULT '{}',
  gross_amount NUMERIC(14,2),
  net_amount NUMERIC(14,2),
  status TEXT NOT NULL DEFAULT 'draft',
  observations TEXT NOT NULL DEFAULT '',
  created_by UUID NOT NULL REFERENCES admin_users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT payroll_period_status_valid CHECK (status IN ('draft','calculated','pending_approval','approved','cancelled')),
  CONSTRAINT payroll_period_format CHECK (period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

CREATE UNIQUE INDEX payroll_period_unique ON payroll_periods(employee_id, period);

CREATE TABLE client_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  period TEXT,
  received_on DATE,
  status TEXT NOT NULL DEFAULT 'pending',
  storage_key TEXT,
  mime_type TEXT,
  size_bytes BIGINT,
  observations TEXT NOT NULL DEFAULT '',
  created_by UUID NOT NULL REFERENCES admin_users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT client_documents_title_not_blank CHECK (length(trim(title)) BETWEEN 1 AND 180),
  CONSTRAINT client_documents_status_valid CHECK (status IN ('pending','received','review','approved','rejected'))
);

CREATE TABLE fee_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  concept TEXT NOT NULL,
  movement_type TEXT NOT NULL,
  amount NUMERIC(14,2) NOT NULL,
  movement_on DATE NOT NULL,
  period TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  receipt_reference TEXT,
  observations TEXT NOT NULL DEFAULT '',
  created_by UUID NOT NULL REFERENCES admin_users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fee_movement_type_valid CHECK (movement_type IN ('charge','payment','credit','adjustment')),
  CONSTRAINT fee_movement_status_valid CHECK (status IN ('pending','paid','cancelled','partially_paid')),
  CONSTRAINT fee_movement_amount_valid CHECK (amount >= 0)
);

CREATE TABLE automation_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  trigger_type TEXT NOT NULL,
  action_type TEXT NOT NULL,
  frequency TEXT NOT NULL DEFAULT 'once',
  active BOOLEAN NOT NULL DEFAULT FALSE,
  configuration JSONB NOT NULL DEFAULT '{}',
  last_error TEXT,
  last_executed_at TIMESTAMPTZ,
  created_by UUID NOT NULL REFERENCES admin_users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT automation_rule_name_not_blank CHECK (length(trim(name)) BETWEEN 1 AND 180)
);

CREATE TABLE automation_executions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id UUID NOT NULL REFERENCES automation_rules(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  result JSONB NOT NULL DEFAULT '{}',
  error_message TEXT,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT automation_execution_status_valid CHECK (status IN ('success','error','skipped'))
);

CREATE TABLE assistant_interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  prompt TEXT NOT NULL,
  response TEXT,
  source_summary TEXT,
  provider TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT assistant_prompt_not_blank CHECK (length(trim(prompt)) BETWEEN 1 AND 5000)
);

CREATE TABLE system_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX work_items_client_status_idx ON work_items(client_id, status, due_on);
CREATE INDEX work_item_history_item_changed_idx ON work_item_history(work_item_id, changed_at DESC);
CREATE INDEX tax_liquidations_client_period_idx ON tax_liquidations(client_id, period DESC, tax_type);
CREATE INDEX payroll_employees_employer_status_idx ON payroll_employees(employer_client_id, status);
CREATE INDEX payroll_periods_employee_period_idx ON payroll_periods(employee_id, period DESC);
CREATE INDEX client_documents_client_status_idx ON client_documents(client_id, status, received_on);
CREATE INDEX fee_movements_client_period_idx ON fee_movements(client_id, period DESC, movement_on);
CREATE INDEX automation_rules_active_idx ON automation_rules(active, updated_at DESC);
CREATE INDEX automation_executions_rule_idx ON automation_executions(rule_id, executed_at DESC);
CREATE INDEX assistant_interactions_admin_created_idx ON assistant_interactions(admin_user_id, created_at DESC);

CREATE TRIGGER work_items_set_updated_at
  BEFORE UPDATE ON work_items FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER tax_liquidations_set_updated_at
  BEFORE UPDATE ON tax_liquidations FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER payroll_employees_set_updated_at
  BEFORE UPDATE ON payroll_employees FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER payroll_periods_set_updated_at
  BEFORE UPDATE ON payroll_periods FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER client_documents_set_updated_at
  BEFORE UPDATE ON client_documents FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER fee_movements_set_updated_at
  BEFORE UPDATE ON fee_movements FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER automation_rules_set_updated_at
  BEFORE UPDATE ON automation_rules FOR EACH ROW EXECUTE FUNCTION set_updated_at();
