-- Bonus points & rewards system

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

CREATE INDEX IF NOT EXISTS idx_bonus_points_given_to ON bonus_points(given_to);
CREATE INDEX IF NOT EXISTS idx_bonus_points_given_by ON bonus_points(given_by);
CREATE INDEX IF NOT EXISTS idx_bonus_nudges_status ON bonus_nudges(status);
CREATE INDEX IF NOT EXISTS idx_redemptions_redeemed_by ON redemptions(redeemed_by);
CREATE INDEX IF NOT EXISTS idx_redemptions_fulfilled_by ON redemptions(fulfilled_by);
CREATE INDEX IF NOT EXISTS idx_redemptions_status ON redemptions(status);
CREATE INDEX IF NOT EXISTS idx_rewards_active ON rewards(active);

-- Seed default rewards
INSERT OR IGNORE INTO rewards (name, icon, point_cost, created_by) VALUES
    ('Massage tête', '💆', 30, 'damien'),
    ('Choix du restaurant', '🍽️', 50, 'damien'),
    ('Choix du film', '🎬', 20, 'damien'),
    ('Soirée tranquille', '🛋️', 60, 'damien'),
    ('Dessert fait maison', '🍰', 40, 'damien'),
    ('Grasse matinée', '😴', 45, 'damien');
