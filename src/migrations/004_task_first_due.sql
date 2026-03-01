-- Add first_due_date to tasks for anchor-based scheduling
ALTER TABLE tasks ADD COLUMN first_due_date TEXT;
