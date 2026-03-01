const ChatPage = {
  records: [],
  filter: 'all',

  async init() {
    await this.load();
    document.getElementById('chat-type')?.addEventListener('change', () => this.updateValueLabel());
  },

  async load() {
    try {
      const res = await fetch('/api/pet-records');
      if (res.ok) {
        const data = await res.json();
        this.records = data.records || [];
        this.render();
      }
    } catch { App.showToast('Erreur chargement'); }
  },

  setFilter(f, el) {
    this.filter = f;
    document.querySelectorAll('.chips-scroll .chip').forEach(c => c.classList.remove('active'));
    el.classList.add('active');
    this.render();
  },

  render() {
    const container = document.getElementById('chat-records');
    if (!container) return;

    let filtered = this.filter === 'all' ? this.records : this.records.filter(r => r.record_type === this.filter);

    // Show next due reminder
    const nextDue = this.records.find(r => r.next_due && new Date(r.next_due) >= new Date());
    const dueEl = document.getElementById('chat-next-due');
    if (dueEl && nextDue) {
      const d = new Date(nextDue.next_due);
      dueEl.style.display = 'block';
      dueEl.innerHTML = `<div style="font-weight:600;font-size:0.875rem">⏰ Prochain rappel</div>
        <div style="font-size:0.8125rem;color:var(--text-secondary);margin-top:4px">${this.typeEmoji(nextDue.record_type)} ${nextDue.notes || nextDue.value || ''} — ${d.toLocaleDateString('fr-FR', {day:'numeric',month:'long',year:'numeric'})}</div>`;
    } else if (dueEl) {
      dueEl.style.display = 'none';
    }

    if (filtered.length === 0) {
      container.innerHTML = `<div class="empty-state">
        <div class="empty-state-icon">🐱</div>
        <div class="empty-state-title">Aucun enregistrement</div>
        <div class="empty-state-text">Suivez le poids, les visites véto et les vaccins de votre chat.</div>
        <button class="btn btn-primary" onclick="ChatPage.openModal(null)">+ Premier enregistrement</button>
      </div>`;
      return;
    }

    container.innerHTML = filtered.map(r => {
      const d = new Date(r.date);
      return `<div class="card" style="margin-bottom:8px">
        <div class="card-row">
          <div>
            <div class="card-title">${this.typeEmoji(r.record_type)} ${this.typeLabel(r.record_type)}${r.value ? ` — ${this.esc(r.value)}` : ''}</div>
            <div class="card-subtitle">${d.toLocaleDateString('fr-FR', {day:'numeric',month:'long',year:'numeric'})}${r.notes ? ` · ${this.esc(r.notes)}` : ''}</div>
          </div>
          <button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="ChatPage.remove(${r.id})">✕</button>
        </div>
      </div>`;
    }).join('');
  },

  typeEmoji(t) { return { weight:'⚖️', vet:'🏥', vaccine:'💉', medication:'💊', note:'📝' }[t] || '📝'; },
  typeLabel(t) { return { weight:'Poids', vet:'Véto', vaccine:'Vaccin', medication:'Médicament', note:'Note' }[t] || t; },

  openModal() {
    document.getElementById('chat-date').value = new Date().toISOString().slice(0, 10);
    document.getElementById('chat-value').value = '';
    document.getElementById('chat-notes').value = '';
    document.getElementById('chat-next-due-input').value = '';
    document.getElementById('chat-type').value = 'weight';
    this.updateValueLabel();
    App.openModal('chat-modal');
  },

  updateValueLabel() {
    const type = document.getElementById('chat-type').value;
    const label = document.getElementById('chat-value-label');
    const input = document.getElementById('chat-value');
    const nextGroup = document.getElementById('chat-next-group');
    if (type === 'weight') { label.textContent = 'Poids (kg)'; input.placeholder = '4.2'; }
    else if (type === 'vaccine') { label.textContent = 'Nom du vaccin'; input.placeholder = 'Typhus, Coryza...'; }
    else if (type === 'medication') { label.textContent = 'Médicament'; input.placeholder = 'Anti-puces...'; }
    else { label.textContent = 'Détail'; input.placeholder = ''; }
    nextGroup.style.display = ['vet','vaccine','medication'].includes(type) ? '' : 'none';
  },

  async save() {
    const payload = {
      record_type: document.getElementById('chat-type').value,
      date: document.getElementById('chat-date').value,
      value: document.getElementById('chat-value').value.trim() || null,
      notes: document.getElementById('chat-notes').value.trim() || null,
      next_due: document.getElementById('chat-next-due-input').value || null,
      created_by: App.currentUser,
    };
    if (!payload.date) { App.showToast('Date requise'); return; }
    try {
      const res = await fetch('/api/pet-records', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
      if (res.ok) { App.closeModal('chat-modal'); App.showToast('Enregistré ✓'); await this.load(); }
      else { const d = await res.json().catch(() => ({})); App.showToast(d.error || 'Erreur'); }
    } catch { App.showToast('Erreur réseau'); }
  },

  async remove(id) {
    if (!confirm('Supprimer cet enregistrement ?')) return;
    await fetch(`/api/pet-records/${id}`, { method: 'DELETE' });
    App.showToast('Supprimé');
    await this.load();
  },

  esc(s) { if (!s) return ''; const d = document.createElement('div'); d.textContent = s; return d.innerHTML; },
};

document.addEventListener('DOMContentLoaded', () => ChatPage.init());
