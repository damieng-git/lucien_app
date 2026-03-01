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

// GET / — list redemptions
router.get('/', (req, res) => {
  try {
    const status = req.query.status;
    const user = req.query.user;
    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 200);

    let where = [];
    let params = [];

    if (status) { where.push('r.status = ?'); params.push(status); }
    if (user) {
      where.push('(r.redeemed_by = ? OR r.fulfilled_by = ?)');
      params.push(user, user);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    params.push(limit);

    const redemptions = db.prepare(`
      SELECT r.*, rw.name AS reward_name, rw.icon AS reward_icon
      FROM redemptions r
      JOIN rewards rw ON rw.id = r.reward_id
      ${whereClause}
      ORDER BY r.redeemed_at DESC
      LIMIT ?
    `).all(...params);

    res.json({ redemptions });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST / — redeem a reward
router.post('/', (req, res) => {
  try {
    const { reward_id, redeemed_by, note } = req.body;
    if (!redeemed_by || !USER_IDS.includes(redeemed_by)) return res.status(400).json({ error: 'redeemed_by invalide' });

    const reward = db.prepare('SELECT * FROM rewards WHERE id = ? AND active = 1').get(reward_id);
    if (!reward) return res.status(404).json({ error: 'Récompense introuvable' });

    const available = getBalance(redeemed_by);
    if (available < reward.point_cost) {
      return res.status(400).json({
        error: `Points insuffisants (${available} disponibles, ${reward.point_cost} requis)`
      });
    }

    const fulfilled_by = getOther(redeemed_by);
    const result = db.prepare(
      'INSERT INTO redemptions (reward_id, redeemed_by, fulfilled_by, points_spent, note) VALUES (?, ?, ?, ?, ?)'
    ).run(reward_id, redeemed_by, fulfilled_by, reward.point_cost, note || null);

    const redemption = db.prepare(`
      SELECT r.*, rw.name AS reward_name, rw.icon AS reward_icon
      FROM redemptions r
      JOIN rewards rw ON rw.id = r.reward_id
      WHERE r.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({ redemption, new_balance: getBalance(redeemed_by) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PUT /:id — fulfill or cancel a redemption
router.put('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });

    const existing = db.prepare('SELECT * FROM redemptions WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Redemption not found' });

    const { status } = req.body;
    if (!['fulfilled', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'status must be fulfilled or cancelled' });
    }

    const fulfilled_at = status === 'fulfilled' ? new Date().toISOString() : null;
    db.prepare('UPDATE redemptions SET status = ?, fulfilled_at = ? WHERE id = ?').run(status, fulfilled_at, id);

    const redemption = db.prepare(`
      SELECT r.*, rw.name AS reward_name, rw.icon AS reward_icon
      FROM redemptions r
      JOIN rewards rw ON rw.id = r.reward_id
      WHERE r.id = ?
    `).get(id);

    res.json({ redemption });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
