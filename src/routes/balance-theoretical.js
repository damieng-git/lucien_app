const router = require('express').Router();
const db = require('../db');

function computeTheoreticalBalance() {
  const tasks = db.prepare(`
    SELECT id, name, category, frequency_days, estimated_minutes, assigned_to
    FROM tasks
    WHERE active = 1 AND frequency_days IS NOT NULL
  `).all();

  const result = { damien: 0, lucie: 0, together: 0, total_tasks: 0 };
  const byCategory = {};

  for (const t of tasks) {
    const annualOccurrences = 365 / t.frequency_days;
    const annualMinutes = Math.round(t.estimated_minutes * annualOccurrences);

    let dShare = 0, lShare = 0;
    switch (t.assigned_to) {
      case 'damien':
        dShare = annualMinutes;
        break;
      case 'lucie':
        lShare = annualMinutes;
        break;
      case 'alternate':
      case 'anyone':
        dShare = Math.round(annualMinutes / 2);
        lShare = Math.round(annualMinutes / 2);
        break;
      case 'together':
        dShare = annualMinutes;
        lShare = annualMinutes;
        result.together += annualMinutes;
        break;
    }

    result.damien += dShare;
    result.lucie += lShare;
    result.total_tasks++;

    const cat = t.category || 'Autre';
    if (!byCategory[cat]) byCategory[cat] = { damien: 0, lucie: 0 };
    byCategory[cat].damien += dShare;
    byCategory[cat].lucie += lShare;
  }

  const diff = Math.abs(result.damien - result.lucie);
  const leader = result.damien > result.lucie ? 'damien' : result.lucie > result.damien ? 'lucie' : null;
  const total = result.damien + result.lucie || 1;
  const pctDamien = Math.round((result.damien / total) * 100);
  const pctLucie = 100 - pctDamien;

  return {
    damien: { annual_minutes: result.damien, annual_hours: Math.round(result.damien / 60), pct: pctDamien },
    lucie: { annual_minutes: result.lucie, annual_hours: Math.round(result.lucie / 60), pct: pctLucie },
    together_annual_minutes: result.together,
    difference_minutes: diff,
    difference_hours: Math.round(diff / 60),
    leader,
    total_tasks: result.total_tasks,
    by_category: byCategory,
  };
}

router.get('/', (_req, res) => {
  try {
    res.json(computeTheoreticalBalance());
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
