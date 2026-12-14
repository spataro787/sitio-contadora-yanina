
-- 007_tax_due_date_suggestions.sql
-- Sugerencias oficiales de vencimientos.
-- No modifica ni crea períodos fiscales definitivos.

CREATE TYPE tax_due_date_suggestion_status AS ENUM (
  'pending',
  'confirmed',
  'rejected',
  'superseded'
);

-- Permite garantizar que la obligación pertenece al cliente indicado.
ALTER TABLE tax_obligations
  ADD CONSTRAINT tax_obligations_id_client_unique
  UNIQUE (id, client_id);

CREATE TABLE tax_due_date_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  client_id UUID NOT NULL,
  obligation_id UUID NOT NULL,
  frequency tax_obligation_frequency NOT NULL,

  fiscal_year SMALLINT NOT NULL,
  fiscal_month SMALLINT,

  suggested_due_date DATE NOT NULL,

  source TEXT NOT NULL DEFAULT 'arca_official',
  source_url TEXT NOT NULL DEFAULT
    'https://www.arca.gob.ar/vencimientos/',
  source_record_key TEXT,
  source_data JSONB NOT NULL DEFAULT '{}',
  consulted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  status tax_due_date_suggestion_status NOT NULL DEFAULT 'pending',

  reviewed_by UUID REFERENCES admin_users(id) ON DELETE RESTRICT,
  reviewed_at TIMESTAMPTZ,
  review_notes TEXT NOT NULL DEFAULT '',

  confirmed_period_id UUID REFERENCES tax_obligation_periods(id)
    ON DELETE RESTRICT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT tax_due_date_suggestions_client_obligation_fk
    FOREIGN KEY (obligation_id, client_id)
    REFERENCES tax_obligations (id, client_id)
    ON DELETE RESTRICT,

  CONSTRAINT tax_due_date_suggestions_frequency_fk
    FOREIGN KEY (obligation_id, frequency)
    REFERENCES tax_obligations (id, frequency)
    ON DELETE RESTRICT,

  CONSTRAINT tax_due_date_suggestions_year_valid
    CHECK (fiscal_year BETWEEN 1900 AND 2200),

  CONSTRAINT tax_due_date_suggestions_period_valid
    CHECK (
      (frequency = 'monthly'
        AND fiscal_month IS NOT NULL
        AND fiscal_month BETWEEN 1 AND 12)
      OR
      (frequency = 'annual' AND fiscal_month IS NULL)
    ),

  CONSTRAINT tax_due_date_suggestions_source_valid
    CHECK (source = 'arca_official'),

  CONSTRAINT tax_due_date_suggestions_source_url_valid
    CHECK (length(trim(source_url)) > 0),

  CONSTRAINT tax_due_date_suggestions_source_data_object
    CHECK (jsonb_typeof(source_data) = 'object'),

  CONSTRAINT tax_due_date_suggestions_review_notes_length
    CHECK (length(review_notes) <= 5000),

  CONSTRAINT tax_due_date_suggestions_review_consistent
    CHECK (
      (
        status IN ('pending', 'superseded')
        AND reviewed_by IS NULL
        AND reviewed_at IS NULL
        AND confirmed_period_id IS NULL
      )
      OR
      (
        status = 'confirmed'
        AND reviewed_by IS NOT NULL
        AND reviewed_at IS NOT NULL
        AND confirmed_period_id IS NOT NULL
      )
      OR
      (
        status = 'rejected'
        AND reviewed_by IS NOT NULL
        AND reviewed_at IS NOT NULL
        AND confirmed_period_id IS NULL
      )
    )
);

-- Evita insertar repetidamente la misma sugerencia.
-- Si ARCA cambia la fecha, se conserva la sugerencia anterior
-- y se registra una nueva.
CREATE UNIQUE INDEX tax_due_date_suggestions_dedup_idx
  ON tax_due_date_suggestions (
    client_id,
    obligation_id,
    fiscal_year,
    COALESCE(fiscal_month, 0),
    suggested_due_date,
    source
  );

-- Consulta de sugerencias pendientes por cliente.
CREATE INDEX tax_due_date_suggestions_client_status_idx
  ON tax_due_date_suggestions (
    client_id,
    status,
    consulted_at DESC
  );

-- Consulta por obligación y período fiscal.
CREATE INDEX tax_due_date_suggestions_obligation_period_idx
  ON tax_due_date_suggestions (
    obligation_id,
    fiscal_year,
    fiscal_month
  );

-- Evita duplicar la consulta de sugerencias asociadas a un período.
CREATE INDEX tax_due_date_suggestions_confirmed_period_idx
  ON tax_due_date_suggestions (confirmed_period_id)
  WHERE confirmed_period_id IS NOT NULL;

CREATE TRIGGER tax_due_date_suggestions_set_updated_at
  BEFORE UPDATE ON tax_due_date_suggestions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
