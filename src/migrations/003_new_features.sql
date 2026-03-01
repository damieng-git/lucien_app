-- Phase F1: list_type for grocery/wishlist distinction
ALTER TABLE shared_lists ADD COLUMN list_type TEXT DEFAULT 'general' CHECK (list_type IN ('general', 'grocery', 'wishlist', 'notes'));

-- Phase F2.1: Recipes
CREATE TABLE IF NOT EXISTS recipes (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT NOT NULL,
    servings    INTEGER DEFAULT 2,
    prep_time   INTEGER,
    cook_time   INTEGER,
    ingredients TEXT,
    steps       TEXT,
    tags        TEXT,
    source      TEXT,
    rating      INTEGER CHECK (rating >= 1 AND rating <= 5),
    created_by  TEXT NOT NULL REFERENCES users(id),
    created_at  TEXT DEFAULT (datetime('now'))
);

-- Phase F2.1: Meal plan
CREATE TABLE IF NOT EXISTS meal_plan (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    date        TEXT NOT NULL,
    meal_type   TEXT NOT NULL CHECK (meal_type IN ('lunch', 'dinner', 'breakfast', 'snack')),
    recipe_id   INTEGER REFERENCES recipes(id),
    custom_meal TEXT,
    cook        TEXT REFERENCES users(id),
    notes       TEXT,
    created_at  TEXT DEFAULT (datetime('now')),
    UNIQUE(date, meal_type)
);

-- Phase F2.3: Pet records
CREATE TABLE IF NOT EXISTS pet_records (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    pet_name    TEXT NOT NULL DEFAULT 'Chat',
    record_type TEXT NOT NULL CHECK (record_type IN ('weight', 'vet', 'vaccine', 'medication', 'note')),
    date        TEXT NOT NULL DEFAULT (date('now')),
    value       TEXT,
    notes       TEXT,
    next_due    TEXT,
    created_by  TEXT NOT NULL REFERENCES users(id),
    created_at  TEXT DEFAULT (datetime('now'))
);

-- Phase F2.4: Projects
CREATE TABLE IF NOT EXISTS projects (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT NOT NULL,
    icon        TEXT DEFAULT '📌',
    description TEXT,
    status      TEXT DEFAULT 'active' CHECK (status IN ('active', 'paused', 'done')),
    due_date    TEXT,
    created_by  TEXT NOT NULL REFERENCES users(id),
    visible_to  TEXT DEFAULT 'both' CHECK (visible_to IN ('damien', 'lucie', 'both')),
    created_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS project_steps (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title       TEXT NOT NULL,
    checked     INTEGER DEFAULT 0 CHECK (checked IN (0, 1)),
    assigned_to TEXT REFERENCES users(id),
    position    INTEGER DEFAULT 0,
    created_at  TEXT DEFAULT (datetime('now'))
);

-- Phase F1.4: Grocery suggestions (auto-complete from history)
CREATE TABLE IF NOT EXISTS grocery_suggestions (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    content TEXT NOT NULL UNIQUE,
    aisle   TEXT,
    count   INTEGER DEFAULT 1
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_meal_plan_date ON meal_plan(date);
CREATE INDEX IF NOT EXISTS idx_pet_records_date ON pet_records(date);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
CREATE INDEX IF NOT EXISTS idx_project_steps_project ON project_steps(project_id);
CREATE INDEX IF NOT EXISTS idx_recipes_title ON recipes(title);
