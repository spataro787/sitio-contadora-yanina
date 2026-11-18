CREATE TYPE calendar_event_type AS ENUM (
  'appointment',
  'task',
  'deadline'
);

CREATE TYPE calendar_event_status AS ENUM (
  'pending',
  'completed',
  'cancelled'
);

CREATE TYPE calendar_reminder_type AS ENUM (
  'none',
  '24h',
  '1h',
  'custom'
);

CREATE TABLE calendar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID NOT NULL REFERENCES admin_users (id) ON DELETE RESTRICT,
  client_id UUID REFERENCES clients (id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  event_type calendar_event_type NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ,
  all_day BOOLEAN NOT NULL DEFAULT FALSE,
  status calendar_event_status NOT NULL DEFAULT 'pending',
  reminder_type calendar_reminder_type NOT NULL DEFAULT 'none',
  custom_reminder_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT calendar_events_title_not_blank CHECK (length(trim(title)) > 0),
  CONSTRAINT calendar_events_end_after_start CHECK (ends_at IS NULL OR ends_at > starts_at),
  CONSTRAINT calendar_events_all_day_has_end CHECK (NOT all_day OR ends_at IS NOT NULL),
  CONSTRAINT calendar_events_custom_reminder_consistent CHECK (
    (reminder_type = 'custom' AND custom_reminder_at IS NOT NULL AND custom_reminder_at < starts_at)
    OR (reminder_type <> 'custom' AND custom_reminder_at IS NULL)
  )
);

CREATE INDEX calendar_events_starts_at_idx ON calendar_events (starts_at);
CREATE INDEX calendar_events_status_starts_at_idx ON calendar_events (status, starts_at);
CREATE INDEX calendar_events_client_id_idx ON calendar_events (client_id) WHERE client_id IS NOT NULL;

CREATE TABLE admin_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID NOT NULL REFERENCES admin_users (id) ON DELETE CASCADE,
  calendar_event_id UUID NOT NULL REFERENCES calendar_events (id) ON DELETE CASCADE,
  reminder_at TIMESTAMPTZ NOT NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT admin_notifications_event_reminder_unique
    UNIQUE (admin_user_id, calendar_event_id, reminder_at)
);

CREATE INDEX admin_notifications_unread_idx
  ON admin_notifications (admin_user_id, created_at DESC)
  WHERE read_at IS NULL;

CREATE TRIGGER calendar_events_set_updated_at
  BEFORE UPDATE ON calendar_events
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
