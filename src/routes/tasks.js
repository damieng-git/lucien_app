const router = require('express').Router();
const db = require('../db');
const { buildPartialUpdate, validators, validateRequired } = require('../helpers');

const ALLOWED_CATEGORIES = [
  'Cuisine & Repas',
  'Ménage',
  'Chambre & Linge de maison',
  'Salle de bain',
  'Linge',
  'Chat',
  'Courses & Achats',
  'Administratif & Organisation',
  'Entretien',
  'Charge mentale',
  'Autre'
];

const ASSIGNED_TO_OPTIONS = ['damien', 'lucie', 'alternate', 'anyone', 'together'];
const ID_REGEX = /^[a-zA-Z0-9-]{3,60}$/;

const TASK_FIELDS = {
  name: validators.nonEmptyString(100),
  category: validators.enumOf(ALLOWED_CATEGORIES),
  frequency_days: validators.nullable(validators.integer(1, 365)),
  estimated_minutes: validators.integer(1, 480),
  assigned_to: validators.enumOf(ASSIGNED_TO_OPTIONS),
  active: validators.boolean(),
  first_due_date: validators.nullable(validators.date()),
  alternate_first: validators.enumOf(['damien', 'lucie']),
};

// GET / — List active tasks (optional ?include=archived)
router.get('/', (req, res) => {
  try {
    const includeArchived = req.query.include === 'archived';
    const stmt = includeArchived
      ? db.prepare('SELECT * FROM tasks ORDER BY created_at DESC')
      : db.prepare('SELECT * FROM tasks WHERE active = 1 ORDER BY created_at DESC');
    const tasks = stmt.all();
    res.json({ tasks });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST / — Create task
router.post('/', (req, res) => {
  try {
    const { id, name, category, estimated_minutes, frequency_days, assigned_to, first_due_date, alternate_first } = req.body;

    if (!id || typeof id !== 'string' || !ID_REGEX.test(id)) {
      return res.status(400).json({ error: 'id doit contenir 3 à 60 caractères (lettres, chiffres, tirets)' });
    }

    const reqErr = validateRequired(req.body, ['name', 'category', 'estimated_minutes']);
    if (reqErr) return res.status(400).json({ error: reqErr });

    const nameCheck = TASK_FIELDS.name(name, 'name');
    if (nameCheck.error) return res.status(400).json({ error: nameCheck.error });

    const catCheck = TASK_FIELDS.category(category, 'category');
    if (catCheck.error) return res.status(400).json({ error: catCheck.error });

    const minsCheck = TASK_FIELDS.estimated_minutes(estimated_minutes, 'estimated_minutes');
    if (minsCheck.error) return res.status(400).json({ error: minsCheck.error });

    let freq = null;
    if (frequency_days !== undefined && frequency_days !== null) {
      const freqCheck = validators.integer(1, 365)(frequency_days, 'frequency_days');
      if (freqCheck.error) return res.status(400).json({ error: freqCheck.error });
      freq = freqCheck.value;
    }

    const assignTo = assigned_to ?? 'anyone';
    const assignCheck = TASK_FIELDS.assigned_to(assignTo, 'assigned_to');
    if (assignCheck.error) return res.status(400).json({ error: assignCheck.error });

    const existing = db.prepare('SELECT id FROM tasks WHERE id = ?').get(id);
    if (existing) {
      return res.status(400).json({ error: 'Un task avec cet id existe déjà' });
    }

    let firstDue = null;
    if (first_due_date) {
      const dueCheck = TASK_FIELDS.first_due_date(first_due_date, 'first_due_date');
      if (dueCheck.error) return res.status(400).json({ error: dueCheck.error });
      firstDue = dueCheck.value;
    }

    const altFirst = (assignCheck.value === 'alternate' && alternate_first === 'lucie') ? 'lucie' : 'damien';

    db.prepare(`
      INSERT INTO tasks (id, name, category, frequency_days, estimated_minutes, assigned_to, first_due_date, alternate_first)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, nameCheck.value, catCheck.value, freq, minsCheck.value, assignCheck.value, firstDue, altFirst);

    const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    res.status(201).json({ task });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') {
      return res.status(400).json({ error: err.message });
    }
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PUT /:id/restore — Set active=1 (must be before PUT /:id)
router.put('/:id/restore', (req, res) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Task non trouvé' });
    }
    db.prepare('UPDATE tasks SET active = 1 WHERE id = ?').run(id);
    const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    res.json({ task });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PUT /:id — Update task (partial update)
router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Task non trouvé' });
    }

    const result = buildPartialUpdate('tasks', 'id', id, req.body, TASK_FIELDS);

    if (result.error) return res.status(400).json({ error: result.error });
    if (result.noop) return res.json({ task: existing });

    db.prepare(result.sql).run(...result.params);
    const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    res.json({ task });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// DELETE /:id — Archive (set active=0)
router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT id FROM tasks WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Task non trouvé' });
    }
    db.prepare('UPDATE tasks SET active = 0 WHERE id = ?').run(id);
    res.json({ message: 'Tâche archivée' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
