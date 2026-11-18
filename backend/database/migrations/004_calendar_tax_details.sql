ALTER TABLE calendar_events
  ADD COLUMN tax_type TEXT,
  ADD COLUMN tax_agency TEXT,
  ADD COLUMN tax_period TEXT;

ALTER TABLE calendar_events
  ADD CONSTRAINT calendar_events_tax_type_not_blank
    CHECK (tax_type IS NULL OR (length(trim(tax_type)) BETWEEN 1 AND 120)),
  ADD CONSTRAINT calendar_events_tax_agency_not_blank
    CHECK (tax_agency IS NULL OR (length(trim(tax_agency)) BETWEEN 1 AND 120)),
  ADD CONSTRAINT calendar_events_tax_period_not_blank
    CHECK (tax_period IS NULL OR (length(trim(tax_period)) BETWEEN 1 AND 40)),
  ADD CONSTRAINT calendar_events_tax_details_only_for_deadlines
    CHECK (
      event_type = 'deadline'
      OR (tax_type IS NULL AND tax_agency IS NULL AND tax_period IS NULL)
    );
