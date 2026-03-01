const router = require('express').Router();
const db = require('../db');

const USERS = ['damien', 'lucie'];

function getLastLogPerTask() {
  const rows = db.prepare(`
    SELECT task_id, done_by, completed_at FROM (
      SELECT task_id, done_by, completed_at,
        ROW_NUMBER() OVER (PARTITION BY task_id ORDER BY completed_at DESC, id DESC) as rn
      FROM logs
    ) WHERE rn = 1
  `).all();
  const map = {};
  for (const r of rows) {
    map[r.task_id] = { done_by: r.done_by, completed_at: r.completed_at };
  }
  return map;
}

// GET / — Query param: ?user=damien
router.get('/', (req, res) => {
  try {
    const user = req.query.user;
    if (!user || typeof user !== 'string') {
      return res.status(400).json({ error: 'user est requis' });
    }
    if (!USERS.includes(user)) {
      return res.status(400).json({ error: 'user doit être damien ou lucie' });
    }

    const today = new Date().toISOString().slice(0, 10);
    const todayEnd = `${today} 23:59:59`;
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    sevenDaysAgo.setHours(0, 0, 0, 0);
    const weekStart = sevenDaysAgo.toISOString().slice(0, 19).replace('T', ' ');

    const lastLogMap = getLastLogPerTask();

    // Overdue: tasks with frequency_days where last_done + frequency_days < today
    const recurringTasks = db.prepare(`
      SELECT id, name, frequency_days, assigned_to, created_at, first_due_date, alternate_first
      FROM tasks
      WHERE active = 1 AND frequency_days IS NOT NULL
    `).all();

    const overdue = [];
    const dueToday = [];
    const upcoming = [];

    const todayDate = new Date(today);
    const upcomingLimit = new Date(today);
    upcomingLimit.setDate(upcomingLimit.getDate() + 7);
    const upcomingLimitStr = upcomingLimit.toISOString().slice(0, 10);

    // Also check for active reschedules
    const activeReschedules = {};
    const rescheduleRows = db.prepare(`
      SELECT task_id, new_date FROM reschedules
      WHERE date(new_date) >= date(?)
      ORDER BY created_at DESC
    `).all(today);
    for (const r of rescheduleRows) {
      if (!activeReschedules[r.task_id]) activeReschedules[r.task_id] = r.new_date;
    }

    // Check for active cancellations (cancelled today = skip this cycle)
    const activeCancellations = {};
    const cancelRows = db.prepare(`
      SELECT task_id, cancelled_at FROM task_cancellations
      WHERE date(cancelled_at) = date(?)
    `).all(today);
    for (const c of cancelRows) {
      activeCancellations[c.task_id] = true;
    }

    for (const task of recurringTasks) {
      const last = lastLogMap[task.id];

      // Skip if cancelled today
      if (activeCancellations[task.id]) continue;

      let refDateOnly;
      if (last) {
        refDateOnly = last.completed_at.slice(0, 10);
      } else if (task.first_due_date) {
        const anchor = new Date(task.first_due_date);
        anchor.setDate(anchor.getDate() - task.frequency_days);
        refDateOnly = anchor.toISOString().slice(0, 10);
      } else {
        refDateOnly = (task.created_at || today).slice(0, 10);
      }

      // Check if rescheduled
      const rescheduledTo = activeReschedules[task.id];
      let dueDate;
      if (rescheduledTo) {
        dueDate = new Date(rescheduledTo);
      } else {
        dueDate = new Date(refDateOnly);
        dueDate.setDate(dueDate.getDate() + task.frequency_days);
      }
      const dueDateStr = dueDate.toISOString().slice(0, 10);

      const daysOverdue = Math.floor((todayDate - dueDate) / (24 * 60 * 60 * 1000));
      const isOverdue = dueDateStr < today;
      const isDueToday = dueDateStr === today;
      const isUpcoming = dueDateStr > today && dueDateStr <= upcomingLimitStr;

      if (isOverdue) {
        overdue.push({
          task_id: task.id,
          task_name: task.name,
          days_overdue: daysOverdue,
          last_done_by: last ? last.done_by : null
        });
      }

      if (isDueToday) {
        const yourTurn = task.assigned_to === 'alternate'
          ? (!last ? (task.alternate_first || 'damien') === user : last.done_by !== user)
          : (task.assigned_to === user || task.assigned_to === 'anyone');
        dueToday.push({
          task_id: task.id,
          task_name: task.name,
          assigned_to: task.assigned_to,
          your_turn: yourTurn
        });
      }

      if (isUpcoming) {
        const daysUntil = Math.floor((dueDate - todayDate) / (24 * 60 * 60 * 1000));
        upcoming.push({
          task_id: task.id,
          task_name: task.name,
          due_date: dueDateStr,
          days_until: daysUntil,
          assigned_to: task.assigned_to
        });
      }
    }

    upcoming.sort((a, b) => a.due_date.localeCompare(b.due_date) || a.task_name.localeCompare(b.task_name));

    // Requests pending for this user
    const requestsPending = db.prepare(`
      SELECT r.*, t.name as task_name
      FROM requests r
      JOIN tasks t ON t.id = r.task_id
      WHERE r.assigned_to = ? AND r.status = 'pending'
      ORDER BY r.created_at DESC
    `).all(user);

    // Recent: last 10 logs, newest first
    const recent = db.prepare(`
      SELECT l.*, t.name as task_name
      FROM logs l
      JOIN tasks t ON t.id = l.task_id
      ORDER BY l.completed_at DESC
      LIMIT 10
    `).all();

    // Weekly summary for this user
    const weeklyRows = db.prepare(`
      SELECT SUM(minutes) as minutes, COUNT(*) as tasks_done
      FROM logs
      WHERE done_by = ? AND completed_at >= ?
    `).get(user, weekStart);
    const weeklyMinutes = weeklyRows?.minutes || 0;
    const weeklyTasksDone = weeklyRows?.tasks_done || 0;
    const weekly_summary = {
      minutes: weeklyMinutes,
      tasks_done: weeklyTasksDone
    };

    res.json({
      user,
      overdue,
      due_today: dueToday,
      upcoming,
      requests_pending: requestsPending,
      recent,
      weekly_summary
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
