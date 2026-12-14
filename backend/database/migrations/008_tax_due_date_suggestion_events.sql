CREATE TYPE tax_due_date_suggestion_event_type AS ENUM (
  'created',
  'confirmed',
  'rejected',
  'superseded'
);

CREATE TYPE tax_due_date_suggestion_actor_type AS ENUM (
  'admin',
  'system'
);

ALTER TABLE tax_due_date_suggestions
  ADD CONSTRAINT tax_due_date_suggestions_id_client_unique
  UNIQUE (id, client_id);

CREATE TABLE tax_due_date_suggestion_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  suggestion_id UUID NOT NULL,
  client_id UUID NOT NULL,
  event_type tax_due_date_suggestion_event_type NOT NULL,
  actor_type tax_due_date_suggestion_actor_type NOT NULL,
  actor_admin_id UUID REFERENCES admin_users(id) ON DELETE RESTRICT,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  previous_status tax_due_date_suggestion_status,
  new_status tax_due_date_suggestion_status NOT NULL,
  related_suggestion_id UUID,
  period_id UUID REFERENCES tax_obligation_periods(id) ON DELETE RESTRICT,
  metadata JSONB NOT NULL DEFAULT '{}',

  CONSTRAINT tax_due_date_suggestion_events_suggestion_fk
    FOREIGN KEY (suggestion_id, client_id)
    REFERENCES tax_due_date_suggestions (id, client_id)
    ON DELETE RESTRICT,

  CONSTRAINT tax_due_date_suggestion_events_related_suggestion_fk
    FOREIGN KEY (related_suggestion_id, client_id)
    REFERENCES tax_due_date_suggestions (id, client_id)
    ON DELETE RESTRICT,

  CONSTRAINT tax_due_date_suggestion_events_actor_consistent
    CHECK (
      (actor_type = 'admin' AND actor_admin_id IS NOT NULL)
      OR (actor_type = 'system' AND actor_admin_id IS NULL)
    ),

  CONSTRAINT tax_due_date_suggestion_events_transition_consistent
    CHECK (
      (event_type = 'created'
        AND previous_status IS NULL
        AND new_status = 'pending'
        AND related_suggestion_id IS NULL
        AND period_id IS NULL)
      OR
      (event_type = 'confirmed'
        AND previous_status = 'pending'
        AND new_status = 'confirmed'
        AND actor_type = 'admin'
        AND related_suggestion_id IS NULL
        AND period_id IS NOT NULL)
      OR
      (event_type = 'rejected'
        AND previous_status = 'pending'
        AND new_status = 'rejected'
        AND actor_type = 'admin'
        AND related_suggestion_id IS NULL
        AND period_id IS NULL)
      OR
      (event_type = 'superseded'
        AND previous_status = 'pending'
        AND new_status = 'superseded'
        AND related_suggestion_id IS NOT NULL
        AND related_suggestion_id <> suggestion_id
        AND period_id IS NULL)
    ),

  CONSTRAINT tax_due_date_suggestion_events_metadata_object
    CHECK (jsonb_typeof(metadata) = 'object'),

  CONSTRAINT tax_due_date_suggestion_events_unique_transition
    UNIQUE (suggestion_id, event_type)
);

CREATE INDEX tax_due_date_suggestion_events_suggestion_time_idx
  ON tax_due_date_suggestion_events (suggestion_id, occurred_at DESC, id);

CREATE INDEX tax_due_date_suggestion_events_client_time_idx
  ON tax_due_date_suggestion_events (client_id, occurred_at DESC, id);

CREATE INDEX tax_due_date_suggestion_events_time_idx
  ON tax_due_date_suggestion_events (occurred_at DESC, id);

CREATE FUNCTION prevent_tax_due_date_suggestion_event_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'tax_due_date_suggestion_events is append-only'
    USING ERRCODE = '55000';
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tax_due_date_suggestion_events_no_row_mutation
  BEFORE UPDATE OR DELETE ON tax_due_date_suggestion_events
  FOR EACH ROW EXECUTE FUNCTION prevent_tax_due_date_suggestion_event_mutation();

CREATE TRIGGER tax_due_date_suggestion_events_no_truncate
  BEFORE TRUNCATE ON tax_due_date_suggestion_events
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_tax_due_date_suggestion_event_mutation();
