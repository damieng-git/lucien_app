const RecompensesPage = {
  rewards: [],
  balances: { damien: 0, lucie: 0 },
  _redeemReward: null,
  _giveNudgeId: null,

  currentUser() {
    return localStorage.getItem('maison_user') || 'damien';
  },

  otherUser() {
    return this.currentUser() === 'damien' ? 'lucie' : 'damien';
  },

  otherName() {
    return USERS[this.otherUser()]?.name || this.otherUser();
  },

  escHtml(s) {
    if (!s) return '';
    const d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML;
  },

  async loadBalances() {
    try {
      const res = await fetch('/api/bonus-points/balance');
      if (!res.ok) return;
      const data = await res.json();
      this.balances.damien = data.damien?.available || 0;
      this.balances.lucie = data.lucie?.available || 0;

      const dEl = document.getElementById('points-damien');
      const lEl = document.getElementById('points-lucie');
      if (dEl) dEl.textContent = this.balances.damien;
      if (lEl) lEl.textContent = this.balances.lucie;

      const me = this.currentUser();
      document.getElementById('points-card-damien')?.style.setProperty('border-color', me === 'damien' ? 'var(--primary)' : '');
      document.getElementById('points-card-lucie')?.style.setProperty('border-color', me === 'lucie' ? 'var(--primary)' : '');

      App.updateGemBadge?.(this.balances[me]);
    } catch { /* silent */ }
  },

  async loadRewards() {
    try {
      const res = await fetch('/api/rewards');
      if (!res.ok) return;
      const data = await res.json();
      this.rewards = data.rewards || [];
      this.renderRewards();
    } catch { /* silent */ }
  },

  renderRewards() {
    const grid = document.getElementById('rewards-grid');
    if (!grid) return;

    if (this.rewards.length === 0) {
      grid.innerHTML = '<div style="grid-column:1/-1;padding:24px;text-align:center;color:var(--text-muted)">Aucune récompense</div>';
      return;
    }

    const me = this.currentUser();
    const myBalance = this.balances[me] || 0;

    grid.innerHTML = this.rewards.map(r => {
      const canAfford = myBalance >= r.point_cost;
      return `<div class="quick-card ${canAfford ? '' : 'opacity-60'}" data-reward-id="${r.id}" style="cursor:pointer;position:relative">
        <div style="font-size:1.75rem;margin-bottom:4px">${r.icon}</div>
        <div class="quick-card-name">${this.escHtml(r.name)}</div>
        <div class="quick-card-time">💎 ${r.point_cost}</div>
      </div>`;
    }).join('');

    this.wireRewardCards(grid);
  },

  wireRewardCards(container) {
    container.querySelectorAll('.quick-card[data-reward-id]').forEach(card => {
      const id = parseInt(card.dataset.rewardId, 10);
      let pressTimer = null;
      let didLongPress = false;
      let cancelled = false;
      let startX = 0;
      let startY = 0;

      const startPress = (e) => {
        didLongPress = false;
        cancelled = false;
        if (e.touches) {
          startX = e.touches[0].clientX;
          startY = e.touches[0].clientY;
        }
        pressTimer = setTimeout(() => {
          didLongPress = true;
          const reward = this.rewards.find(r => r.id === id);
          if (reward) this.openRewardModal(reward);
        }, 500);
      };

      const movePress = (e) => {
        if (cancelled) return;
        if (e.touches) {
          const dx = Math.abs(e.touches[0].clientX - startX);
          const dy = Math.abs(e.touches[0].clientY - startY);
          if (dx > 10 || dy > 10) {
            clearTimeout(pressTimer);
            cancelled = true;
          }
        }
      };

      const endPress = () => {
        clearTimeout(pressTimer);
        if (!didLongPress && !cancelled) {
          this.openRedeemModal(id);
        }
      };

      card.addEventListener('touchstart', startPress, { passive: true });
      card.addEventListener('touchend', endPress);
      card.addEventListener('touchmove', movePress, { passive: true });
      card.addEventListener('mousedown', startPress);
      card.addEventListener('mouseup', endPress);
      card.addEventListener('mouseleave', () => { clearTimeout(pressTimer); cancelled = true; });

      card.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  },

  async loadNudges() {
    const me = this.currentUser();
    try {
      const res = await fetch(`/api/bonus-points/nudges?user=${me}`);
      if (!res.ok) return;
      const data = await res.json();
      const nudges = data.nudges || [];

      const section = document.getElementById('nudges-section');
      const list = document.getElementById('nudges-list');
      if (!section || !list) return;

      if (nudges.length === 0) {
        section.style.display = 'none';
        return;
      }

      section.style.display = '';
      const otherName = this.otherName();
      list.innerHTML = nudges.map(n => {
        const time = this.timeAgo(n.created_at);
        return `<div class="card" style="margin-bottom:8px;padding:14px 16px">
          <div class="flex items-center justify-between">
            <div>
              <div style="font-weight:600;font-size:0.9375rem">${this.escHtml(n.description)}</div>
              <div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px">${otherName} · ${time}</div>
            </div>
            <div class="flex gap-8">
              <button class="btn btn-primary btn-sm" onclick="RecompensesPage.giveFromNudge(${n.id}, '${this.escHtml(n.description).replace(/'/g, "\\'")}')">Donner 💎</button>
              <button class="btn btn-ghost btn-sm" onclick="RecompensesPage.dismissNudge(${n.id})">✕</button>
            </div>
          </div>
        </div>`;
      }).join('');
    } catch { /* silent */ }
  },

  async loadPending() {
    const me = this.currentUser();
    try {
      const res = await fetch('/api/redemptions?status=pending');
      if (!res.ok) return;
      const data = await res.json();
      const pending = data.redemptions || [];

      const section = document.getElementById('pending-section');
      const list = document.getElementById('pending-list');
      if (!section || !list) return;

      if (pending.length === 0) {
        section.style.display = 'none';
        return;
      }

      section.style.display = '';
      list.innerHTML = pending.map(r => {
        const isForMe = r.fulfilled_by === me;
        const personName = USERS[r.redeemed_by]?.name || r.redeemed_by;
        const time = this.timeAgo(r.redeemed_at);
        return `<div class="card" style="margin-bottom:8px;padding:14px 16px">
          <div class="flex items-center justify-between">
            <div>
              <div style="font-weight:600;font-size:0.9375rem">${r.reward_icon} ${this.escHtml(r.reward_name)}</div>
              <div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px">${personName} a utilisé ${r.points_spent} pts · ${time}</div>
            </div>
            ${isForMe ? `<button class="btn btn-primary btn-sm" onclick="RecompensesPage.fulfillRedemption(${r.id})">Fait ✓</button>` : '<span class="badge badge-pending">En attente</span>'}
          </div>
        </div>`;
      }).join('');
    } catch { /* silent */ }
  },

  async loadHistory() {
    try {
      const [pointsRes, redemptionsRes] = await Promise.all([
        fetch('/api/bonus-points/history?limit=20'),
        fetch('/api/redemptions?limit=20')
      ]);

      const points = pointsRes.ok ? (await pointsRes.json()).points || [] : [];
      const redemptions = redemptionsRes.ok ? (await redemptionsRes.json()).redemptions || [] : [];

      const items = [];
      for (const p of points) {
        items.push({ type: 'give', date: p.created_at, data: p });
      }
      for (const r of redemptions) {
        items.push({ type: 'redeem', date: r.redeemed_at, data: r });
      }
      items.sort((a, b) => b.date.localeCompare(a.date));

      const container = document.getElementById('history-list');
      if (!container) return;

      if (items.length === 0) {
        container.innerHTML = '<div style="padding:16px;color:var(--text-muted)">Pas encore d\'historique</div>';
        return;
      }

      container.innerHTML = items.slice(0, 30).map(item => {
        if (item.type === 'give') {
          const p = item.data;
          const giverName = USERS[p.given_by]?.name || p.given_by;
          const receiverName = USERS[p.given_to]?.name || p.given_to;
          return `<div class="activity-item">
            <div class="status-dot ok"></div>
            <div class="activity-content">
              <div class="activity-title">💎 +${p.points} pts · ${giverName} → ${receiverName}</div>
              <div class="activity-time">${this.escHtml(p.description)} · ${this.timeAgo(p.created_at)}</div>
            </div>
          </div>`;
        } else {
          const r = item.data;
          const personName = USERS[r.redeemed_by]?.name || r.redeemed_by;
          const statusLabel = r.status === 'fulfilled' ? 'Honoré ✓' : r.status === 'cancelled' ? 'Annulé' : 'En attente';
          return `<div class="activity-item">
            <div class="status-dot ${r.status === 'fulfilled' ? 'done' : r.status === 'cancelled' ? 'overdue' : 'due'}"></div>
            <div class="activity-content">
              <div class="activity-title">${r.reward_icon} -${r.points_spent} pts · ${personName}</div>
              <div class="activity-time">${this.escHtml(r.reward_name)} · ${statusLabel} · ${this.timeAgo(r.redeemed_at)}</div>
            </div>
          </div>`;
        }
      }).join('');
    } catch { /* silent */ }
  },

  /* ── Give points ── */

  openGiveModal(nudgeId, description) {
    this._giveNudgeId = nudgeId || null;
    const titleEl = document.getElementById('give-modal-title');
    const descEl = document.getElementById('give-description');
    const pointsEl = document.getElementById('give-points');
    const nudgeInfo = document.getElementById('give-nudge-info');

    if (titleEl) titleEl.textContent = `Donner des points à ${this.otherName()}`;
    if (descEl) descEl.value = description || '';
    if (pointsEl) pointsEl.value = '';

    document.querySelectorAll('.give-preset').forEach(c => c.classList.remove('active'));

    if (nudgeId && nudgeInfo) {
      nudgeInfo.style.display = '';
      nudgeInfo.textContent = `Suite à la suggestion de ${this.otherName()}`;
    } else if (nudgeInfo) {
      nudgeInfo.style.display = 'none';
    }

    App.openModal('give-modal');
  },

  setGivePoints(val) {
    const el = document.getElementById('give-points');
    if (el) el.value = val;
    document.querySelectorAll('.give-preset').forEach(c => {
      c.classList.toggle('active', parseInt(c.textContent, 10) === val);
    });
  },

  async submitGive() {
    const description = document.getElementById('give-description')?.value?.trim();
    const points = parseInt(document.getElementById('give-points')?.value, 10);

    if (!description) { App.showToast('Description requise'); return; }
    if (!points || points < 1) { App.showToast('Nombre de points requis'); return; }

    try {
      const res = await fetch('/api/bonus-points/give', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          given_by: this.currentUser(),
          points,
          description,
          nudge_id: this._giveNudgeId
        })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        App.showToast(data.error || 'Erreur');
        return;
      }
      App.closeModal('give-modal');
      App.showToast(`💎 ${points} pts donnés à ${this.otherName()} ✓`);
      this._giveNudgeId = null;
      this.refresh();
    } catch { App.showToast('Erreur réseau'); }
  },

  giveFromNudge(nudgeId, description) {
    this.openGiveModal(nudgeId, description);
  },

  async dismissNudge(id) {
    try {
      await fetch(`/api/bonus-points/nudges/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'dismissed' })
      });
      this.loadNudges();
    } catch { /* silent */ }
  },

  /* ── Nudge ── */

  openNudgeModal() {
    document.getElementById('nudge-description').value = '';
    App.openModal('nudge-modal');
  },

  async submitNudge() {
    const description = document.getElementById('nudge-description')?.value?.trim();
    if (!description) { App.showToast('Description requise'); return; }

    try {
      const res = await fetch('/api/bonus-points/nudge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requested_by: this.currentUser(), description })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        App.showToast(data.error || 'Erreur');
        return;
      }
      App.closeModal('nudge-modal');
      App.showToast('Suggestion envoyée ✓');
    } catch { App.showToast('Erreur réseau'); }
  },

  /* ── Redeem ── */

  openRedeemModal(rewardId) {
    const reward = this.rewards.find(r => r.id === rewardId);
    if (!reward) return;
    this._redeemReward = reward;

    const me = this.currentUser();
    const myBalance = this.balances[me] || 0;
    const canAfford = myBalance >= reward.point_cost;
    const remaining = myBalance - reward.point_cost;

    document.getElementById('redeem-icon').textContent = reward.icon;
    document.getElementById('redeem-name').textContent = reward.name;
    document.getElementById('redeem-cost').textContent = `Coût : ${reward.point_cost} pts`;

    const balInfo = document.getElementById('redeem-balance-info');
    if (canAfford) {
      balInfo.innerHTML = `Ton solde : 💎 ${myBalance} → <strong>${remaining}</strong>`;
      balInfo.style.color = 'var(--text-secondary)';
    } else {
      balInfo.innerHTML = `Il te manque <strong>${reward.point_cost - myBalance}</strong> pts (solde : 💎 ${myBalance})`;
      balInfo.style.color = 'var(--danger)';
    }

    const btn = document.getElementById('redeem-confirm-btn');
    btn.disabled = !canAfford;
    btn.style.opacity = canAfford ? '1' : '0.4';

    App.openModal('redeem-modal');
  },

  async confirmRedeem() {
    if (!this._redeemReward) return;

    try {
      const res = await fetch('/api/redemptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reward_id: this._redeemReward.id,
          redeemed_by: this.currentUser()
        })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        App.showToast(data.error || 'Erreur');
        return;
      }
      App.closeModal('redeem-modal');
      App.showToast(`${this._redeemReward.icon} ${this._redeemReward.name} — en attente !`);
      this._redeemReward = null;
      this.refresh();
    } catch { App.showToast('Erreur réseau'); }
  },

  async fulfillRedemption(id) {
    try {
      const res = await fetch(`/api/redemptions/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'fulfilled' })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        App.showToast(data.error || 'Erreur');
        return;
      }
      App.showToast('Récompense honorée ✓');
      this.refresh();
    } catch { App.showToast('Erreur réseau'); }
  },

  /* ── Reward CRUD ── */

  openRewardModal(reward) {
    document.getElementById('reward-modal-title').textContent = reward ? 'Modifier la récompense' : 'Ajouter une récompense';
    document.getElementById('reward-name').value = reward?.name || '';
    document.getElementById('reward-icon').value = reward?.icon || '🎁';
    document.getElementById('reward-cost').value = reward?.point_cost || 30;
    document.getElementById('reward-name').dataset.rewardId = reward?.id || '';
    App.openModal('reward-modal');
  },

  async saveReward() {
    const name = document.getElementById('reward-name')?.value?.trim();
    const icon = document.getElementById('reward-icon')?.value?.trim() || '🎁';
    const point_cost = parseInt(document.getElementById('reward-cost')?.value, 10);
    const rewardId = document.getElementById('reward-name')?.dataset?.rewardId;

    if (!name) { App.showToast('Nom requis'); return; }
    if (!point_cost || point_cost < 1) { App.showToast('Coût requis'); return; }

    const isNew = !rewardId;
    const url = isNew ? '/api/rewards' : `/api/rewards/${rewardId}`;
    const method = isNew ? 'POST' : 'PUT';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, icon, point_cost, created_by: this.currentUser() })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        App.showToast(data.error || 'Erreur');
        return;
      }
      App.closeModal('reward-modal');
      App.showToast(isNew ? 'Récompense ajoutée ✓' : 'Récompense modifiée ✓');
      this.loadRewards();
    } catch { App.showToast('Erreur réseau'); }
  },

  /* ── Helpers ── */

  timeAgo(dateStr) {
    if (!dateStr) return '';
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'à l\'instant';
    if (mins < 60) return `il y a ${mins} min`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `il y a ${hours}h`;
    const days = Math.floor(hours / 24);
    if (days === 1) return 'hier';
    return `il y a ${days} jours`;
  },

  refresh() {
    this.loadBalances();
    this.loadRewards();
    this.loadNudges();
    this.loadPending();
    this.loadHistory();
  },

  init() {
    this.refresh();
  }
};

document.addEventListener('DOMContentLoaded', () => RecompensesPage.init());
