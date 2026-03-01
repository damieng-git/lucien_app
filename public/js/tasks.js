/* Gérer les tâches — CRUD, category filter, one-off, archive/restore */

const TasksPage = {
  allTasks: [],
  filteredCategory: 'all',
  searchQuery: '',
  viewMode: 'cards',

  UNIT_MULTIPLIERS: { days: 1, weeks: 7, months: 30, quarters: 90, years: 365 },

  daysToUnit(days) {
    if (!days) return { value: 1, unit: 'weeks' };
    if (days % 365 === 0) return { value: days / 365, unit: 'years' };
    if (days % 90 === 0) return { value: days / 90, unit: 'quarters' };
    if (days % 30 === 0) return { value: days / 30, unit: 'months' };
    if (days % 7 === 0) return { value: days / 7, unit: 'weeks' };
    return { value: days, unit: 'days' };
  },

  unitToDays(value, unit) {
    return value * (this.UNIT_MULTIPLIERS[unit] || 1);
  },

  getFreqLabel(days) {
    if (!days) return 'Ponctuelle';
    const { value, unit } = this.daysToUnit(days);
    const labels = { days: ['jour', 'jours'], weeks: ['semaine', 'semaines'], months: ['mois', 'mois'], quarters: ['trimestre', 'trimestres'], years: ['an', 'ans'] };
    const l = labels[unit] || ['jour', 'jours'];
    if (value === 1 && unit === 'days') return 'Quotidien';
    if (value === 1 && unit === 'weeks') return 'Hebdo';
    if (value === 1 && unit === 'months') return 'Mensuel';
    if (value === 1 && unit === 'quarters') return 'Trimestriel';
    if (value === 1 && unit === 'years') return 'Annuel';
    return `Tous les ${value} ${value > 1 ? l[1] : l[0]}`;
  },

  slugify(s) {
    return (s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  },

  generateId(name) {
    return this.slugify(name) || 'task-' + Date.now();
  },

  async fetchTasks() {
    const res = await fetch('/api/tasks?include=archived');
    if (!res.ok) throw new Error('Erreur chargement des tâches');
    return res.json();
  },

  filterTasks() {
    let tasks = this.allTasks;
    if (this.filteredCategory !== 'all') {
      tasks = tasks.filter(t => t.category === this.filteredCategory);
    }
    if (this.searchQuery) {
      const q = this.searchQuery.toLowerCase();
      tasks = tasks.filter(t => t.name.toLowerCase().includes(q));
    }
    return tasks;
  },

  onSearch(query) {
    this.searchQuery = query.trim();
    this.renderCurrentView();
  },

  renderTaskItem(t, showArchiveBadge) {
    const archived = t.active === 0;
    const assignLabel = App.getAssignmentLabel ? App.getAssignmentLabel(t.assigned_to, t.last_done_by) : { text: '', css: '' };
    const freqLabel = this.getFreqLabel(t.frequency_days);

    return `
      <div class="task-item ${archived ? 'opacity-60' : ''}" style="padding:12px 16px;border-top:1px solid var(--border-light)">
        <div class="task-info" style="flex:1">
          <div class="task-name">${t.name}</div>
          <div class="task-details">
            <span>${t.estimated_minutes} min</span>
            <span class="task-detail-sep"></span>
            <span>${freqLabel}</span>
            ${t.first_due_date ? `<span class="task-detail-sep"></span><span>à partir du ${new Date(t.first_due_date + 'T00:00:00').toLocaleDateString('fr-FR', {day:'numeric',month:'short'})}</span>` : ''}
            ${assignLabel.text ? `<span class="task-detail-sep"></span><span class="task-label ${assignLabel.css}">${assignLabel.text}</span>` : ''}
            ${showArchiveBadge && archived ? '<span class="task-detail-sep"></span><span class="badge badge-due">Archivée</span>' : ''}
          </div>
        </div>
        <div class="task-action-group">
          ${archived
            ? `<button class="btn btn-primary btn-sm task-restore-btn" data-task-id="${t.id}">Restaurer</button>`
            : `<button class="btn btn-secondary btn-sm task-edit-btn" data-task-id="${t.id}">Modifier</button>
               <button class="btn btn-danger btn-sm task-archive-btn" data-task-id="${t.id}">Archiver</button>`
          }
        </div>
      </div>`;
  },

  renderTasks() {
    const container = document.getElementById('tasks-list');
    if (!container) return;

    const tasks = this.filterTasks();
    const activeTasks = tasks.filter(t => t.active !== 0);
    const archivedTasks = tasks.filter(t => t.active === 0);

    const activeByCategory = {};
    for (const t of activeTasks) {
      const cat = t.category || 'Autre';
      if (!activeByCategory[cat]) activeByCategory[cat] = [];
      activeByCategory[cat].push(t);
    }

    let html = '';
    const categories = Object.keys(activeByCategory).sort();

    for (const cat of categories) {
      const items = activeByCategory[cat];
      const icon = this.CAT_ICONS[cat] || '📋';
      const catId = 'cat-' + this.slugify(cat);

      html += `
        <div class="card" style="margin-bottom:12px">
          <button class="collapsible-header" data-target="${catId}" style="width:100%;text-align:left;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;cursor:pointer;background:none;border:none;font-size:1rem;font-family:var(--font);color:var(--text)">
            <span style="font-weight:600">${icon} ${cat}</span>
            <span style="display:flex;align-items:center;gap:8px">
              <span style="font-size:0.8125rem;color:var(--text-muted)">${items.length} tâche${items.length > 1 ? 's' : ''}</span>
              <span class="collapsible-arrow" style="color:var(--text-muted);font-size:0.75rem">▼</span>
            </span>
          </button>
          <div id="${catId}" class="collapsible-content">
            ${items.map(t => this.renderTaskItem(t, false)).join('')}
          </div>
        </div>`;
    }

    if (activeTasks.length === 0 && archivedTasks.length === 0) {
      html = '<div class="card"><div style="padding:16px;color:var(--text-muted)">Aucune tâche</div></div>';
    }

    if (archivedTasks.length > 0) {
      html += `
        <div class="card" style="margin-bottom:12px;margin-top:24px">
          <button class="collapsible-header" data-target="cat-archives" style="width:100%;text-align:left;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;cursor:pointer;background:none;border:none;font-size:1rem;font-family:var(--font);color:var(--text)">
            <span style="font-weight:600">🗄️ Archives</span>
            <span style="display:flex;align-items:center;gap:8px">
              <span style="font-size:0.8125rem;color:var(--text-muted)">${archivedTasks.length} tâche${archivedTasks.length > 1 ? 's' : ''}</span>
              <span class="collapsible-arrow" style="color:var(--text-muted);font-size:0.75rem">▶</span>
            </span>
          </button>
          <div id="cat-archives" class="collapsible-content" style="display:none">
            ${archivedTasks.map(t => this.renderTaskItem(t, true)).join('')}
          </div>
        </div>`;
    }

    container.innerHTML = html;
    this.wireButtons(container);
  },

  wireButtons(container) {
    container.querySelectorAll('.task-edit-btn').forEach(btn => {
      const task = this.allTasks.find(t => t.id === btn.dataset.taskId);
      if (task) btn.addEventListener('click', () => this.openModal(task));
    });

    container.querySelectorAll('.task-archive-btn').forEach(btn => {
      const task = this.allTasks.find(t => t.id === btn.dataset.taskId);
      if (task) btn.addEventListener('click', () => this.archiveTask(task));
    });

    container.querySelectorAll('.task-restore-btn').forEach(btn => {
      const task = this.allTasks.find(t => t.id === btn.dataset.taskId);
      if (task) btn.addEventListener('click', () => this.restoreTask(task));
    });

    container.querySelectorAll('.collapsible-header').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.target);
        if (target) {
          const hidden = target.style.display === 'none';
          target.style.display = hidden ? 'block' : 'none';
          btn.querySelector('.collapsible-arrow').textContent = hidden ? '▼' : '▶';
        }
      });
    });
  },

  openModal(task) {
    const titleEl = document.getElementById('task-modal-title');
    const nameEl = document.getElementById('task-name');
    const catEl = document.getElementById('task-category');
    const freqEl = document.getElementById('task-frequency');
    const timeEl = document.getElementById('task-time');
    const oneOffEl = document.getElementById('task-one-off');
    const assignRadios = document.querySelectorAll('input[name="task-assign"]');

    if (titleEl) titleEl.textContent = task ? 'Modifier la tâche' : 'Ajouter une tâche';

    if (nameEl) {
      nameEl.value = task ? task.name : '';
      nameEl.dataset.taskId = task ? task.id : '';
    }
    if (catEl) catEl.value = task ? task.category : 'Ménage';
    const unitEl = document.getElementById('task-freq-unit');
    if (freqEl && unitEl) {
      if (task && task.frequency_days) {
        const { value, unit } = this.daysToUnit(task.frequency_days);
        freqEl.value = value;
        unitEl.value = unit;
      } else {
        freqEl.value = 1;
        unitEl.value = 'weeks';
      }
      const isOneOff = task ? !task.frequency_days : false;
      freqEl.disabled = isOneOff;
      unitEl.disabled = isOneOff;
    }
    if (oneOffEl) {
      oneOffEl.checked = task ? !task.frequency_days : false;
    }
    const firstDueEl = document.getElementById('task-first-due');
    if (firstDueEl) {
      firstDueEl.value = task?.first_due_date || '';
      firstDueEl.disabled = oneOffEl?.checked || false;
    }
    if (timeEl) timeEl.value = task ? (task.estimated_minutes || 15) : 15;
    assignRadios.forEach(r => { r.checked = r.value === (task?.assigned_to || 'alternate'); });

    const altFirstRadios = document.querySelectorAll('input[name="alternate-first"]');
    altFirstRadios.forEach(r => { r.checked = r.value === (task?.alternate_first || 'damien'); });
    this.updateAlternateFirstVisibility();

    App.openModal('task-modal');
  },

  updateAlternateFirstVisibility() {
    const selected = document.querySelector('input[name="task-assign"]:checked');
    const group = document.getElementById('alternate-first-group');
    if (group) group.style.display = (selected?.value === 'alternate') ? 'block' : 'none';
  },

  async saveTask() {
    const nameEl = document.getElementById('task-name');
    const catEl = document.getElementById('task-category');
    const freqEl = document.getElementById('task-frequency');
    const timeEl = document.getElementById('task-time');
    const oneOffEl = document.getElementById('task-one-off');
    const assignEl = document.querySelector('input[name="task-assign"]:checked');

    const name = nameEl?.value?.trim();
    if (!name) {
      App.showToast('Nom requis');
      return;
    }

    const taskId = nameEl?.dataset?.taskId;
    const isNew = !taskId;
    const isOneOff = oneOffEl?.checked;

    const unitEl = document.getElementById('task-freq-unit');
    const firstDueEl = document.getElementById('task-first-due');
    const freqValue = parseInt(freqEl?.value, 10) || 1;
    const freqUnit = unitEl?.value || 'days';
    const freqDays = this.unitToDays(freqValue, freqUnit);

    const altFirstEl = document.querySelector('input[name="alternate-first"]:checked');
    const assignValue = assignEl?.value || 'alternate';

    const payload = {
      name,
      category: catEl?.value || 'Ménage',
      frequency_days: isOneOff ? null : freqDays,
      estimated_minutes: parseInt(timeEl?.value, 10) || 15,
      assigned_to: assignValue,
      first_due_date: firstDueEl?.value || null,
      alternate_first: assignValue === 'alternate' ? (altFirstEl?.value || 'damien') : 'damien',
    };

    try {
      const url = isNew ? '/api/tasks' : `/api/tasks/${taskId}`;
      const options = {
        method: isNew ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isNew ? { ...payload, id: this.generateId(name) } : payload)
      };
      const res = await fetch(url, options);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        App.showToast(data.error || 'Erreur');
        return;
      }
      App.closeModal('task-modal');
      App.showToast(isNew ? 'Tâche ajoutée ✓' : 'Tâche modifiée ✓');
      this.allTasks = (await this.fetchTasks()).tasks || [];
      this.renderTasks();
      this.loadFairnessGauge();
    } catch (err) {
      App.showToast('Erreur réseau');
    }
  },

  async archiveTask(task) {
    
    try {
      const res = await fetch(`/api/tasks/${task.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        App.showToast(data.error || 'Erreur');
        return;
      }
      App.showToast('Tâche archivée ✓');
      this.allTasks = (await this.fetchTasks()).tasks || [];
      this.renderTasks();
      this.loadFairnessGauge();
    } catch (err) {
      App.showToast('Erreur réseau');
    }
  },

  async restoreTask(task) {
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: 1 })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        App.showToast(data.error || 'Erreur');
        return;
      }
      App.showToast('Tâche restaurée ✓');
      this.allTasks = (await this.fetchTasks()).tasks || [];
      this.renderTasks();
      this.loadFairnessGauge();
    } catch (err) {
      App.showToast('Erreur réseau');
    }
  },

  wireCategoryChips() {
    document.querySelectorAll('#task-category-chips .chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#task-category-chips .chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        this.filteredCategory = chip.dataset.category || 'all';
        this.renderCurrentView();
      });
    });
  },

  wireOneOffToggle() {
    const oneOffEl = document.getElementById('task-one-off');
    const freqEl = document.getElementById('task-frequency');
    const unitEl = document.getElementById('task-freq-unit');
    const firstDueEl = document.getElementById('task-first-due');
    if (oneOffEl && freqEl) {
      oneOffEl.addEventListener('change', () => {
        freqEl.disabled = oneOffEl.checked;
        if (unitEl) unitEl.disabled = oneOffEl.checked;
        if (firstDueEl) firstDueEl.disabled = oneOffEl.checked;
      });
    }
  },

  async loadFairnessGauge() {
    try {
      const res = await fetch('/api/balance/theoretical');
      if (!res.ok) return;
      const data = await res.json();
      const dm = data.damien;
      const lm = data.lucie;
      const total = dm.annual_minutes + lm.annual_minutes || 1;

      const barD = document.getElementById('fairness-bar-d');
      const barL = document.getElementById('fairness-bar-l');
      const diffEl = document.getElementById('fairness-diff');
      const dHours = document.getElementById('fairness-d-hours');
      const lHours = document.getElementById('fairness-l-hours');

      if (barD) barD.style.width = `${(dm.annual_minutes / total) * 100}%`;
      if (barL) barL.style.width = `${(lm.annual_minutes / total) * 100}%`;
      if (dHours) dHours.textContent = `${dm.annual_hours}h/an (${dm.pct}%)`;
      if (lHours) lHours.textContent = `${lm.annual_hours}h/an (${lm.pct}%)`;

      if (diffEl) {
        const leader = data.leader;
        if (leader && data.difference_hours > 0) {
          const name = leader === 'damien' ? 'Damien' : 'Lucie';
          diffEl.textContent = `${name} +${data.difference_hours}h`;
          diffEl.style.color = data.difference_hours > 20 ? 'var(--danger)' : 'var(--text-muted)';
        } else {
          diffEl.textContent = 'Équilibré ✓';
          diffEl.style.color = 'var(--primary)';
        }
      }

      this.renderCategoryPies(data.by_category || {});
    } catch { /* silent */ }
  },

  CAT_ICONS: {
    'Cuisine & Repas': '🍳', 'Ménage': '🧹', 'Salle de bain': '🛁',
    'Linge': '🧺', 'Chambre & Linge de maison': '🛏️', 'Chat': '🐱',
    'Courses & Achats': '🛒', 'Administratif & Organisation': '📄',
    'Entretien': '🔧', 'Charge mentale': '🧠', 'Autre': '📋',
  },

  CAT_SHORT: {
    'Cuisine & Repas': 'Cuisine', 'Salle de bain': 'SdB',
    'Chambre & Linge de maison': 'Chambre', 'Courses & Achats': 'Courses',
    'Administratif & Organisation': 'Admin', 'Charge mentale': 'Mental',
  },

  renderCategoryPies(byCategory) {
    const container = document.getElementById('category-pies');
    if (!container) return;

    const cats = Object.keys(byCategory).sort();
    if (cats.length === 0) return;

    container.style.display = '';
    container.innerHTML = cats.map(cat => {
      const d = byCategory[cat].damien || 0;
      const l = byCategory[cat].lucie || 0;
      const catTotal = d + l || 1;
      const pctD = Math.round((d / catTotal) * 100);
      const icon = this.CAT_ICONS[cat] || '📋';
      const label = this.CAT_SHORT[cat] || cat;

      const catId = 'cat-' + this.slugify(cat);
      return `<div class="cat-pie" style="cursor:pointer" onclick="TasksPage.scrollToCategory('${catId}')">
        <div class="cat-pie-chart" style="background:conic-gradient(var(--primary) 0% ${pctD}%, var(--accent) ${pctD}% 100%)">
          <div class="cat-pie-icon">${icon}</div>
        </div>
        <div class="cat-pie-label">${label}</div>
        <div class="cat-pie-pct">${pctD}/${100 - pctD}</div>
      </div>`;
    }).join('');
  },

  scrollToCategory(catId) {
    const section = document.getElementById(catId);
    if (!section) return;

    if (section.style.display === 'none') {
      section.style.display = 'block';
      const arrow = section.parentElement.querySelector('.collapsible-arrow');
      if (arrow) arrow.textContent = '▼';
    }

    const card = section.closest('.card');
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      card.style.outline = '2px solid var(--primary)';
      card.style.outlineOffset = '2px';
      setTimeout(() => { card.style.outline = ''; card.style.outlineOffset = ''; }, 1500);
    }
  },

  /* ── Table view (desktop) ── */

  toggleView() {
    this.viewMode = this.viewMode === 'cards' ? 'table' : 'cards';
    const btn = document.getElementById('view-toggle');
    if (btn) btn.textContent = this.viewMode === 'cards' ? '☰' : '▦';
    this.renderCurrentView();
  },

  renderCurrentView() {
    const cardContainer = document.getElementById('tasks-list');
    const tableContainer = document.getElementById('tasks-table-wrap');
    if (this.viewMode === 'table') {
      if (cardContainer) cardContainer.style.display = 'none';
      if (tableContainer) { tableContainer.style.display = ''; this.renderTable(); }
    } else {
      if (cardContainer) cardContainer.style.display = '';
      if (tableContainer) tableContainer.style.display = 'none';
      this.renderTasks();
    }
  },

  ASSIGN_LABELS: {
    damien: 'Damien', lucie: 'Lucie', alternate: 'Alternance',
    anyone: 'N\'importe qui', together: 'Ensemble'
  },

  renderTable() {
    const container = document.getElementById('tasks-table-wrap');
    if (!container) return;

    const tasks = this.filterTasks();
    const active = tasks.filter(t => t.active !== 0);
    const archived = tasks.filter(t => t.active === 0);

    const byCategory = {};
    for (const t of active) {
      const cat = t.category || 'Autre';
      if (!byCategory[cat]) byCategory[cat] = [];
      byCategory[cat].push(t);
    }
    const categories = Object.keys(byCategory).sort();

    let html = `<table class="tasks-table card">
      <thead><tr>
        <th>Tâche</th>
        <th>Fréquence</th>
        <th>Durée</th>
        <th>Attribution</th>
        <th>Échéance</th>
        <th></th>
      </tr></thead><tbody>`;

    for (const cat of categories) {
      const icon = this.CAT_ICONS[cat] || '📋';
      html += `<tr class="cat-header"><td colspan="6">${icon} ${cat}</td></tr>`;

      for (const t of byCategory[cat]) {
        const { value, unit } = this.daysToUnit(t.frequency_days);
        html += `<tr data-task-id="${t.id}">
          <td><input class="inline-input" data-field="name" value="${this.escAttr(t.name)}"></td>
          <td style="white-space:nowrap">
            <input class="inline-input" data-field="freq-val" type="number" min="1" value="${t.frequency_days ? value : ''}" style="width:40px" ${t.frequency_days ? '' : 'disabled'}>
            <select class="inline-select" data-field="freq-unit" ${t.frequency_days ? '' : 'disabled'}>
              <option value="days" ${unit === 'days' ? 'selected' : ''}>j</option>
              <option value="weeks" ${unit === 'weeks' ? 'selected' : ''}>sem</option>
              <option value="months" ${unit === 'months' ? 'selected' : ''}>mois</option>
              <option value="quarters" ${unit === 'quarters' ? 'selected' : ''}>trim</option>
              <option value="years" ${unit === 'years' ? 'selected' : ''}>an</option>
            </select>
          </td>
          <td><input class="inline-input" data-field="minutes" type="number" min="1" value="${t.estimated_minutes || 15}" style="width:50px"> min</td>
          <td>
            <select class="inline-select" data-field="assigned_to">
              ${Object.entries(this.ASSIGN_LABELS).map(([k, v]) => `<option value="${k}" ${t.assigned_to === k ? 'selected' : ''}>${v}</option>`).join('')}
            </select>
          </td>
          <td><input class="inline-input" data-field="first_due_date" type="date" value="${t.first_due_date || ''}" style="width:130px"></td>
          <td style="white-space:nowrap">
            <button class="btn btn-ghost btn-sm" onclick="TasksPage.openModal(TasksPage.allTasks.find(t=>t.id==='${this.escAttr(t.id)}'))">✏️</button>
            <button class="btn btn-ghost btn-sm" onclick="TasksPage.archiveTask({id:'${this.escAttr(t.id)}'})">🗄️</button>
          </td>
        </tr>`;
      }
    }

    if (archived.length > 0) {
      html += `<tr class="cat-header"><td colspan="6">🗄️ Archives (${archived.length})</td></tr>`;
      for (const t of archived) {
        html += `<tr class="archived-row" data-task-id="${t.id}">
          <td>${this.escAttr(t.name)}</td>
          <td>${this.getFreqLabel(t.frequency_days)}</td>
          <td>${t.estimated_minutes || 0} min</td>
          <td>${this.ASSIGN_LABELS[t.assigned_to] || t.assigned_to}</td>
          <td>${t.first_due_date || '—'}</td>
          <td><button class="btn btn-ghost btn-sm" onclick="TasksPage.restoreTask({id:'${this.escAttr(t.id)}'})">↩️</button></td>
        </tr>`;
      }
    }

    html += '</tbody></table>';
    container.innerHTML = html;
    this.wireTableInlineEdits(container);
  },

  escAttr(s) {
    if (!s) return '';
    return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;');
  },

  wireTableInlineEdits(container) {
    let debounceTimers = {};

    container.querySelectorAll('.inline-input, .inline-select').forEach(input => {
      input.addEventListener('change', () => {
        const row = input.closest('tr');
        const taskId = row?.dataset?.taskId;
        if (!taskId) return;

        if (debounceTimers[taskId]) clearTimeout(debounceTimers[taskId]);
        debounceTimers[taskId] = setTimeout(() => this.saveInlineRow(taskId, row), 400);
      });
    });
  },

  async saveInlineRow(taskId, row) {
    const nameInput = row.querySelector('[data-field="name"]');
    const freqVal = row.querySelector('[data-field="freq-val"]');
    const freqUnit = row.querySelector('[data-field="freq-unit"]');
    const minsInput = row.querySelector('[data-field="minutes"]');
    const assignSelect = row.querySelector('[data-field="assigned_to"]');
    const dateInput = row.querySelector('[data-field="first_due_date"]');

    const freqDays = freqVal?.value ? this.unitToDays(parseInt(freqVal.value, 10) || 1, freqUnit?.value || 'days') : null;

    const payload = {
      name: nameInput?.value?.trim(),
      frequency_days: freqDays,
      estimated_minutes: parseInt(minsInput?.value, 10) || 15,
      assigned_to: assignSelect?.value || 'alternate',
      first_due_date: dateInput?.value || null,
    };

    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        row.style.background = 'var(--success-light)';
        setTimeout(() => { row.style.background = ''; }, 600);
        this.allTasks = (await this.fetchTasks()).tasks || [];
      } else {
        row.style.background = 'var(--danger-light)';
        setTimeout(() => { row.style.background = ''; }, 1000);
      }
    } catch {
      row.style.background = 'var(--danger-light)';
      setTimeout(() => { row.style.background = ''; }, 1000);
    }
  },

  async init() {
    this.wireCategoryChips();
    this.wireOneOffToggle();
    document.querySelectorAll('input[name="task-assign"]').forEach(r => {
      r.addEventListener('change', () => this.updateAlternateFirstVisibility());
    });
    document.getElementById('task-save-btn')?.addEventListener('click', () => this.saveTask());
    this.allTasks = (await this.fetchTasks()).tasks || [];
    this.renderCurrentView();
    this.loadFairnessGauge();
  }
};

document.addEventListener('DOMContentLoaded', () => TasksPage.init());
