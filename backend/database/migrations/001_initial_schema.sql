CREATE TYPE inquiry_status AS ENUM (
  'pending',
  'in_progress',
  'responded',
  'closed'
);

CREATE TABLE admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT admin_users_email_not_blank CHECK (length(trim(email)) > 0),
  CONSTRAINT admin_users_email_lowercase CHECK (email = lower(email))
);

CREATE UNIQUE INDEX admin_users_email_unique ON admin_users (email);

CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT clients_name_not_blank CHECK (length(trim(name)) > 0),
  CONSTRAINT clients_email_not_blank CHECK (length(trim(email)) > 0),
  CONSTRAINT clients_phone_not_blank CHECK (length(trim(phone)) > 0)
);

CREATE UNIQUE INDEX clients_email_lower_unique ON clients (lower(email));
CREATE INDEX clients_created_at_idx ON clients (created_at DESC);

CREATE TABLE services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT services_name_not_blank CHECK (length(trim(name)) > 0)
);

CREATE UNIQUE INDEX services_name_lower_unique ON services (lower(name));

CREATE TABLE inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients (id) ON DELETE RESTRICT,
  service_id UUID REFERENCES services (id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status inquiry_status NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT inquiries_subject_not_blank CHECK (length(trim(subject)) > 0),
  CONSTRAINT inquiries_message_not_blank CHECK (length(trim(message)) > 0)
);

CREATE INDEX inquiries_client_id_idx ON inquiries (client_id);
CREATE INDEX inquiries_service_id_idx ON inquiries (service_id) WHERE service_id IS NOT NULL;
CREATE INDEX inquiries_status_created_at_idx ON inquiries (status, created_at DESC);
CREATE INDEX inquiries_created_at_idx ON inquiries (created_at DESC);

CREATE TABLE inquiry_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inquiry_id UUID NOT NULL REFERENCES inquiries (id) ON DELETE CASCADE,
  admin_user_id UUID NOT NULL REFERENCES admin_users (id) ON DELETE RESTRICT,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT inquiry_notes_note_not_blank CHECK (length(trim(note)) > 0)
);

CREATE INDEX inquiry_notes_inquiry_created_at_idx
  ON inquiry_notes (inquiry_id, created_at DESC);

CREATE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER clients_set_updated_at
  BEFORE UPDATE ON clients
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER services_set_updated_at
  BEFORE UPDATE ON services
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER inquiries_set_updated_at
  BEFORE UPDATE ON inquiries
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
