const router = require('express').Router();
const db = require('../db');

const TYPE_OPTIONS = ['event', 'reminder', 'trip', 'birthday'];
const PARTICIPANTS_OPTIONS = ['damien', 'lucie', 'both'];
const RECURRENCE_OPTIONS = ['none', 'weekly', 'monthly', 'yearly'];

function parseDate(str) {
  if (!str || typeof str !== 'string') return null;
  const match = str.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? str : null;
}

// GET / — Query: ?month=2026-02 or ?from=&to=
router.get('/', (req, res) => {
  try {
    const { month, from, to } = req.query;
    let sql = 'SELECT * FROM events WHERE 1=1';
    const params = [];

    if (month) {
      const match = String(month).match(/^(\d{4})-(\d{2})$/);
      if (!match) {
        return res.status(400).json({ error: 'month must be YYYY-MM format' });
      }
      const monthStart = `${match[1]}-${match[2]}-01`;
      sql += " AND date(start_date) <= date(?, '+1 month', '-1 day') AND date(COALESCE(end_date, start_date)) >= date(?)";
      params.push(monthStart, monthStart);
    } else if (from || to) {
      const fromVal = parseDate(from);
      const toVal = parseDate(to);
      if (from && !fromVal) {
        return res.status(400).json({ error: 'from must be a valid date (YYYY-MM-DD)' });
      }
      if (to && !toVal) {
        return res.status(400).json({ error: 'to must be a valid date (YYYY-MM-DD)' });
      }
      if (fromVal) {
        sql += ' AND date(COALESCE(end_date, start_date)) >= date(?)';
        params.push(fromVal);
      }
      if (toVal) {
        sql += ' AND date(start_date) <= date(?)';
        params.push(toVal);
      }
    }

    sql += ' ORDER BY start_date ASC, start_time ASC';
    const events = db.prepare(sql).all(...params);
    res.json({ events });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST /
router.post('/', (req, res) => {
  try {
    const { title, type, start_date, end_date, start_time, recurrence, participants, location, notes } = req.body;

    if (!title || typeof title !== 'string') {
      return res.status(400).json({ error: 'title is required' });
    }
    const typeVal = type || 'event';
    if (!TYPE_OPTIONS.includes(typeVal)) {
      return res.status(400).json({ error: `type must be one of: ${TYPE_OPTIONS.join(', ')}` });
    }
    if (!start_date || typeof start_date !== 'string') {
      return res.status(400).json({ error: 'start_date is required' });
    }
    const participantsVal = participants || 'both';
    if (!PARTICIPANTS_OPTIONS.includes(participantsVal)) {
      return res.status(400).json({ error: `participants must be one of: ${PARTICIPANTS_OPTIONS.join(', ')}` });
    }
    const recurrenceVal = recurrence || 'none';
    if (!RECURRENCE_OPTIONS.includes(recurrenceVal)) {
      return res.status(400).json({ error: `recurrence must be one of: ${RECURRENCE_OPTIONS.join(', ')}` });
    }

    const stmt = db.prepare(`
      INSERT INTO events (title, type, start_date, end_date, start_time, recurrence, participants, location, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      title.trim(),
      typeVal,
      start_date,
      end_date || null,
      start_time || null,
      recurrenceVal,
      participantsVal,
      location || null,
      notes || null
    );
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ event });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PUT /:id
router.put('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
    const existing = db.prepare('SELECT * FROM events WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Event not found' });

    const { title, type, start_date, end_date, start_time, recurrence, participants, location, notes } = req.body;
    const updates = [];
    const values = [];

    if (title !== undefined) {
      if (!title || typeof title !== 'string') return res.status(400).json({ error: 'title must be non-empty string' });
      updates.push('title = ?');
      values.push(title.trim());
    }
    if (type !== undefined) {
      if (!TYPE_OPTIONS.includes(type)) return res.status(400).json({ error: `type must be one of: ${TYPE_OPTIONS.join(', ')}` });
      updates.push('type = ?');
      values.push(type);
    }
    if (start_date !== undefined) {
      if (!start_date || typeof start_date !== 'string') return res.status(400).json({ error: 'start_date is required' });
      updates.push('start_date = ?');
      values.push(start_date);
    }
    if (end_date !== undefined) { updates.push('end_date = ?'); values.push(end_date || null); }
    if (start_time !== undefined) { updates.push('start_time = ?'); values.push(start_time || null); }
    if (recurrence !== undefined) {
      if (!RECURRENCE_OPTIONS.includes(recurrence)) return res.status(400).json({ error: `recurrence must be one of: ${RECURRENCE_OPTIONS.join(', ')}` });
      updates.push('recurrence = ?');
      values.push(recurrence);
    }
    if (participants !== undefined) {
      if (!PARTICIPANTS_OPTIONS.includes(participants)) return res.status(400).json({ error: `participants must be one of: ${PARTICIPANTS_OPTIONS.join(', ')}` });
      updates.push('participants = ?');
      values.push(participants);
    }
    if (location !== undefined) { updates.push('location = ?'); values.push(location || null); }
    if (notes !== undefined) { updates.push('notes = ?'); values.push(notes || null); }

    if (updates.length === 0) return res.json({ event: existing });
    values.push(id);
    db.prepare(`UPDATE events SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(id);
    res.json({ event });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// DELETE /:id
router.delete('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
    const result = db.prepare('DELETE FROM events WHERE id = ?').run(id);
    if (result.changes === 0) return res.status(404).json({ error: 'Event not found' });
    res.json({ message: 'Event deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
