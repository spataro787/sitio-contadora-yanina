ALTER TABLE admin_users
  ADD COLUMN name TEXT;

ALTER TABLE admin_users
  ADD CONSTRAINT admin_users_name_not_blank
  CHECK (name IS NULL OR length(trim(name)) > 0);
