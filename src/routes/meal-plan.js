const router = require('express').Router();
const db = require('../db');

const MEAL_TYPES = ['lunch', 'dinner', 'breakfast', 'snack'];
const COOK_OPTIONS = ['damien', 'lucie'];

// GET /?from=YYYY-MM-DD&to=YYYY-MM-DD — Returns { meals } with joined recipe titles
router.get('/', (req, res) => {
  try {
    const from = req.query.from;
    const to = req.query.to;

    let meals;
    if (from && to) {
      const dateCheck = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateCheck.test(from) || !dateCheck.test(to)) {
        return res.status(400).json({ error: 'from and to must be YYYY-MM-DD' });
      }
      meals = db.prepare(`
        SELECT mp.*, r.title AS recipe_title
        FROM meal_plan mp
        LEFT JOIN recipes r ON r.id = mp.recipe_id
        WHERE mp.date >= ? AND mp.date <= ?
        ORDER BY mp.date ASC, mp.meal_type ASC
      `).all(from, to);
    } else {
      meals = db.prepare(`
        SELECT mp.*, r.title AS recipe_title
        FROM meal_plan mp
        LEFT JOIN recipes r ON r.id = mp.recipe_id
        ORDER BY mp.date DESC, mp.meal_type ASC
      `).all();
    }
    res.json({ meals });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST / — Create meal plan entry
router.post('/', (req, res) => {
  try {
    const { date, meal_type, recipe_id, custom_meal, cook, notes } = req.body;

    if (!date || typeof date !== 'string') return res.status(400).json({ error: 'date is required' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: 'date must be YYYY-MM-DD' });
    if (!meal_type || !MEAL_TYPES.includes(meal_type)) return res.status(400).json({ error: `meal_type must be one of: ${MEAL_TYPES.join(', ')}` });

    if (!recipe_id && !custom_meal) return res.status(400).json({ error: 'recipe_id or custom_meal is required' });

    if (recipe_id !== undefined && recipe_id !== null) {
      const recipe = db.prepare('SELECT id FROM recipes WHERE id = ?').get(parseInt(recipe_id, 10));
      if (!recipe) return res.status(400).json({ error: 'Recipe not found' });
    }

    if (cook !== undefined && cook !== null && !COOK_OPTIONS.includes(cook)) {
      return res.status(400).json({ error: `cook must be one of: ${COOK_OPTIONS.join(', ')}` });
    }

    const result = db.prepare(`
      INSERT INTO meal_plan (date, meal_type, recipe_id, custom_meal, cook, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      date,
      meal_type,
      recipe_id || null,
      custom_meal || null,
      cook || null,
      notes || null
    );

    const meal = db.prepare(`
      SELECT mp.*, r.title AS recipe_title
      FROM meal_plan mp
      LEFT JOIN recipes r ON r.id = mp.recipe_id
      WHERE mp.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({ meal });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') {
      if (err.message.includes('UNIQUE')) return res.status(400).json({ error: 'Un repas existe déjà pour cette date et ce type' });
      return res.status(400).json({ error: err.message });
    }
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// DELETE /:id — Remove meal plan entry
router.delete('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
    const result = db.prepare('DELETE FROM meal_plan WHERE id = ?').run(id);
    if (result.changes === 0) return res.status(404).json({ error: 'Meal not found' });
    res.json({ message: 'Meal deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
