const router = require('express').Router();
const db = require('../db');

router.get('/', (req, res) => {
  try {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const since = weekAgo.toISOString();

    const logsThisWeek = db.prepare("SELECT * FROM logs WHERE completed_at >= ?").all(since);
    const damienTasks = logsThisWeek.filter(l => l.done_by === 'damien').length;
    const lucieTasks = logsThisWeek.filter(l => l.done_by === 'lucie').length;
    const totalMinutes = logsThisWeek.reduce((s, l) => s + (l.minutes || 0), 0);

    const expensesThisWeek = db.prepare("SELECT * FROM expenses WHERE date >= ?").all(since.slice(0, 10));
    const totalExpenses = expensesThisWeek.reduce((s, e) => s + (e.amount || 0), 0);

    res.json({
      total_tasks: damienTasks + lucieTasks,
      damien_tasks: damienTasks,
      lucie_tasks: lucieTasks,
      total_minutes: totalMinutes,
      total_expenses: Math.round(totalExpenses * 100) / 100,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
