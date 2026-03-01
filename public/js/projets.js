const ProjetsPage = {
  projects: [],
  editId: null,

  async init() { await this.load(); },

  async load() {
    try {
      const res = await fetch('/api/projects');
      if (res.ok) {
        const data = await res.json();
        this.projects = data.projects || [];
        this.render();
      }
    } catch { App.showToast('Erreur chargement projets'); }
  },

  render() {
    const container = document.getElementById('projects-list');
    if (!container) return;
    if (this.projects.length === 0) {
      container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📌</div><div class="empty-state-title">Aucun projet</div><div class="empty-state-text">Créez un projet pour organiser vos grands chantiers à deux.</div><button class="btn btn-primary" onclick="ProjetsPage.openModal(null)">+ Nouveau projet</button></div>';
      return;
    }
    container.innerHTML = this.projects.map(p => {
      const total = p.step_count || 0;
      const done = p.done_count || 0;
      const pct = total ? Math.round((done / total) * 100) : 0;
      return `<div class="card" style="margin-bottom:10px;cursor:pointer" onclick="ProjetsPage.openDetail(${p.id})">
        <div class="card-row">
          <div>
            <div class="card-title">${p.icon || '📌'} ${this.esc(p.title)}</div>
            <div class="card-subtitle">${done}/${total} étapes · ${pct}%</div>
          </div>
          <div class="badge badge-${p.status === 'done' ? 'ok' : p.status === 'paused' ? 'pending' : 'due'}">${p.status === 'done' ? 'Terminé' : p.status === 'paused' ? 'Pausé' : 'Actif'}</div>
        </div>
        ${total > 0 ? `<div class="progress-bar-bg mt-8"><div class="progress-bar-fill" style="width:${pct}%"></div></div>` : ''}
      </div>`;
    }).join('');
  },

  async openDetail(id) {
    try {
      const [projRes, stepsRes] = await Promise.all([
        fetch(`/api/projects`),
        fetch(`/api/projects/${id}/steps`)
      ]);
      const project = this.projects.find(p => p.id === id);
      const stepsData = stepsRes.ok ? await stepsRes.json() : { steps: [] };
      const steps = stepsData.steps || [];
      this.renderDetail(project, steps);
    } catch { App.showToast('Erreur'); }
  },

  renderDetail(project, steps) {
    const container = document.getElementById('projects-list');
    if (!container) return;

    let html = `<div style="margin-bottom:16px"><button class="btn btn-secondary btn-sm" onclick="ProjetsPage.load()">← Retour</button></div>`;
    html += `<div class="card" style="margin-bottom:16px">
      <div class="card-title">${project.icon || '📌'} ${this.esc(project.title)}</div>
      ${project.description ? `<div class="card-subtitle mt-4">${this.esc(project.description)}</div>` : ''}
    </div>`;

    html += '<div id="steps-container">';
    for (const s of steps) {
      html += `<div class="task-item" style="padding:10px 0">
        <label style="display:flex;align-items:center;gap:10px;flex:1;cursor:pointer">
          <input type="checkbox" ${s.checked ? 'checked' : ''} onchange="ProjetsPage.toggleStep(${project.id},${s.id},this.checked)" style="accent-color:var(--primary)">
          <span style="${s.checked ? 'text-decoration:line-through;color:var(--text-muted)' : ''}">${this.esc(s.title)}</span>
        </label>
        <button class="btn btn-ghost btn-sm" style="color:var(--danger);font-size:0.75rem" onclick="ProjetsPage.deleteStep(${project.id},${s.id})">✕</button>
      </div>`;
    }
    html += '</div>';

    html += `<div style="margin-top:12px;display:flex;gap:8px">
      <input type="text" class="form-input" id="new-step-input" placeholder="Nouvelle étape..." style="flex:1">
      <button class="btn btn-primary" onclick="ProjetsPage.addStep(${project.id})">+</button>
    </div>`;

    container.innerHTML = html;
    document.getElementById('new-step-input')?.addEventListener('keydown', e => { if (e.key === 'Enter') ProjetsPage.addStep(project.id); });
  },

  async toggleStep(projectId, stepId, checked) {
    await fetch(`/api/projects/${projectId}/steps/${stepId}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ checked: checked ? 1 : 0 }) });
  },

  async addStep(projectId) {
    const input = document.getElementById('new-step-input');
    const title = input?.value?.trim();
    if (!title) return;
    const res = await fetch(`/api/projects/${projectId}/steps`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ title, added_by: App.currentUser }) });
    if (res.ok) { input.value = ''; this.openDetail(projectId); }
  },

  async deleteStep(projectId, stepId) {
    await fetch(`/api/projects/${projectId}/steps/${stepId}`, { method: 'DELETE' });
    this.openDetail(projectId);
  },

  openModal(id) {
    this.editId = id;
    document.getElementById('project-modal-title').textContent = id ? 'Modifier le projet' : 'Nouveau projet';
    if (id) {
      const p = this.projects.find(x => x.id === id);
      if (!p) return;
      document.getElementById('project-title').value = p.title || '';
      document.getElementById('project-icon').value = p.icon || '';
      document.getElementById('project-desc').value = p.description || '';
      document.getElementById('project-due').value = p.due_date || '';
    } else {
      document.getElementById('project-title').value = '';
      document.getElementById('project-icon').value = '';
      document.getElementById('project-desc').value = '';
      document.getElementById('project-due').value = '';
    }
    App.openModal('project-modal');
  },

  async save() {
    const title = document.getElementById('project-title').value.trim();
    if (!title) { App.showToast('Titre requis'); return; }
    const payload = {
      title,
      icon: document.getElementById('project-icon').value.trim() || '📌',
      description: document.getElementById('project-desc').value.trim() || null,
      due_date: document.getElementById('project-due').value || null,
      created_by: App.currentUser,
      visible_to: 'both',
    };
    const url = this.editId ? `/api/projects/${this.editId}` : '/api/projects';
    const method = this.editId ? 'PUT' : 'POST';
    try {
      const res = await fetch(url, { method, headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
      if (res.ok) { App.closeModal('project-modal'); App.showToast('Projet enregistré ✓'); await this.load(); }
      else { const d = await res.json().catch(() => ({})); App.showToast(d.error || 'Erreur'); }
    } catch { App.showToast('Erreur réseau'); }
  },

  esc(s) { if (!s) return ''; const d = document.createElement('div'); d.textContent = s; return d.innerHTML; },
};

document.addEventListener('DOMContentLoaded', () => ProjetsPage.init());
