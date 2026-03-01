const router = require('express').Router();
const db = require('../db');
const { validators, validateRequired } = require('../helpers');

const CREATED_BY_OPTIONS = ['damien', 'lucie'];

function jsonString(val) {
  if (val === undefined || val === null) return { value: null };
  if (typeof val === 'string') return { value: val };
  if (Array.isArray(val) || typeof val === 'object') return { value: JSON.stringify(val) };
  return { error: 'ingredients/steps must be string or JSON array' };
}

// GET / — List all recipes
router.get('/', (req, res) => {
  try {
    const recipes = db.prepare('SELECT * FROM recipes ORDER BY title').all();
    res.json({ recipes });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST / — Create recipe
router.post('/', (req, res) => {
  try {
    const { title, servings, prep_time, cook_time, ingredients, steps, tags, source, rating, created_by } = req.body;

    const err = validateRequired(req.body, ['title', 'created_by']);
    if (err) return res.status(400).json({ error: err });
    if (!title || typeof title !== 'string') return res.status(400).json({ error: 'title is required' });
    if (!CREATED_BY_OPTIONS.includes(created_by)) return res.status(400).json({ error: `created_by must be one of: ${CREATED_BY_OPTIONS.join(', ')}` });

    const serv = servings !== undefined ? validators.integer(1, 100)(servings, 'servings') : { value: 2 };
    if (serv.error) return res.status(400).json({ error: serv.error });

    const prep = prep_time !== undefined ? validators.nullable(validators.integer(0, 999))(prep_time, 'prep_time') : { value: null };
    if (prep.error) return res.status(400).json({ error: prep.error });

    const cook = cook_time !== undefined ? validators.nullable(validators.integer(0, 999))(cook_time, 'cook_time') : { value: null };
    if (cook.error) return res.status(400).json({ error: cook.error });

    const ing = jsonString(ingredients);
    if (ing.error) return res.status(400).json({ error: ing.error });

    const stp = jsonString(steps);
    if (stp.error) return res.status(400).json({ error: stp.error });

    const rat = rating !== undefined && rating !== null ? validators.nullable(validators.integer(1, 5))(rating, 'rating') : { value: null };
    if (rat.error) return res.status(400).json({ error: rat.error });

    const result = db.prepare(`
      INSERT INTO recipes (title, servings, prep_time, cook_time, ingredients, steps, tags, source, rating, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      title.trim(),
      serv.value,
      prep.value,
      cook.value,
      ing.value,
      stp.value,
      typeof tags === 'string' ? tags : (tags ? JSON.stringify(tags) : null),
      typeof source === 'string' ? source : null,
      rat.value,
      created_by
    );

    const recipe = db.prepare('SELECT * FROM recipes WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ recipe });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PUT /:id — Update recipe
router.put('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
    const existing = db.prepare('SELECT * FROM recipes WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Recipe not found' });

    const { title, servings, prep_time, cook_time, ingredients, steps, tags, source, rating } = req.body;
    const updates = [];
    const values = [];

    if (title !== undefined) {
      if (!title || typeof title !== 'string') return res.status(400).json({ error: 'title must be non-empty string' });
      updates.push('title = ?');
      values.push(title.trim());
    }
    if (servings !== undefined) {
      const v = validators.integer(1, 100)(servings, 'servings');
      if (v.error) return res.status(400).json({ error: v.error });
      updates.push('servings = ?');
      values.push(v.value);
    }
    if (prep_time !== undefined) {
      const v = validators.nullable(validators.integer(0, 999))(prep_time, 'prep_time');
      if (v.error) return res.status(400).json({ error: v.error });
      updates.push('prep_time = ?');
      values.push(v.value);
    }
    if (cook_time !== undefined) {
      const v = validators.nullable(validators.integer(0, 999))(cook_time, 'cook_time');
      if (v.error) return res.status(400).json({ error: v.error });
      updates.push('cook_time = ?');
      values.push(v.value);
    }
    if (ingredients !== undefined) {
      const v = jsonString(ingredients);
      if (v.error) return res.status(400).json({ error: v.error });
      updates.push('ingredients = ?');
      values.push(v.value);
    }
    if (steps !== undefined) {
      const v = jsonString(steps);
      if (v.error) return res.status(400).json({ error: v.error });
      updates.push('steps = ?');
      values.push(v.value);
    }
    if (tags !== undefined) {
      updates.push('tags = ?');
      values.push(typeof tags === 'string' ? tags : (tags ? JSON.stringify(tags) : null));
    }
    if (source !== undefined) {
      updates.push('source = ?');
      values.push(typeof source === 'string' ? source : null);
    }
    if (rating !== undefined) {
      const v = validators.nullable(validators.integer(1, 5))(rating, 'rating');
      if (v.error) return res.status(400).json({ error: v.error });
      updates.push('rating = ?');
      values.push(v.value);
    }

    if (updates.length === 0) return res.json({ recipe: existing });
    values.push(id);
    db.prepare(`UPDATE recipes SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    const recipe = db.prepare('SELECT * FROM recipes WHERE id = ?').get(id);
    res.json({ recipe });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT') return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// DELETE /:id — Remove recipe
router.delete('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
    const result = db.prepare('DELETE FROM recipes WHERE id = ?').run(id);
    if (result.changes === 0) return res.status(404).json({ error: 'Recipe not found' });
    res.json({ message: 'Recipe deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
