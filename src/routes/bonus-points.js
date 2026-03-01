const router = require('express').Router();
const db = require('../db');

const USER_IDS = ['damien', 'lucie'];

function getOther(user) {
  return user === 'damien' ? 'lucie' : 'damien';
}

function getBalance(userId) {
  const earned = db.prepare(
    'SELECT COALESCE(SUM(points), 0) AS total FROM bonus_points WHERE given_to = ?'
  ).get(userId);
  const spent = db.prepare(
    "SELECT COALESCE(SUM(points_spent), 0) AS total FROM redemptions WHERE redeemed_by = ? AND status != 'cancelled'"
  ).get(userId);
  return (earned?.total || 0) - (spent?.total || 0);
}

// GET /balance — points balance for one or both users
router.get('/balance', (req, res) => {
  try {
    const user = req.query.user;
    if (user && !USER_IDS.includes(user)) return res.status(400).json({ error: 'user invalide' });

    if (user) {
      return res.json({ user, available: getBalance(user) });
    }
    res.json({
      damien: { available: getBalance('damien') },
      lucie: { available: getBalance('lucie') },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /history — all bonus point transactions, newest first
router.get('/history', (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 200);
    const points = db.prepare(
      'SELECT * FROM bonus_points ORDER BY created_at DESC LIMIT ?'
    ).all(limit);
    res.json({ points });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST /give — give points to the other person
router.post('/give', (req, res) => {
  try {
    const { given_by, points, description, nudge_id } = req.body;
    if (!given_by || !USER_IDS.includes(given_by)) return res.status(400).json({ error: 'given_by invalide' });
    if (!points || points < 1) return res.status(400).json({ error: 'points must be > 0' });
    if (!description || typeof description !== 'string') return res.status(400).json({ error: 'description is required' });

    const given_to = getOther(given_by);

    const result = db.prepare(
      'INSERT INTO bonus_points (given_by, given_to, points, description, nudge_id) VALUES (?, ?, ?, ?, ?)'
    ).run(given_by, given_to, points, description.trim(), nudge_id || null);

    if (nudge_id) {
      db.prepare("UPDATE bonus_nudges SET status = 'awarded' WHERE id = ? AND status = 'pending'").run(nudge_id);
    }

    const entry = db.prepare('SELECT * FROM bonus_points WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ entry, new_balance: getBalance(given_to) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /nudges — pending nudges for the current user to act on
router.get('/nudges', (req, res) => {
  try {
    const user = req.query.user;
    if (!user || !USER_IDS.includes(user)) return res.status(400).json({ error: 'user invalide' });

    const other = getOther(user);
    const nudges = db.prepare(
      "SELECT * FROM bonus_nudges WHERE requested_by = ? AND status = 'pending' ORDER BY created_at DESC"
    ).all(other);
    res.json({ nudges });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST /nudge — request the other person to give you points
router.post('/nudge', (req, res) => {
  try {
    const { requested_by, description } = req.body;
    if (!requested_by || !USER_IDS.includes(requested_by)) return res.status(400).json({ error: 'requested_by invalide' });
    if (!description || typeof description !== 'string') return res.status(400).json({ error: 'description is required' });

    const result = db.prepare(
      'INSERT INTO bonus_nudges (requested_by, description) VALUES (?, ?)'
    ).run(requested_by, description.trim());

    const nudge = db.prepare('SELECT * FROM bonus_nudges WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ nudge });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PUT /nudges/:id — dismiss a nudge
router.put('/nudges/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
    const { status } = req.body;
    if (!['dismissed', 'awarded'].includes(status)) return res.status(400).json({ error: 'status must be dismissed or awarded' });

    db.prepare('UPDATE bonus_nudges SET status = ? WHERE id = ?').run(status, id);
    const nudge = db.prepare('SELECT * FROM bonus_nudges WHERE id = ?').get(id);
    if (!nudge) return res.status(404).json({ error: 'Nudge not found' });
    res.json({ nudge });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
