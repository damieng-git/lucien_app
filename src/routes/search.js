const router = require('express').Router();
const db = require('../db');

router.get('/', (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (q.length < 2) return res.json({ results: [] });
    const pattern = `%${q}%`;

    const tasks = db.prepare("SELECT id, name AS title, 'task' AS type, category AS subtitle FROM tasks WHERE name LIKE ? AND active = 1 LIMIT 5").all(pattern);
    const contacts = db.prepare("SELECT id, name AS title, 'contact' AS type, relationship AS subtitle FROM contacts WHERE name LIKE ? LIMIT 5").all(pattern);
    const lists = db.prepare("SELECT id, title, 'list' AS type, icon AS subtitle FROM shared_lists WHERE title LIKE ? LIMIT 5").all(pattern);
    const events = db.prepare("SELECT id, title, 'event' AS type, type AS subtitle FROM events WHERE title LIKE ? LIMIT 5").all(pattern);
    const recipes = db.prepare("SELECT id, title, 'recipe' AS type, '' AS subtitle FROM recipes WHERE title LIKE ? LIMIT 5").all(pattern);

    const results = [...tasks, ...contacts, ...lists, ...events, ...recipes].slice(0, 15);
    res.json({ results });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
