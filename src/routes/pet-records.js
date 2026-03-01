const router = require('express').Router();
const db = require('../db');
const { validateRequired } = require('../helpers');

const RECORD_TYPES = ['weight', 'vet', 'vaccine', 'medication', 'note'];
const CREATED_BY_OPTIONS = ['damien', 'lucie'];

// GET / — List all records, most recent first
router.get('/', (req, res) => {
  try {
    const records = db.prepare(`
      SELECT * FROM pet_records
      ORDER BY date DESC, created_at DESC
    `).all();
    res.json({ records });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST / — Create record
router.post('/', (req, res) => {
  try {
    const { pet_name, record_type, date, value, notes, next_due, created_by } = req.body;

    const err = validateRequired(req.body, ['record_type', 'created_by']);
    if (err) return res.status(400).json({ error: err });

    if (!record_type || !RECORD_TYPES.includes(record_type)) {
      return res.status(400).json({ error: `record_type must be one of: ${RECORD_TYPES.join(', ')}` });
    }
    if (!created_by || !CREATED_BY_OPTIONS.includes(created_by)) {
      return res.status(400).json({ error: `created_by must be one of: ${CREATED_BY_OPTIONS.join(', ')}` });
    }

    const recordDate = date || new Date().toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}/.test(recordDate)) {
      return res.status(400).json({ error: 'date must be YYYY-MM-DD' });
    }

    const result = db.prepare(`
      INSERT INTO pet_records (pet_name, record_type, date, value, notes, next_due, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      pet_name || 'Chat',
      record_type,
      recordDate,
      value || null,
      notes || null,
      next_due || null,
      created_by
    );

    const record = db.prepare('SELECT * FROM pet_records WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ record });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// DELETE /:id — Remove record
router.delete('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
    const result = db.prepare('DELETE FROM pet_records WHERE id = ?').run(id);
    if (result.changes === 0) return res.status(404).json({ error: 'Record not found' });
    res.json({ message: 'Record deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
