/* Maison — Accueil (index) page */

document.addEventListener('DOMContentLoaded', async () => {
  const currentUser = localStorage.getItem('maison_user');
  if (!currentUser) return;

  const userName = USERS[currentUser]?.name || currentUser.charAt(0).toUpperCase() + currentUser.slice(1);
  const greetingEl = document.querySelector('.page-title');
  if (greetingEl) greetingEl.textContent = `Bonjour ${userName}`;

  const today = new Date().toISOString().slice(0, 10);

  IndexPage.loadWeather();
  IndexPage.loadRetro();
  IndexPage.loadBonusCard(currentUser);

  try {
    const [myDayRes, balanceRes, tasksRes, logsTodayRes] = await Promise.all([
      fetch(`/api/my-day?user=${currentUser}`),
      fetch('/api/balance?days=7'),
      fetch('/api/tasks'),
      fetch(`/api/logs?from=${today}&to=${today}`)
    ]);

    if (!myDayRes.ok || !balanceRes.ok) throw new Error('API error');

    const myDay = await myDayRes.json();
    const balance = await balanceRes.json();
    const tasksData = await tasksRes.json();
    const logsTodayData = logsTodayRes.ok ? await logsTodayRes.json() : { logs: [] };

    const taskMap = {};
    for (const t of (tasksData.tasks || [])) {
      taskMap[t.id] = t;
    }

    const todayTaskIds = new Set((logsTodayData.logs || []).map(l => l.task_id));
    const allDue = [...(myDay.overdue || []), ...(myDay.due_today || [])];
    const doneCount = allDue.filter(t => todayTaskIds.has(t.task_id)).length;
    const totalCount = allDue.length;

    // Progress
    const progressCount = document.getElementById('progress-count');
    const progressFill = document.getElementById('progress-fill');
    if (progressCount) progressCount.textContent = `${doneCount} / ${totalCount} faites`;
    if (progressFill) progressFill.style.width = totalCount ? `${(doneCount / totalCount) * 100}%` : '0%';

    // Overdue section
    const overdueSection = document.getElementById('overdue-section');
    const overdueList = document.getElementById('overdue-list');
    if (overdueSection && overdueList) {
      const overdue = myDay.overdue || [];
      if (overdue.length > 0) {
        overdueSection.style.display = '';
        overdueSection.querySelector('.section-title').textContent = `En retard (${overdue.length})`;
        overdueList.innerHTML = overdue.map(t => {
          const task = taskMap[t.task_id];
          const mins = task?.estimated_minutes || 15;
          const label = App.getAssignmentLabel(task?.assigned_to || 'anyone', t.last_done_by);
          const daysText = t.days_overdue === 1 ? '1 jour de retard' : `${t.days_overdue} jours de retard`;
          const details = mins ? `~${mins} min · ${daysText}` : daysText;
          return `<div class="task-item" data-task-id="${escapeHtml(t.task_id)}">
            <div class="status-dot overdue"></div>
            <div class="task-info">
              <div class="task-name">${escapeHtml(t.task_name)}</div>
              <div class="task-details">${details} · <span class="task-label ${label.css}">${escapeHtml(label.text)}</span></div>
            </div>
            <div class="task-action-group">
              <button class="btn btn-primary btn-sm" onclick="App.quickLog('${escapeJsString(t.task_id)}','${escapeJsString(t.task_name)}',${mins},this)">Fait</button>
              <button class="btn btn-ghost btn-sm" onclick="App.rescheduleTask('${escapeJsString(t.task_id)}','${escapeJsString(t.task_name)}')">Reporter</button>
              <button class="btn btn-ghost btn-sm" onclick="App.cancelTask('${escapeJsString(t.task_id)}','${escapeJsString(t.task_name)}',this)">Annuler</button>
            </div>
          </div>`;
        }).join('');
      } else {
        overdueSection.style.display = 'none';
      }
    }

    // Today section
    const todaySection = document.getElementById('today-section');
    const todayList = document.getElementById('today-list');
    if (todaySection && todayList) {
      const dueToday = myDay.due_today || [];
      if (dueToday.length > 0) {
        todaySection.style.display = '';
        todaySection.querySelector('.section-title').textContent = `À faire aujourd'hui (${dueToday.length})`;
        todayList.innerHTML = dueToday.map(t => {
          const task = taskMap[t.task_id];
          const mins = task?.estimated_minutes || 15;
          let label;
          if (t.assigned_to === 'alternate') {
            label = t.your_turn ? { text: 'À moi (ton tour)', css: 'mine' } : { text: `À ${USERS[App.getOtherUser()]?.name} (son tour)`, css: 'theirs' };
          } else {
            label = App.getAssignmentLabel(t.assigned_to || task?.assigned_to || 'anyone', null);
          }
          const details = mins ? `~${mins} min` : '';
          const fullDetails = details + (label.text ? ` · <span class="task-label ${label.css}">${escapeHtml(label.text)}</span>` : '');
          return `<div class="task-item" data-task-id="${escapeHtml(t.task_id)}">
            <div class="status-dot due"></div>
            <div class="task-info">
              <div class="task-name">${escapeHtml(t.task_name)}</div>
              <div class="task-details">${fullDetails || '—'}</div>
            </div>
            <div class="task-action-group">
              <button class="btn btn-primary btn-sm" onclick="App.quickLog('${escapeJsString(t.task_id)}','${escapeJsString(t.task_name)}',${mins},this)">Fait</button>
              <button class="btn btn-ghost btn-sm" onclick="App.rescheduleTask('${escapeJsString(t.task_id)}','${escapeJsString(t.task_name)}')">Reporter</button>
              <button class="btn btn-ghost btn-sm" onclick="App.cancelTask('${escapeJsString(t.task_id)}','${escapeJsString(t.task_name)}',this)">Annuler</button>
            </div>
          </div>`;
        }).join('');
      } else {
        todaySection.style.display = 'none';
      }
    }

    // Tomorrow teaser
    const tomorrowSection = document.getElementById('tomorrow-section');
    const tomorrowText = document.getElementById('tomorrow-text');
    if (tomorrowSection && tomorrowText) {
      const upcoming = myDay.upcoming || [];
      const tomorrow = upcoming.filter(t => t.days_until === 1);
      if (tomorrow.length > 0) {
        tomorrowSection.style.display = '';
        const n = tomorrow.length;
        tomorrowText.textContent = n === 1
          ? tomorrow[0].task_name
          : `${tomorrow[0].task_name} + ${n - 1} autre${n > 2 ? 's' : ''}`;
      }
    }

    // Requests section
    const requestsSection = document.getElementById('requests-section');
    const requestsList = document.getElementById('requests-list');
    if (requestsSection && requestsList) {
      const requests = myDay.requests_pending || [];
      if (requests.length > 0) {
        requestsSection.style.display = '';
        requestsSection.querySelector('.section-title').textContent = `Demandes (${requests.length})`;
        requestsList.innerHTML = requests.map(r => {
          const requesterName = USERS[r.requested_by]?.name || r.requested_by;
          const avatarClass = r.requested_by === 'lucie' ? ' lucie' : '';
          return `<div class="request-block">
            <div class="flex items-center gap-10 mb-8">
              <div class="avatar${avatarClass}">${USERS[r.requested_by]?.initial || '?'}</div>
              <div class="flex-1">
                <div class="card-title">${escapeHtml(r.task_name)}</div>
                <div class="card-subtitle">${requesterName}${r.note ? ` — « ${escapeHtml(r.note)} »` : ''}</div>
              </div>
            </div>
            <div class="card-actions">
            <button class="btn btn-primary btn-sm" onclick="indexAcceptRequest(${r.id})">Accepter</button>
            <button class="btn btn-secondary btn-sm" onclick="indexDeclineRequest(${r.id})">Refuser</button>
            </div>
          </div>`;
        }).join('');
      } else {
        requestsSection.style.display = 'none';
      }
    }

    // Recent section
    const recentSection = document.getElementById('recent-section');
    const recentList = document.getElementById('recent-list');
    if (recentList) {
      const recent = (myDay.recent || []).slice(0, 6);
      recentList.innerHTML = recent.map(l => {
        const doerName = USERS[l.done_by]?.name || l.done_by;
        const time = App.formatTime(l.completed_at);
        const notePart = l.note ? ` · ${escapeHtml(l.note)}` : '';
        return `<div class="activity-item">
          <div class="status-dot done"></div>
          <div class="activity-content">
            <div class="activity-title">${escapeHtml(l.task_name)}</div>
            <div class="activity-time">${doerName} · ${time}${notePart}</div>
          </div>
        </div>`;
      }).join('');
    }

    // Balance effort
    const effortEl = document.getElementById('balance-effort');
    if (effortEl && balance.effort) {
      const e = balance.effort;
      const dm = e.damien?.minutes || 0;
      const lm = e.lucie?.minutes || 0;
      const total = dm + lm || 1;
      const diffMin = Math.abs(dm - lm);
      const leader = e.leader ? USERS[e.leader]?.name : null;
      const diffText = leader ? `${leader} fait ${formatMinutes(diffMin)} de plus` : 'Équilibré';
      effortEl.innerHTML = `
        <div class="balance-label">Effort</div>
        <div class="balance-row">
          <div class="balance-person">
            <div class="avatar">D</div>
            <span class="balance-person-name">Damien</span>
          </div>
          <span class="balance-value">${formatMinutes(dm)}</span>
        </div>
        <div class="balance-row">
          <div class="balance-person">
            <div class="avatar lucie">L</div>
            <span class="balance-person-name">Lucie</span>
          </div>
          <span class="balance-value">${formatMinutes(lm)}</span>
        </div>
        <div class="balance-bar-bg">
          <div class="balance-bar-fill damien" style="width: ${(dm / total) * 100}%"></div>
          <div class="balance-bar-fill lucie" style="width: ${(lm / total) * 100}%"></div>
        </div>
        <div class="balance-diff">${diffText}</div>
      `;
    }

    // Balance expenses
    const expensesEl = document.getElementById('balance-expenses');
    if (expensesEl && balance.expenses) {
      const ex = balance.expenses;
      const dAmount = ex.damien?.total_paid ?? ex.damien?.effective ?? 0;
      const lAmount = ex.lucie?.total_paid ?? ex.lucie?.effective ?? 0;
      const total = dAmount + lAmount || 1;
      const leader = ex.leader ? USERS[ex.leader]?.name : null;
      const diff = ex.difference_effective || 0;
      const diffText = leader && diff > 0 ? `${leader} dépense ${formatAmount(diff)} de plus` : 'Équilibré';
      expensesEl.innerHTML = `
        <div class="balance-label">Dépenses</div>
        <div class="balance-row">
          <div class="balance-person">
            <div class="avatar">D</div>
            <span class="balance-person-name">Damien</span>
          </div>
          <span class="balance-value">${formatAmount(dAmount)}</span>
        </div>
        <div class="balance-row">
          <div class="balance-person">
            <div class="avatar lucie">L</div>
            <span class="balance-person-name">Lucie</span>
          </div>
          <span class="balance-value">${formatAmount(lAmount)}</span>
        </div>
        <div class="balance-bar-bg">
          <div class="balance-bar-fill damien" style="width: ${(dAmount / total) * 100}%"></div>
          <div class="balance-bar-fill lucie" style="width: ${(lAmount / total) * 100}%"></div>
        </div>
        <div class="balance-diff">${diffText}</div>
      `;
    }

    // Theoretical balance
    try {
      const theoRes = await fetch('/api/balance/theoretical');
      if (theoRes.ok) {
        const theo = await theoRes.json();
        const theoEl = document.getElementById('balance-theoretical');
        if (theoEl) {
          const dm = theo.damien;
          const lm = theo.lucie;
          const total = dm.annual_minutes + lm.annual_minutes || 1;
          const diffH = theo.difference_hours;
          const leader = theo.leader ? USERS[theo.leader]?.name : null;
          const diffText = leader ? `${leader} fait ~${diffH}h/an de plus` : 'Parfaitement équilibré';

          const actualDm = balance.effort?.damien?.minutes || 0;
          const actualLm = balance.effort?.lucie?.minutes || 0;
          const actualTotal = actualDm + actualLm || 1;
          const actualPctD = Math.round((actualDm / actualTotal) * 100);
          const actualPctL = 100 - actualPctD;

          theoEl.innerHTML = `
            <div class="balance-label">Charge théorique</div>
            <div class="balance-row">
              <div class="balance-person">
                <div class="avatar">D</div>
                <span class="balance-person-name">Damien</span>
              </div>
              <span class="balance-value">${dm.annual_hours}h/an <span style="font-size:0.75rem;color:var(--text-muted)">(${dm.pct}%)</span></span>
            </div>
            <div class="balance-row">
              <div class="balance-person">
                <div class="avatar lucie">L</div>
                <span class="balance-person-name">Lucie</span>
              </div>
              <span class="balance-value">${lm.annual_hours}h/an <span style="font-size:0.75rem;color:var(--text-muted)">(${lm.pct}%)</span></span>
            </div>
            <div class="balance-bar-bg">
              <div class="balance-bar-fill damien" style="width: ${(dm.annual_minutes / total) * 100}%"></div>
              <div class="balance-bar-fill lucie" style="width: ${(lm.annual_minutes / total) * 100}%"></div>
            </div>
            <div class="balance-diff">${diffText}</div>
            <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border-light)">
              <div class="balance-label" style="margin-bottom:8px">Théorique vs Réel (30j)</div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:0.8125rem">
                <div style="text-align:center">
                  <div style="font-weight:600;color:var(--text)">Théorique</div>
                  <div style="color:var(--primary)">${dm.pct}% / ${lm.pct}%</div>
                </div>
                <div style="text-align:center">
                  <div style="font-weight:600;color:var(--text)">Réel</div>
                  <div style="color:var(--accent)">${actualPctD}% / ${actualPctL}%</div>
                </div>
              </div>
            </div>
          `;
        }
      }
    } catch { /* silent */ }

  } catch (err) {
    console.error('Index load error:', err);
  }
});

