const router = require('express').Router();
const db = require('../db');

router.get('/', (req, res) => {
  try {
    const projects = db.prepare(`
      SELECT p.*,
        (SELECT COUNT(*) FROM project_steps WHERE project_id = p.id) AS step_count,
        (SELECT COUNT(*) FROM project_steps WHERE project_id = p.id AND checked = 1) AS done_count
      FROM projects p
      ORDER BY p.status ASC, p.created_at DESC
    `).all();
    res.json({ projects });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.post('/', (req, res) => {
  try {
    const { title, icon, description, due_date, created_by, visible_to } = req.body;
    if (!title || !created_by) return res.status(400).json({ error: 'title et created_by requis' });
    const result = db.prepare(`
      INSERT INTO projects (title, icon, description, due_date, created_by, visible_to)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(title, icon || '📌', description || null, due_date || null, created_by, visible_to || 'both');
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ project });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.put('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Projet non trouvé' });

    const { title, icon, description, status, due_date, visible_to } = req.body;
    const updates = [];
    const values = [];
    if (title !== undefined) { updates.push('title = ?'); values.push(title); }
    if (icon !== undefined) { updates.push('icon = ?'); values.push(icon); }
    if (description !== undefined) { updates.push('description = ?'); values.push(description); }
    if (status !== undefined) { updates.push('status = ?'); values.push(status); }
    if (due_date !== undefined) { updates.push('due_date = ?'); values.push(due_date); }
    if (visible_to !== undefined) { updates.push('visible_to = ?'); values.push(visible_to); }

    if (updates.length === 0) return res.json({ project: existing });
    values.push(id);
    db.prepare(`UPDATE projects SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    res.json({ project });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    res.json({ message: 'Projet supprimé' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.get('/:id/steps', (req, res) => {
  try {
    const projectId = parseInt(req.params.id, 10);
    const steps = db.prepare('SELECT * FROM project_steps WHERE project_id = ? ORDER BY position ASC, id ASC').all(projectId);
    res.json({ steps });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.post('/:id/steps', (req, res) => {
  try {
    const projectId = parseInt(req.params.id, 10);
    const { title, assigned_to } = req.body;
    if (!title) return res.status(400).json({ error: 'title requis' });
    const maxPos = db.prepare('SELECT COALESCE(MAX(position), 0) AS mx FROM project_steps WHERE project_id = ?').get(projectId);
    const result = db.prepare(`
      INSERT INTO project_steps (project_id, title, assigned_to, position) VALUES (?, ?, ?, ?)
    `).run(projectId, title, assigned_to || null, (maxPos?.mx ?? 0) + 1);
    const step = db.prepare('SELECT * FROM project_steps WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ step });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.put('/:id/steps/:stepId', (req, res) => {
  try {
    const stepId = parseInt(req.params.stepId, 10);
    const { title, checked, assigned_to } = req.body;
    const updates = [];
    const values = [];
    if (title !== undefined) { updates.push('title = ?'); values.push(title); }
    if (checked !== undefined) { updates.push('checked = ?'); values.push(checked ? 1 : 0); }
    if (assigned_to !== undefined) { updates.push('assigned_to = ?'); values.push(assigned_to); }

    if (updates.length === 0) return res.json({ message: 'No changes' });
    values.push(stepId);
    db.prepare(`UPDATE project_steps SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    const step = db.prepare('SELECT * FROM project_steps WHERE id = ?').get(stepId);
    res.json({ step });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.delete('/:id/steps/:stepId', (req, res) => {
  try {
    const stepId = parseInt(req.params.stepId, 10);
    db.prepare('DELETE FROM project_steps WHERE id = ?').run(stepId);
    res.json({ message: 'Étape supprimée' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
