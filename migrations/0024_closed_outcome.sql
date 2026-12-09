-- A closed enquiry can now say how it ended. The status stays 'closed' (its CHECK is untouched); older closed events keep a NULL outcome.
ALTER TABLE enquiry_events ADD COLUMN outcome TEXT CHECK (outcome IS NULL OR outcome IN ('completed','cancelled'));
