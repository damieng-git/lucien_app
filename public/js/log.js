/* Maison — Toutes les tâches (log) page */

function frequencyText(days) {
  if (!days || days < 1) return '';
  if (days === 1) return 'Quotidien';
  if (days >= 3 && days <= 4) return '2x/semaine';
  if (days === 7) return 'Hebdo';
  if (days === 14) return 'Bimensuel';
  if (days === 30) return 'Mensuel';
  if (days === 90) return 'Trimestriel';
  if (days === 180) return 'Semestriel';
  if (days === 365) return 'Annuel';
  return `Tous les ${days} jours`;
}

const LogPage = {
  currentUser: null,
  activePerson: null,
  activeCategory: '',
  tasks: [],
  logs: [],
  lastLogByTask: {},
  enriched: [],

  async init() {
    this.currentUser = localStorage.getItem('maison_user');
    if (!this.currentUser) return;

    this.activePerson = this.currentUser;

    try {
      const [tasksRes, logsRes] = await Promise.all([
        fetch('/api/tasks'),
        fetch('/api/logs?days=60')
      ]);

      if (!tasksRes.ok || !logsRes.ok) throw new Error('API error');

      const tasksData = await tasksRes.json();
      const logsData = await logsRes.json();

      this.tasks = (tasksData.tasks || []).filter(t => t.active);
      this.logs = logsData.logs || [];

      // Build last log per task (most recent)
      this.lastLogByTask = {};
      for (const log of this.logs) {
        if (!this.lastLogByTask[log.task_id] || log.completed_at > this.lastLogByTask[log.task_id].completed_at) {
          this.lastLogByTask[log.task_id] = log;
        }
      }

      this.enrichAndRender();
      this.bindFilters();
      this.syncPersonChips();
    } catch (err) {
      console.error('Log page load error:', err);
    }
  },

  enrichTasks() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dayMs = 24 * 60 * 60 * 1000;

    return this.tasks
      .filter(t => t.frequency_days != null)
      .map(task => {
        const lastLog = this.lastLogByTask[task.id];
        const refDate = lastLog
          ? new Date(lastLog.completed_at.slice(0, 10))
          : (task.created_at ? new Date(task.created_at.slice(0, 10)) : new Date(today));
        refDate.setHours(0, 0, 0, 0);

        const daysSince = Math.floor((today - refDate) / dayMs);
        const daysUntil = task.frequency_days - daysSince;

        let status = 'never';
        if (lastLog != null) {
          if (daysSince > task.frequency_days) status = 'overdue';
          else if (daysSince >= task.frequency_days - 1) status = 'due';
          else status = 'ok';
        } else if (task.created_at) {
          if (daysUntil <= 0) status = 'overdue';
          else if (daysUntil <= 1) status = 'due';
          else status = 'ok';
        }

        let yourTurn = false;
        if (task.assigned_to === 'alternate') {
          if (!lastLog) yourTurn = true;
          else yourTurn = lastLog.done_by !== this.currentUser;
        }

        return {
          ...task,
          lastDone: lastLog,
          daysSince,
          daysUntil,
          status,
          yourTurn
        };
      });
  },

  passesPersonFilter(task) {
    const p = this.activePerson;
    if (task.assigned_to === p) return true;
    if (task.assigned_to === 'anyone' || task.assigned_to === 'together') return true;
    if (task.assigned_to === 'alternate') {
      if (task.yourTurn && p === this.currentUser) return true;
      if (!task.yourTurn && p !== this.currentUser) return true;
    }
    return false;
  },

  passesCategoryFilter(task) {
    if (!this.activeCategory) return true;
    return task.category === this.activeCategory;
  },

  getFilteredAndSorted() {
    const enriched = this.enrichTasks();
    const filtered = enriched.filter(
      t => this.passesPersonFilter(t) && this.passesCategoryFilter(t)
    );
    const overdue = filtered.filter(t => t.status === 'overdue');
    const due = filtered.filter(t => t.status === 'due');
    const upcoming = filtered.filter(t => t.status === 'ok' || t.status === 'never');
    return { overdue, due, upcoming };
  },

  renderTaskItemSimple(task, showFullActions) {
    const freq = frequencyText(task.frequency_days);
    const lastLog = this.lastLogByTask[task.id];
    const label = task.assigned_to === 'alternate'
      ? (task.yourTurn ? { text: 'À moi (ton tour)', css: 'mine' } : { text: `À ${USERS[App.getOtherUser()]?.name} (son tour)`, css: 'theirs' })
      : App.getAssignmentLabel(task.assigned_to, lastLog?.done_by);

    const parts = [`~${task.estimated_minutes || 0} min`, freq];
    if (task.status === 'overdue' && task.daysUntil != null && task.daysUntil < 0) {
      const d = -task.daysUntil;
      parts.push(d === 1 ? '1j retard' : `${d}j retard`);
    } else if (task.daysUntil != null && task.daysUntil > 0) {
      parts.push(task.daysUntil === 1 ? 'Dans 1 jour' : `Dans ${task.daysUntil} jours`);
    }
    parts.push(`<span class="task-label ${label.css}">${escapeHtml(label.text)}</span>`);

    const detailsHtml = parts.map(p => p.startsWith('<') ? p : `<span>${p}</span>`).join('<span class="task-detail-sep"></span>');
    const escapedId = escapeJsString(task.id);
    const escapedName = escapeJsString(task.name);
    const mins = task.estimated_minutes || 15;
    const statusDot = task.status === 'overdue' ? 'overdue' : task.status === 'due' ? 'due' : 'ok';

    const actions = showFullActions
      ? `<div class="task-action-group">
          <button class="btn btn-primary btn-sm" onclick="App.quickLog('${escapedId}','${escapedName}',${mins},this)">Fait</button>
          <button class="btn btn-ghost btn-sm" onclick="App.rescheduleTask('${escapedId}','${escapedName}')">Reporter</button>
          <button class="btn btn-ghost btn-sm" onclick="App.cancelTask('${escapedId}','${escapedName}',this)">Annuler</button>
        </div>`
      : `<button class="btn btn-primary btn-sm" onclick="App.quickLog('${escapedId}','${escapedName}',${mins},this)">Fait</button>`;

    return `<div class="task-item" data-task-id="${escapeHtml(task.id)}">
      <div class="status-dot ${statusDot}"></div>
      <div class="task-info">
        <div class="task-name">${escapeHtml(task.name)}</div>
        <div class="task-details">${detailsHtml}</div>
      </div>
      ${actions}
    </div>`;
  },

  enrichAndRender() {
    const { overdue, due, upcoming } = this.getFilteredAndSorted();

    const overdueSection = document.getElementById('overdue-section');
    const overdueList = document.getElementById('overdue-list');
    if (overdueSection && overdueList) {
      overdueSection.style.display = overdue.length ? '' : 'none';
      overdueList.innerHTML = overdue.map(t => this.renderTaskItemSimple(t, true)).join('');
    }

    const dueSection = document.getElementById('due-section');
    const dueList = document.getElementById('due-list');
    if (dueSection && dueList) {
      dueSection.style.display = due.length ? '' : 'none';
      dueList.innerHTML = due.map(t => this.renderTaskItemSimple(t, true)).join('');
    }

    const upcomingSection = document.getElementById('upcoming-section');
    const upcomingList = document.getElementById('upcoming-list');
    if (upcomingSection && upcomingList) {
      upcomingSection.style.display = upcoming.length ? '' : 'none';
      upcomingList.innerHTML = upcoming.map(t => this.renderTaskItemSimple(t, false)).join('');
    }
  },

  syncPersonChips() {
    document.querySelectorAll('.person-selector .person-chip').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.person === this.activePerson);
    });
  },

  bindFilters() {
    document.querySelectorAll('.person-selector .person-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        this.activePerson = btn.dataset.person;
        this.syncPersonChips();
        this.enrichAndRender();
      });
    });

    document.querySelectorAll('#category-chips .chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#category-chips .chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        this.activeCategory = chip.dataset.category || '';
        this.enrichAndRender();
      });
    });
  }
};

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

document.addEventListener('DOMContentLoaded', () => LogPage.init());
