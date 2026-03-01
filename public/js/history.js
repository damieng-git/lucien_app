/* Historique — Fetch logs, render, wire date filter and edit modal */

document.addEventListener('DOMContentLoaded', () => {
  let tasksCache = [];

  function formatDateFr(dateStr) {
    return new Date(dateStr).toLocaleDateString('fr-FR', {
      weekday: 'short',
      day: 'numeric',
      month: 'short'
    });
  }

  function formatTime(dateStr) {
    return new Date(dateStr).toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function getAvatarLetter(doneBy) {
    return doneBy === 'damien' ? 'D' : doneBy === 'lucie' ? 'L' : (doneBy || '?')[0].toUpperCase();
  }

  function initDateRange() {
    const to = new Date();
    const from = new Date(to);
    from.setDate(from.getDate() - 7);

    const fromEl = document.getElementById('history-date-from');
    const toEl = document.getElementById('history-date-to');
    if (fromEl) fromEl.value = from.toISOString().slice(0, 10);
    if (toEl) toEl.value = to.toISOString().slice(0, 10);
  }

  async function fetchLogs(from, to) {
    const res = await fetch(`/api/logs?from=${from}&to=${to}`);
    if (!res.ok) throw new Error('Erreur chargement des logs');
    return res.json();
  }

  async function fetchTasks() {
    const res = await fetch('/api/tasks');
    if (!res.ok) return [];
    const data = await res.json();
    return data.tasks || [];
  }

  function createEditModal() {
    const overlay = document.createElement('div');
    overlay.id = 'history-edit-modal';
    overlay.className = 'modal-overlay';
    overlay.onclick = (e) => { if (e.target === overlay) App.closeModal('history-edit-modal'); };

    overlay.innerHTML = `
      <div class="modal">
        <div class="modal-handle"></div>
        <h2 class="modal-title">Modifier l'entrée</h2>
        <input type="hidden" id="history-edit-id">

        <div class="form-group">
          <label class="form-label">Tâche</label>
          <select class="form-select" id="history-edit-task"></select>
        </div>
        <div class="form-group">
          <label class="form-label">Fait par</label>
          <div class="form-radio-group">
            <label class="form-radio"><input type="radio" name="history-edit-doneby" value="damien"> Damien</label>
            <label class="form-radio"><input type="radio" name="history-edit-doneby" value="lucie"> Lucie</label>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Minutes</label>
          <input type="number" class="form-input" id="history-edit-minutes" min="1" max="480">
        </div>
        <div class="form-group">
          <label class="form-label">Note</label>
          <input type="text" class="form-input" id="history-edit-note" placeholder="Optionnel">
        </div>
        <div class="modal-actions">
          <button class="btn btn-secondary" id="history-edit-delete">Supprimer</button>
          <button class="btn btn-primary" id="history-edit-save">Enregistrer</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    overlay.querySelector('#history-edit-save').addEventListener('click', () => saveEdit());
    overlay.querySelector('#history-edit-delete').addEventListener('click', () => deleteEdit());
  }

  function populateTaskSelect(tasks) {
    const sel = document.getElementById('history-edit-task');
    if (!sel) return;
    sel.innerHTML = tasks.map((t) => `<option value="${t.id}">${t.name}</option>`).join('');
  }

  function openEditModal(log) {
    const idEl = document.getElementById('history-edit-id');
    const taskSel = document.getElementById('history-edit-task');
    const doneByRadios = document.querySelectorAll('input[name="history-edit-doneby"]');
    const minutesEl = document.getElementById('history-edit-minutes');
    const noteEl = document.getElementById('history-edit-note');

    if (!idEl) return;

    idEl.value = log.id;
    taskSel.value = log.task_id;
    doneByRadios.forEach((r) => { r.checked = r.value === log.done_by; });
    minutesEl.value = log.minutes || '';
    noteEl.value = log.note || '';

    populateTaskSelect(tasksCache);
    if (taskSel.value !== log.task_id && tasksCache.some((t) => t.id === log.task_id)) {
      taskSel.value = log.task_id;
    }
    App.openModal('history-edit-modal');
  }

  async function saveEdit() {
    const id = document.getElementById('history-edit-id')?.value;
    const taskId = document.getElementById('history-edit-task')?.value;
    const doneBy = document.querySelector('input[name="history-edit-doneby"]:checked')?.value;
    const minutes = parseInt(document.getElementById('history-edit-minutes')?.value, 10);
    const note = document.getElementById('history-edit-note')?.value?.trim() || '';

    if (!id || !taskId || !doneBy || !minutes || minutes < 1) {
      App.showToast('Champs requis manquants');
      return;
    }

    try {
      const res = await fetch(`/api/logs/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task_id: taskId, done_by: doneBy, minutes, note })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        App.showToast(data.error || 'Erreur');
        return;
      }
      App.closeModal('history-edit-modal');
      App.showToast('Entrée modifiée ✓');
      loadLogs();
    } catch (err) {
      App.showToast('Erreur réseau');
    }
  }

  async function deleteEdit() {
    const id = document.getElementById('history-edit-id')?.value;
    if (!id) return;
    if (!confirm('Supprimer cette entrée ?')) return;

    try {
      const res = await fetch(`/api/logs/${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        App.showToast(data.error || 'Erreur');
        return;
      }
      App.closeModal('history-edit-modal');
      App.showToast('Entrée supprimée ✓');
      loadLogs();
    } catch (err) {
      App.showToast('Erreur réseau');
    }
  }

  function renderLogs(logs) {
    const container = document.getElementById('history-list');
    if (!container) return;

    if (!logs || logs.length === 0) {
      container.innerHTML = `
        <div class="card">
          <div class="empty-state">
            <div class="empty-state-icon">🕐</div>
            <div class="empty-state-title">Aucune activité</div>
            <div class="empty-state-text">L'historique apparaîtra ici quand vous commencerez à utiliser l'app.</div>
          </div>
        </div>
      `;
      return;
    }

    const byDate = {};
    for (const log of logs) {
      const key = (log.completed_at || '').slice(0, 10);
      if (!byDate[key]) byDate[key] = [];
      byDate[key].push(log);
    }
    const keys = Object.keys(byDate).sort().reverse();

    let html = '';
    for (const key of keys) {
      const items = byDate[key];
      const label = key ? formatDateFr(key + 'T12:00:00') : 'Date inconnue';
      html += `<div class="card" style="margin-bottom:12px"><div class="text-muted" style="font-size:0.85rem;margin-bottom:8px;font-weight:600">${label}</div>`;

      for (const log of items) {
        const avatarCls = log.done_by === 'lucie' ? 'avatar lucie' : 'avatar';
        html += `
          <div class="expense-item history-log-item" style="padding:12px 0;border-bottom:1px solid var(--border-color, #eee)">
            <div class="${avatarCls}" style="width:36px;height:36px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:0.9rem">${getAvatarLetter(log.done_by)}</div>
            <div class="expense-info" style="flex:1">
              <div class="expense-desc">${log.task_name || log.task_id || '—'}</div>
              <div class="expense-meta">
                <span>${log.done_by === 'damien' ? 'Damien' : log.done_by === 'lucie' ? 'Lucie' : log.done_by}</span>
                <span>·</span>
                <span>${formatTime(log.completed_at)}</span>
                <span>·</span>
                <span>${log.minutes} min</span>
                ${log.note ? `<span>·</span><span>${log.note}</span>` : ''}
              </div>
            </div>
            <button class="btn btn-secondary btn-sm history-edit-btn" data-log-id="${log.id}">Modifier</button>
          </div>
        `;
      }
      html += '</div>';
    }

    container.innerHTML = html;

    container.querySelectorAll('.history-edit-btn').forEach((btn) => {
      const logId = btn.dataset.logId;
      const log = logs.find((l) => String(l.id) === logId);
      if (!log) return;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openEditModal(log);
      });
    });
  }

  async function loadLogs() {
    const fromEl = document.getElementById('history-date-from');
    const toEl = document.getElementById('history-date-to');
    const from = fromEl?.value || '';
    const to = toEl?.value || '';
    if (!from || !to) return;

    try {
      const data = await fetchLogs(from, to);
      renderLogs(data.logs || []);
    } catch (err) {
      App.showToast(err.message || 'Erreur de chargement');
    }
  }

  function wireDateFilter() {
    const fromEl = document.getElementById('history-date-from');
    const toEl = document.getElementById('history-date-to');
    if (fromEl) fromEl.addEventListener('change', loadLogs);
    if (toEl) toEl.addEventListener('change', loadLogs);
  }

  async function init() {
    createEditModal();
    initDateRange();
    tasksCache = await fetchTasks();
    wireDateFilter();
    loadLogs();
  }

  init();
});
