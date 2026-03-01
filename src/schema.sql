-- Maison -- Schema de la base de donnees (post-migration 007)
-- SQLite, fichier unique : data/household.db
--
-- This file reflects the full schema after all migrations (001-007).
-- Use it as a reference. The actual DB is built via migrations in src/migrations/.

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id      TEXT PRIMARY KEY,
    name    TEXT NOT NULL,
    avatar  TEXT
);

CREATE TABLE IF NOT EXISTS tasks (
    id                  TEXT PRIMARY KEY,
    name                TEXT NOT NULL,
    category            TEXT NOT NULL,
    frequency_days      INTEGER,
    estimated_minutes   INTEGER NOT NULL,
    assigned_to         TEXT DEFAULT 'anyone' CHECK (assigned_to IN ('damien', 'lucie', 'alternate', 'anyone', 'together')),
    active              INTEGER DEFAULT 1 CHECK (active IN (0, 1)),
    created_at          TEXT DEFAULT (datetime('now')),
    first_due_date      TEXT,                                                    -- migration 004
    alternate_first     TEXT DEFAULT 'damien' CHECK (alternate_first IN ('damien', 'lucie'))  -- migration 005
);

CREATE TABLE IF NOT EXISTS logs (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id         TEXT NOT NULL REFERENCES tasks(id),
    done_by         TEXT NOT NULL REFERENCES users(id),
    minutes         INTEGER NOT NULL CHECK (minutes > 0 AND minutes <= 480),
    amount          REAL DEFAULT 0 CHECK (amount >= 0),
    note            TEXT,
    completed_at    TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS expenses (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    paid_by         TEXT NOT NULL REFERENCES users(id),
    amount          REAL NOT NULL CHECK (amount > 0),
    category        TEXT NOT NULL,
    description     TEXT,
    task_id         TEXT REFERENCES tasks(id),
    split_ratio     REAL DEFAULT 0.0 CHECK (split_ratio >= 0.0 AND split_ratio <= 1.0),
    date            TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS requests (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id         TEXT NOT NULL REFERENCES tasks(id),
    requested_by    TEXT NOT NULL REFERENCES users(id),
    assigned_to     TEXT NOT NULL REFERENCES users(id),
    due_date        TEXT,
    note            TEXT,
    status          TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'done')),
    created_at      TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS recurring_expenses (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    paid_by         TEXT NOT NULL REFERENCES users(id),
    amount          REAL NOT NULL CHECK (amount > 0),
    category        TEXT NOT NULL,
    description     TEXT,
    split_ratio     REAL DEFAULT 0.5 CHECK (split_ratio >= 0.0 AND split_ratio <= 1.0),
    day_of_month    INTEGER DEFAULT 1 CHECK (day_of_month >= 1 AND day_of_month <= 31),
    active          INTEGER DEFAULT 1 CHECK (active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS reschedules (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id         TEXT NOT NULL REFERENCES tasks(id),
    rescheduled_by  TEXT NOT NULL REFERENCES users(id),
    new_date        TEXT NOT NULL,
    created_at      TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS events (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    title           TEXT NOT NULL,
    type            TEXT NOT NULL DEFAULT 'event' CHECK (type IN ('event', 'reminder', 'trip', 'birthday')),
    start_date      TEXT NOT NULL,
    end_date        TEXT,
    start_time      TEXT,
    recurrence      TEXT DEFAULT 'none' CHECK (recurrence IN ('none', 'weekly', 'monthly', 'yearly')),
    participants    TEXT DEFAULT 'both' CHECK (participants IN ('damien', 'lucie', 'both')),
    location        TEXT,
    notes           TEXT,
    created_at      TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS contacts (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    name            TEXT NOT NULL,
    relationship    TEXT,
    birthday        TEXT,
    phone           TEXT,
    email           TEXT,
    notes           TEXT,
    visible_to      TEXT DEFAULT 'both' CHECK (visible_to IN ('damien', 'lucie', 'both')),
    created_at      TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS scheduled_payments (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    name            TEXT NOT NULL,
    amount          REAL NOT NULL CHECK (amount > 0),
    day_of_month    INTEGER NOT NULL CHECK (day_of_month >= 1 AND day_of_month <= 31),
    paid_by         TEXT NOT NULL REFERENCES users(id),
    split_ratio     REAL DEFAULT 0.5 CHECK (split_ratio >= 0.0 AND split_ratio <= 1.0),
    category        TEXT NOT NULL,
    auto_debit      INTEGER DEFAULT 0 CHECK (auto_debit IN (0, 1)),
    active          INTEGER DEFAULT 1 CHECK (active IN (0, 1)),
    created_at      TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS shared_lists (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    title           TEXT NOT NULL,
    icon            TEXT DEFAULT '📝',
    created_by      TEXT NOT NULL REFERENCES users(id),
    visible_to      TEXT DEFAULT 'both' CHECK (visible_to IN ('damien', 'lucie', 'both')),
    pinned          INTEGER DEFAULT 0 CHECK (pinned IN (0, 1)),
    created_at      TEXT DEFAULT (datetime('now')),
    list_type       TEXT DEFAULT 'general' CHECK (list_type IN ('general', 'grocery', 'wishlist', 'notes'))  -- migration 003
);

CREATE TABLE IF NOT EXISTS list_items (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    list_id         INTEGER NOT NULL REFERENCES shared_lists(id) ON DELETE CASCADE,
    content         TEXT NOT NULL,
    checked         INTEGER DEFAULT 0 CHECK (checked IN (0, 1)),
    added_by        TEXT NOT NULL REFERENCES users(id),
    position        INTEGER DEFAULT 0,
    created_at      TEXT DEFAULT (datetime('now')),
    quantity        TEXT,                                           -- migration 002
    aisle           TEXT,                                           -- migration 002
    url             TEXT,                                           -- migration 002
    price           REAL,                                           -- migration 002
    bought_by       TEXT REFERENCES users(id),                      -- migration 002
    rating          INTEGER CHECK (rating >= 1 AND rating <= 5),    -- migration 002
    done_date       TEXT                                            -- migration 002
);

CREATE TABLE IF NOT EXISTS task_cancellations (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id         TEXT NOT NULL REFERENCES tasks(id),
    cancelled_by    TEXT NOT NULL REFERENCES users(id),
    reason          TEXT,
    cancelled_at    TEXT DEFAULT (datetime('now'))
);

-- Migration 003: Recipes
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

-- Migration 003: Meal plan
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

-- Migration 003: Pet records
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

-- Migration 003: Projects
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

-- Migration 003: Grocery suggestions
CREATE TABLE IF NOT EXISTS grocery_suggestions (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    content TEXT NOT NULL UNIQUE,
    aisle   TEXT,
    count   INTEGER DEFAULT 1
);

-- Migration 006: Rewards & bonus points
CREATE TABLE IF NOT EXISTS rewards (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    name            TEXT NOT NULL,
    icon            TEXT DEFAULT '🎁',
    point_cost      INTEGER NOT NULL CHECK (point_cost > 0),
    created_by      TEXT NOT NULL REFERENCES users(id),
    active          INTEGER DEFAULT 1 CHECK (active IN (0, 1)),
    created_at      TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bonus_nudges (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    requested_by    TEXT NOT NULL REFERENCES users(id),
    description     TEXT NOT NULL,
    status          TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'awarded', 'dismissed')),
    created_at      TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bonus_points (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    given_by        TEXT NOT NULL REFERENCES users(id),
    given_to        TEXT NOT NULL REFERENCES users(id),
    points          INTEGER NOT NULL CHECK (points > 0),
    description     TEXT NOT NULL,
    nudge_id        INTEGER REFERENCES bonus_nudges(id),
    created_at      TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS redemptions (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    reward_id       INTEGER NOT NULL REFERENCES rewards(id),
    redeemed_by     TEXT NOT NULL REFERENCES users(id),
    fulfilled_by    TEXT NOT NULL REFERENCES users(id),
    points_spent    INTEGER NOT NULL CHECK (points_spent > 0),
    status          TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'fulfilled', 'cancelled')),
    note            TEXT,
    redeemed_at     TEXT DEFAULT (datetime('now')),
    fulfilled_at    TEXT
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_logs_completed_at ON logs(completed_at);
CREATE INDEX IF NOT EXISTS idx_logs_task_id ON logs(task_id);
CREATE INDEX IF NOT EXISTS idx_logs_done_by ON logs(done_by);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
CREATE INDEX IF NOT EXISTS idx_expenses_paid_by ON expenses(paid_by);
CREATE INDEX IF NOT EXISTS idx_requests_assigned_to ON requests(assigned_to);
CREATE INDEX IF NOT EXISTS idx_requests_status ON requests(status);
CREATE INDEX IF NOT EXISTS idx_reschedules_task_id ON reschedules(task_id);
CREATE INDEX IF NOT EXISTS idx_events_start_date ON events(start_date);
CREATE INDEX IF NOT EXISTS idx_events_type ON events(type);
CREATE INDEX IF NOT EXISTS idx_contacts_birthday ON contacts(birthday);
CREATE INDEX IF NOT EXISTS idx_scheduled_payments_day ON scheduled_payments(day_of_month);
CREATE INDEX IF NOT EXISTS idx_list_items_list_id ON list_items(list_id);
CREATE INDEX IF NOT EXISTS idx_task_cancellations_task_id ON task_cancellations(task_id);
CREATE INDEX IF NOT EXISTS idx_meal_plan_date ON meal_plan(date);
CREATE INDEX IF NOT EXISTS idx_pet_records_date ON pet_records(date);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
CREATE INDEX IF NOT EXISTS idx_project_steps_project ON project_steps(project_id);
CREATE INDEX IF NOT EXISTS idx_recipes_title ON recipes(title);
CREATE INDEX IF NOT EXISTS idx_bonus_points_given_to ON bonus_points(given_to);
CREATE INDEX IF NOT EXISTS idx_bonus_points_given_by ON bonus_points(given_by);
CREATE INDEX IF NOT EXISTS idx_bonus_nudges_status ON bonus_nudges(status);
CREATE INDEX IF NOT EXISTS idx_redemptions_redeemed_by ON redemptions(redeemed_by);
CREATE INDEX IF NOT EXISTS idx_redemptions_fulfilled_by ON redemptions(fulfilled_by);
CREATE INDEX IF NOT EXISTS idx_redemptions_status ON redemptions(status);
CREATE INDEX IF NOT EXISTS idx_rewards_active ON rewards(active);
