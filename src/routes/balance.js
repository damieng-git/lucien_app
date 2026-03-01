const router = require('express').Router();
const db = require('../db');

function parsePeriod(query) {
  const { days, month } = query;
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  const todayStr = today.toISOString().slice(0, 19).replace('T', ' ');

  if (month) {
    const match = month.match(/^(\d{4})-(\d{2})$/);
    if (!match) return { error: 'month doit être au format YYYY-MM' };
    const [, year, m] = match;
    const lastDay = new Date(parseInt(year, 10), parseInt(m, 10), 0).getDate();
    const from = `${year}-${m}-01 00:00:00`;
    const to = `${year}-${m}-${String(lastDay).padStart(2, '0')} 23:59:59`;
    return { from, to };
  }

  const d = parseInt(days || 30, 10);
  if (isNaN(d) || d < 1 || d > 365) {
    return { error: 'days doit être entre 1 et 365' };
  }
  const fromDate = new Date(today);
  fromDate.setDate(fromDate.getDate() - d);
  fromDate.setHours(0, 0, 0, 0);
  const from = fromDate.toISOString().slice(0, 19).replace('T', ' ');
  return { from, to: todayStr };
}

function computeExpenseBalance(expenses) {
  const paid = { damien: 0, lucie: 0 };
  const effective = { damien: 0, lucie: 0 };
  const other = { damien: 'lucie', lucie: 'damien' };

  for (const e of expenses) {
    const amount = e.amount;
    const ratio = e.split_ratio ?? 0;
    paid[e.paid_by] = (paid[e.paid_by] || 0) + amount;
    effective[e.paid_by] = (effective[e.paid_by] || 0) + (1 - ratio) * amount;
    effective[other[e.paid_by]] = (effective[other[e.paid_by]] || 0) + ratio * amount;
  }

  const damienEffective = effective.damien || 0;
  const lucieEffective = effective.lucie || 0;
  const diffEffective = damienEffective - lucieEffective;
  const settlementAmount = Math.abs(diffEffective) / 2;
  const settlement = settlementAmount > 0
    ? {
        from: diffEffective > 0 ? 'lucie' : 'damien',
        to: diffEffective > 0 ? 'damien' : 'lucie',
        amount: Math.round(settlementAmount * 100) / 100
      }
    : { from: null, to: null, amount: 0 };

  return {
    damien: {
      total_paid: Math.round((paid.damien || 0) * 100) / 100,
      effective: Math.round(damienEffective * 100) / 100
    },
    lucie: {
      total_paid: Math.round((paid.lucie || 0) * 100) / 100,
      effective: Math.round(lucieEffective * 100) / 100
    },
    difference_effective: Math.round(Math.abs(diffEffective) * 100) / 100,
    leader: diffEffective > 0 ? 'damien' : diffEffective < 0 ? 'lucie' : null,
    settlement
  };
}

// GET / — Query params: ?days=30 or ?month=2026-02
router.get('/', (req, res) => {
  try {
    const period = parsePeriod(req.query);
    if (period.error) {
      return res.status(400).json({ error: period.error });
    }

    const { from, to } = period;

    // Effort: logs in period, per user (minutes + task count)
    const effortRows = db.prepare(`
      SELECT done_by, SUM(minutes) as minutes, COUNT(*) as tasks_done
      FROM logs
      WHERE completed_at >= ? AND completed_at <= ?
      GROUP BY done_by
    `).all(from, to);

    const damienEffort = effortRows.find(r => r.done_by === 'damien') || { minutes: 0, tasks_done: 0 };
    const lucieEffort = effortRows.find(r => r.done_by === 'lucie') || { minutes: 0, tasks_done: 0 };

    const damienMinutes = damienEffort.minutes || 0;
    const lucieMinutes = lucieEffort.minutes || 0;
    const differenceMinutes = Math.abs(damienMinutes - lucieMinutes);
    const effortLeader = damienMinutes > lucieMinutes ? 'damien' : lucieMinutes > damienMinutes ? 'lucie' : null;

    const effort = {
      damien: { minutes: damienMinutes, tasks_done: damienEffort.tasks_done || 0 },
      lucie: { minutes: lucieMinutes, tasks_done: lucieEffort.tasks_done || 0 },
      difference_minutes: differenceMinutes,
      leader: effortLeader
    };

    // Expenses: same period
    const expenses = db.prepare(`
      SELECT * FROM expenses WHERE date >= ? AND date <= ?
    `).all(from, to);

    const expensesBalance = computeExpenseBalance(expenses);

    res.json({
      period: { from, to },
      effort,
      expenses: expensesBalance
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
