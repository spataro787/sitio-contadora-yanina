ALTER TABLE clients
  ALTER COLUMN email DROP NOT NULL,
  ALTER COLUMN phone DROP NOT NULL,
  ADD COLUMN cuit TEXT;

ALTER TABLE clients
  DROP CONSTRAINT clients_email_not_blank,
  DROP CONSTRAINT clients_phone_not_blank,
  ADD CONSTRAINT clients_email_optional_not_blank
    CHECK (email IS NULL OR length(trim(email)) > 0),
  ADD CONSTRAINT clients_phone_optional_not_blank
    CHECK (phone IS NULL OR length(trim(phone)) > 0),
  ADD CONSTRAINT clients_cuit_format
    CHECK (cuit IS NULL OR cuit ~ '^[0-9]{11}$');

CREATE UNIQUE INDEX clients_cuit_unique
  ON clients (cuit)
  WHERE cuit IS NOT NULL;

CREATE TYPE tax_obligation_frequency AS ENUM ('monthly', 'annual');
CREATE TYPE tax_obligation_period_status AS ENUM ('pending', 'in_progress', 'presented');

CREATE TABLE tax_obligations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients (id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  frequency tax_obligation_frequency NOT NULL,
  fiscal_year_end_month SMALLINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT tax_obligations_name_not_blank CHECK (length(trim(name)) BETWEEN 1 AND 180),
  CONSTRAINT tax_obligations_year_end_month_consistent CHECK (
    (frequency = 'annual' AND (fiscal_year_end_month IS NULL OR fiscal_year_end_month BETWEEN 1 AND 12))
    OR (frequency = 'monthly' AND fiscal_year_end_month IS NULL)
  ),
  CONSTRAINT tax_obligations_id_frequency_unique UNIQUE (id, frequency)
);

CREATE UNIQUE INDEX tax_obligations_client_name_unique
  ON tax_obligations (client_id, lower(name));
CREATE INDEX tax_obligations_client_id_idx
  ON tax_obligations (client_id, lower(name));

CREATE TRIGGER tax_obligations_set_updated_at
  BEFORE UPDATE ON tax_obligations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE tax_obligation_periods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  obligation_id UUID NOT NULL,
  frequency tax_obligation_frequency NOT NULL,
  fiscal_year SMALLINT NOT NULL,
  fiscal_month SMALLINT,
  due_date DATE,
  presented_on DATE,
  status tax_obligation_period_status NOT NULL DEFAULT 'pending',
  observations TEXT NOT NULL DEFAULT '',
  created_by UUID NOT NULL REFERENCES admin_users (id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT tax_obligation_periods_obligation_frequency_fk
    FOREIGN KEY (obligation_id, frequency)
    REFERENCES tax_obligations (id, frequency) ON DELETE RESTRICT,
  CONSTRAINT tax_obligation_periods_year_range CHECK (fiscal_year BETWEEN 1900 AND 2200),
  CONSTRAINT tax_obligation_periods_frequency_consistent CHECK (
    (frequency = 'monthly' AND fiscal_month IS NOT NULL AND fiscal_month BETWEEN 1 AND 12)
    OR (frequency = 'annual' AND fiscal_month IS NULL)
  ),
  CONSTRAINT tax_obligation_periods_presentation_consistent CHECK (
    (status = 'presented' AND presented_on IS NOT NULL)
    OR (status <> 'presented' AND presented_on IS NULL)
  ),
  CONSTRAINT tax_obligation_periods_observations_length CHECK (length(observations) <= 5000)
);

CREATE UNIQUE INDEX tax_obligation_periods_monthly_unique
  ON tax_obligation_periods (obligation_id, fiscal_year, fiscal_month)
  WHERE fiscal_month IS NOT NULL;
CREATE UNIQUE INDEX tax_obligation_periods_annual_unique
  ON tax_obligation_periods (obligation_id, fiscal_year)
  WHERE fiscal_month IS NULL;
CREATE INDEX tax_obligation_periods_obligation_id_idx
  ON tax_obligation_periods (obligation_id, fiscal_year DESC, fiscal_month DESC);

CREATE TRIGGER tax_obligation_periods_set_updated_at
  BEFORE UPDATE ON tax_obligation_periods
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE tax_obligation_period_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id UUID NOT NULL REFERENCES tax_obligation_periods (id) ON DELETE RESTRICT,
  changed_by UUID NOT NULL REFERENCES admin_users (id) ON DELETE RESTRICT,
  previous_values JSONB NOT NULL,
  new_values JSONB NOT NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT tax_obligation_period_history_values_are_objects CHECK (
    jsonb_typeof(previous_values) = 'object'
    AND jsonb_typeof(new_values) = 'object'
  )
);

CREATE INDEX tax_obligation_period_history_period_changed_idx
  ON tax_obligation_period_history (period_id, changed_at DESC, id);
