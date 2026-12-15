ALTER TABLE tax_obligations
  ADD COLUMN arca_tax_identifier TEXT,
  ADD COLUMN arca_tax_name TEXT,
  ADD COLUMN arca_regime TEXT,
  ADD COLUMN arca_source_url TEXT,
  ADD COLUMN arca_requires_cuit_ending BOOLEAN,
  ADD COLUMN arca_mapped_by UUID REFERENCES admin_users(id) ON DELETE RESTRICT,
  ADD COLUMN arca_mapped_at TIMESTAMPTZ,
  ADD CONSTRAINT tax_obligations_arca_mapping_consistent CHECK (
    (
      arca_tax_identifier IS NULL
      AND arca_tax_name IS NULL
      AND arca_regime IS NULL
      AND arca_source_url IS NULL
      AND arca_requires_cuit_ending IS NULL
      AND arca_mapped_by IS NULL
      AND arca_mapped_at IS NULL
    )
    OR
    (
      arca_tax_identifier IS NOT NULL
      AND arca_tax_name IS NOT NULL
      AND arca_source_url IS NOT NULL
      AND length(trim(arca_tax_identifier)) BETWEEN 1 AND 150
      AND length(trim(arca_tax_name)) BETWEEN 1 AND 180
      AND (arca_regime IS NULL OR length(trim(arca_regime)) <= 180)
      AND length(trim(arca_source_url)) BETWEEN 1 AND 2048
      AND arca_requires_cuit_ending IS NOT NULL
      AND arca_mapped_by IS NOT NULL
      AND arca_mapped_at IS NOT NULL
    )
  );

ALTER TABLE tax_due_date_suggestions
  DROP CONSTRAINT tax_due_date_suggestions_source_valid,
  ADD COLUMN source_tax_identifier TEXT,
  ADD COLUMN source_tax_name TEXT,
  ADD COLUMN source_description TEXT,
  ADD COLUMN cuit_ending SMALLINT,
  ADD CONSTRAINT tax_due_date_suggestions_source_valid
    CHECK (source IN ('arca_official', 'test_fixture')),
  ADD CONSTRAINT tax_due_date_suggestions_cuit_ending_valid
    CHECK (cuit_ending IS NULL OR cuit_ending BETWEEN 0 AND 9),
  ADD CONSTRAINT tax_due_date_suggestions_source_details_valid
    CHECK (
      (
        source_tax_identifier IS NULL
        AND source_tax_name IS NULL
        AND source_description IS NULL
      )
      OR
      (
        source_tax_identifier IS NOT NULL
        AND source_tax_name IS NOT NULL
        AND source_description IS NOT NULL
        AND
        length(trim(source_tax_identifier)) BETWEEN 1 AND 150
        AND length(trim(source_tax_name)) BETWEEN 1 AND 180
        AND length(trim(source_description)) BETWEEN 1 AND 1000
      )
    );

ALTER TABLE tax_obligation_periods
  ADD COLUMN is_test_fixture BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE tax_due_date_suggestion_events
  DROP CONSTRAINT tax_due_date_suggestion_events_transition_consistent,
  DROP CONSTRAINT tax_due_date_suggestion_events_unique_transition;

CREATE TYPE tax_due_date_suggestion_event_type_v2 AS ENUM (
  'created',
  'confirmed',
  'rejected',
  'superseded',
  'reopened',
  'source_updated'
);

ALTER TABLE tax_due_date_suggestion_events
  ALTER COLUMN event_type TYPE tax_due_date_suggestion_event_type_v2
  USING event_type::text::tax_due_date_suggestion_event_type_v2;

DROP TYPE tax_due_date_suggestion_event_type;
ALTER TYPE tax_due_date_suggestion_event_type_v2
  RENAME TO tax_due_date_suggestion_event_type;

ALTER TABLE tax_due_date_suggestion_events
  ADD CONSTRAINT tax_due_date_suggestion_events_transition_consistent
  CHECK (
    (
      event_type = 'created'
      AND previous_status IS NULL
      AND new_status = 'pending'
      AND related_suggestion_id IS NULL
      AND period_id IS NULL
    )
    OR
    (
      event_type = 'confirmed'
      AND previous_status = 'pending'
      AND new_status = 'confirmed'
      AND actor_type = 'admin'
      AND related_suggestion_id IS NULL
      AND period_id IS NOT NULL
    )
    OR
    (
      event_type = 'rejected'
      AND previous_status = 'pending'
      AND new_status = 'rejected'
      AND actor_type = 'admin'
      AND related_suggestion_id IS NULL
      AND period_id IS NULL
    )
    OR
    (
      event_type = 'superseded'
      AND previous_status = 'pending'
      AND new_status = 'superseded'
      AND related_suggestion_id IS NOT NULL
      AND related_suggestion_id <> suggestion_id
      AND period_id IS NULL
    )
    OR
    (
      event_type = 'reopened'
      AND previous_status = 'superseded'
      AND new_status = 'pending'
      AND related_suggestion_id IS NULL
      AND period_id IS NULL
    )
    OR
    (
      event_type = 'source_updated'
      AND previous_status = 'pending'
      AND new_status = 'pending'
      AND related_suggestion_id IS NULL
      AND period_id IS NULL
    )
  );

CREATE UNIQUE INDEX tax_due_date_suggestion_events_created_unique
  ON tax_due_date_suggestion_events (suggestion_id)
  WHERE event_type = 'created';

CREATE UNIQUE INDEX tax_due_date_suggestion_events_confirmed_unique
  ON tax_due_date_suggestion_events (suggestion_id)
  WHERE event_type = 'confirmed';

CREATE UNIQUE INDEX tax_due_date_suggestion_events_rejected_unique
  ON tax_due_date_suggestion_events (suggestion_id)
  WHERE event_type = 'rejected';