function escapeHtml(s) {
  if (!s) return '';
  const div = document.createElement('div');
  div.textContent = s;
  return div.innerHTML;
}

function escapeJsString(s) {
  if (!s) return '';
  return String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function formatMinutes(min) {
  const m = Math.round(min);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const mins = m % 60;
  return mins ? `${h}h${String(mins).padStart(2, '0')}` : `${h}h`;
}

function formatAmount(n) {
  return new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' €';
}

async function indexAcceptRequest(id) {
  try {
    const res = await fetch(`/api/requests/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'accepted' }) });
    if (res.ok) {
      App.showToast('Demande acceptée');
      location.reload();
    }
  } catch (e) { console.error(e); }
}

async function indexDeclineRequest(id) {
  try {
    const res = await fetch(`/api/requests/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'declined' }) });
    if (res.ok) {
      App.showToast('Demande refusée');
      location.reload();
    }
  } catch (e) { console.error(e); }
}

const IndexPage = {
  async loadWeather() {
    try {
      const res = await fetch('/api/weather');
      if (!res.ok) return;
      const data = await res.json();
      const cities = data.cities || [];
      if (cities.length === 0) return;
      const card = document.getElementById('weather-card');
      const container = document.getElementById('weather-cities');
      if (!card || !container) return;

      const hasData = cities.some(c => c.temp !== null);
      if (!hasData) return;

      card.style.display = '';
      container.innerHTML = cities.map(c => {
        if (c.temp === null) return `<div style="text-align:center"><div style="font-size:0.75rem;font-weight:600;color:var(--text-muted)">${escapeHtml(c.name)}</div><div style="color:var(--text-muted);font-size:0.8125rem">—</div></div>`;
        return `<div style="text-align:center">
          <div style="font-size:0.75rem;font-weight:600;color:var(--text-muted);margin-bottom:2px">${escapeHtml(c.name)}</div>
          <div style="font-size:1.5rem">${c.icon || '🌤️'}</div>
          <div style="font-weight:700;font-size:1rem">${Math.round(c.temp)}°C</div>
          <div style="font-size:0.6875rem;color:var(--text-secondary)">${escapeHtml(c.description)}</div>
        </div>`;
      }).join('');

      const firstSuggestion = cities.find(c => c.suggestion);
      if (firstSuggestion) {
        const el = document.getElementById('weather-suggestion');
        el.textContent = `💡 ${firstSuggestion.suggestion}`;
        el.style.display = '';
      }
    } catch { /* silent */ }
  },
  async loadRetro() {
    try {
      const res = await fetch('/api/weekly-retro');
      if (!res.ok) return;
      const data = await res.json();
      const totalEl = document.getElementById('retro-total');
      const minEl = document.getElementById('retro-minutes');
      const balEl = document.getElementById('retro-balance');
      const expEl = document.getElementById('retro-expenses');
      if (totalEl) totalEl.textContent = data.total_tasks;
      if (minEl) minEl.textContent = data.total_minutes;
      if (balEl) balEl.textContent = `D: ${data.damien_tasks} · L: ${data.lucie_tasks}`;
      if (expEl) expEl.textContent = `${data.total_expenses}€`;
    } catch { /* silent */ }
  },
  async loadBonusCard(user) {
    try {
      const [balRes, pendRes] = await Promise.all([
        fetch(`/api/bonus-points/balance?user=${user}`),
        fetch('/api/redemptions?status=pending')
      ]);
      if (!balRes.ok) return;
      const balData = await balRes.json();
      const pendData = pendRes.ok ? await pendRes.json() : { redemptions: [] };

      const section = document.getElementById('bonus-points-section');
      const countEl = document.getElementById('index-gem-count');
      const pendingEl = document.getElementById('index-gem-pending');
      if (!section) return;

      section.style.display = '';
      if (countEl) countEl.textContent = balData.available || 0;

      if (pendingEl) {
        const myPending = (pendData.redemptions || []).filter(r => r.fulfilled_by === user);
        if (myPending.length > 0) {
          pendingEl.textContent = `${myPending.length} récompense${myPending.length > 1 ? 's' : ''} à honorer`;
        }
      }
    } catch { /* silent */ }
  },
  async submitNewTask(e) {
    e.preventDefault();
    const form = e.target;
    const name = form.name.value.trim();
    if (!name) { App.showToast('Nom requis'); return; }

    const isOneOff = form.one_off?.checked;
    const slug = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'task-' + Date.now();

    const payload = {
      id: slug,
      name,
      category: form.category.value || 'Ménage',
      assigned_to: form.assigned_to.value || 'alternate',
      frequency_days: isOneOff ? null : (parseInt(form.frequency_days.value, 10) || 7),
      estimated_minutes: parseInt(form.estimated_minutes.value, 10) || 15,
      first_due_date: form.first_due_date?.value || null,
    };

    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        App.closeModal('add-task-modal');
        App.showToast('Tâche ajoutée ✓');
        form.reset();
        location.reload();
      } else {
        const data = await res.json().catch(() => ({}));
        App.showToast(data.error || 'Erreur');
      }
    } catch (err) {
      App.showToast('Erreur réseau');
    }
  }
};
