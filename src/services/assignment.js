/* Smart task assignment — auto-balance based on effort */

function suggestAssignee(db, taskId) {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const since = thirtyDaysAgo.toISOString().slice(0, 10);

  const efforts = db.prepare(`
    SELECT done_by, SUM(minutes) as total_minutes
    FROM logs
    WHERE completed_at >= ?
    GROUP BY done_by
  `).all(since);

  const effortMap = {};
  for (const e of efforts) {
    effortMap[e.done_by] = e.total_minutes || 0;
  }

  const damien = effortMap['damien'] || 0;
  const lucie = effortMap['lucie'] || 0;
  const diff = Math.abs(damien - lucie);

  if (diff < 30) {
    return { assignee: null, reason: 'Effort équilibré ce mois-ci' };
  }

  const suggested = damien < lucie ? 'damien' : 'lucie';
  const other = suggested === 'damien' ? 'Lucie' : 'Damien';
  const suggestedName = suggested === 'damien' ? 'Damien' : 'Lucie';

  return {
    assignee: suggested,
    reason: `${other} a fait ${diff} min de plus ce mois-ci`,
  };
}

module.exports = { suggestAssignee };
