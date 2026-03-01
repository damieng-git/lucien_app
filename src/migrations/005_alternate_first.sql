-- Who goes first for alternate tasks (damien or lucie)
ALTER TABLE tasks ADD COLUMN alternate_first TEXT DEFAULT 'damien' CHECK (alternate_first IN ('damien', 'lucie'));
