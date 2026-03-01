const router = require('express').Router();
const db = require('../db');

router.get('/:taskId', (req, res) => {
  try {
    const taskId = parseInt(req.params.taskId, 10);
    const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const lastLog = db.prepare('SELECT done_by FROM logs WHERE task_id = ? ORDER BY completed_at DESC LIMIT 1').get(taskId);
    const lastDoneBy = lastLog?.done_by || null;

    let suggestion = null;
    if (task.assigned_to === 'alternate') {
      suggestion = lastDoneBy === 'damien' ? 'lucie' : 'damien';
    } else if (task.assigned_to === 'anyone') {
      // Count recent completions for fairness
      const counts = db.prepare(`
        SELECT done_by, COUNT(*) as c FROM logs
        WHERE task_id = ? AND completed_at > datetime('now', '-60 days')
        GROUP BY done_by
      `).all(taskId);
      const damienCount = counts.find(c => c.done_by === 'damien')?.c || 0;
      const lucieCount = counts.find(c => c.done_by === 'lucie')?.c || 0;
      suggestion = damienCount <= lucieCount ? 'damien' : 'lucie';
    }

    res.json({ suggestion, last_done_by: lastDoneBy });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
