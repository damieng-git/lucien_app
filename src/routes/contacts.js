const router = require('express').Router();
const db = require('../db');

const VISIBLE_TO_OPTIONS = ['damien', 'lucie', 'both'];

// GET / — Optional ?visible_to=damien filter
router.get('/', (req, res) => {
  try {
    const { visible_to } = req.query;
    let sql = 'SELECT * FROM contacts WHERE 1=1';
    const params = [];

    if (visible_to) {
      if (!VISIBLE_TO_OPTIONS.includes(visible_to)) {
        return res.status(400).json({ error: `visible_to must be one of: ${VISIBLE_TO_OPTIONS.join(', ')}` });
      }
      sql += ' AND (visible_to = ? OR visible_to = ?)';
      params.push(visible_to, 'both');
    }

    sql += ' ORDER BY name ASC';
    const contacts = db.prepare(sql).all(...params);
    res.json({ contacts });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST /
router.post('/', (req, res) => {
  try {
    const { name, relationship, birthday, phone, email, notes, visible_to } = req.body;

    if (!name || typeof name !== 'string') {
      return res.status(400).json({ error: 'name is required' });
    }
    const visibleToVal = visible_to || 'both';
    if (!VISIBLE_TO_OPTIONS.includes(visibleToVal)) {
      return res.status(400).json({ error: `visible_to must be one of: ${VISIBLE_TO_OPTIONS.join(', ')}` });
    }

    const stmt = db.prepare(`
      INSERT INTO contacts (name, relationship, birthday, phone, email, notes, visible_to)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      name.trim(),
      relationship || null,
      birthday || null,
      phone || null,
      email || null,
      notes || null,
      visibleToVal
    );
    const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ contact });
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
    const existing = db.prepare('SELECT * FROM contacts WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Contact not found' });

    const { name, relationship, birthday, phone, email, notes, visible_to } = req.body;
    const updates = [];
    const values = [];

    if (name !== undefined) {
      if (!name || typeof name !== 'string') return res.status(400).json({ error: 'name must be non-empty string' });
      updates.push('name = ?');
      values.push(name.trim());
    }
    if (relationship !== undefined) { updates.push('relationship = ?'); values.push(relationship || null); }
    if (birthday !== undefined) { updates.push('birthday = ?'); values.push(birthday || null); }
    if (phone !== undefined) { updates.push('phone = ?'); values.push(phone || null); }
    if (email !== undefined) { updates.push('email = ?'); values.push(email || null); }
    if (notes !== undefined) { updates.push('notes = ?'); values.push(notes || null); }
    if (visible_to !== undefined) {
      if (!VISIBLE_TO_OPTIONS.includes(visible_to)) return res.status(400).json({ error: `visible_to must be one of: ${VISIBLE_TO_OPTIONS.join(', ')}` });
      updates.push('visible_to = ?');
      values.push(visible_to);
    }

    if (updates.length === 0) return res.json({ contact: existing });
    values.push(id);
    db.prepare(`UPDATE contacts SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(id);
    res.json({ contact });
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
    const result = db.prepare('DELETE FROM contacts WHERE id = ?').run(id);
    if (result.changes === 0) return res.status(404).json({ error: 'Contact not found' });
    res.json({ message: 'Contact deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
