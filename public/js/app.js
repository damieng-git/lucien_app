/* Maison — Shared application logic */

const App = {
  currentUser: null,

  init() {
    this.initTheme();
    this.currentUser = localStorage.getItem('maison_user');
    if (!this.currentUser) {
      this.showProfilePicker();
    } else {
      this.hideProfilePicker();
      this.updateHeaderUser();
      this.checkOverdue();
      this.loadGemBadge();
    }
    this.initPullToRefresh();
  },

  /* ── Theme ── */

  initTheme() {
    const saved = localStorage.getItem('maison_theme');
    if (saved) {
      document.documentElement.setAttribute('data-theme', saved);
    }
    this.updateThemeIcon();
    this.updateThemeColor();
  },

  toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const isDark = current === 'dark' ||
      (!current && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const next = isDark ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('maison_theme', next);
    this.updateThemeIcon();
    this.updateThemeColor();
  },

  updateThemeIcon() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark' ||
      (!document.documentElement.getAttribute('data-theme') &&
       window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.querySelectorAll('.theme-toggle').forEach(btn => {
      btn.textContent = isDark ? '☀️' : '🌙';
    });
  },

  updateThemeColor() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark' ||
      (!document.documentElement.getAttribute('data-theme') &&
       window.matchMedia('(prefers-color-scheme: dark)').matches);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = isDark ? '#141413' : '#FAFAF7';
  },

  /* ── Profile picker ── */

  showProfilePicker() {
    const picker = document.getElementById('profile-picker');
    if (picker) picker.classList.remove('hidden');
  },

  hideProfilePicker() {
    const picker = document.getElementById('profile-picker');
    if (picker) picker.classList.add('hidden');
  },

  selectUser(userId) {
    this.currentUser = userId;
    localStorage.setItem('maison_user', userId);
    this.hideProfilePicker();
    this.updateHeaderUser();
    location.reload();
  },

  switchUser() {
    const other = this.currentUser === 'damien' ? 'lucie' : 'damien';
    this.selectUser(other);
  },

  updateHeaderUser() {
    const nameEl = document.getElementById('header-user-name');
    const avatarEl = document.getElementById('header-user-avatar');
    if (!nameEl || !avatarEl) return;

    const user = USERS[this.currentUser];
    nameEl.textContent = user.name;
    avatarEl.textContent = user.initial;
    if (this.currentUser === 'lucie') {
      avatarEl.classList.add('lucie');
    } else {
      avatarEl.classList.remove('lucie');
    }
  },

  /* ── Admin menu (burger) ── */

  toggleAdminMenu() {
    const menu = document.getElementById('admin-menu');
    const overlay = document.getElementById('admin-overlay');
    if (!menu) return;
    const open = menu.classList.toggle('open');
    if (overlay) overlay.classList.toggle('open', open);
  },

  closeAdminMenu() {
    const menu = document.getElementById('admin-menu');
    const overlay = document.getElementById('admin-overlay');
    if (menu) menu.classList.remove('open');
    if (overlay) overlay.classList.remove('open');
  },

  /* ── Overdue badge ── */

  async checkOverdue() {
    try {
      const res = await fetch(`/api/my-day?user=${this.currentUser}`);
      if (!res.ok) return;
      const data = await res.json();
      const count = (data.overdue || []).length;
      const navLink = document.getElementById('nav-taches');
      if (navLink && count > 0) {
        const badge = document.createElement('span');
        badge.className = 'nav-badge';
        badge.title = `${count} en retard`;
        navLink.appendChild(badge);
      }
    } catch { /* silent */ }
  },

  /* ── Gem badge ── */

  async loadGemBadge() {
    try {
      const res = await fetch(`/api/bonus-points/balance?user=${this.currentUser}`);
      if (!res.ok) return;
      const data = await res.json();
      this.updateGemBadge(data.available || 0);
    } catch { /* silent */ }
  },

  updateGemBadge(points) {
    const badge = document.getElementById('header-gems');
    const count = document.getElementById('header-gems-count');
    if (badge) badge.style.display = '';
    if (count) count.textContent = points;
  },

  /* ── Toasts ── */

  showToast(message, undoCallback) {
    let toast = document.getElementById('toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'toast';
      toast.className = 'toast';
      document.body.appendChild(toast);
    }

    toast.innerHTML = `
      <span>${message}</span>
      ${undoCallback ? '<span class="toast-undo" onclick="App.undoToast()">Annuler</span>' : ''}
    `;
    toast._undo = undoCallback;

    requestAnimationFrame(() => toast.classList.add('show'));

    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
      toast.classList.remove('show');
    }, 4000);
  },

  undoToast() {
    const toast = document.getElementById('toast');
    if (toast && toast._undo) {
      toast._undo();
      toast.classList.remove('show');
    }
  },

  /* ── Modals ── */

  openModal(id) {
    const overlay = document.getElementById(id);
    if (overlay) overlay.classList.add('active');
  },

  closeModal(id) {
    const overlay = document.getElementById(id);
    if (overlay) overlay.classList.remove('active');
  },

  /* ── Quick log (one-tap with done animation) ── */

  async quickLog(taskId, taskName, minutes, btnEl) {
    if (btnEl) {
      const row = btnEl.closest('.task-item');
      if (row) {
        row.classList.add('done-anim');
        row.addEventListener('animationend', () => row.remove(), { once: true });
      }
    }
    this.showToast(`✓ ${taskName} — fait !`);

    try {
      await fetch('/api/logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task_id: taskId,
          done_by: this.currentUser,
          minutes: minutes || 15
        })
      });
      this.updateProgress();
    } catch { /* silent */ }
  },

  updateProgress() {
    const countEl = document.getElementById('progress-count');
    const fillEl = document.getElementById('progress-fill');
    if (countEl) {
      const parts = countEl.textContent.match(/(\d+)\s*\/\s*(\d+)/);
      if (parts) {
        const done = parseInt(parts[1], 10) + 1;
        const total = parseInt(parts[2], 10);
        countEl.textContent = `${done} / ${total} faites`;
        if (fillEl) fillEl.style.width = total ? `${(done / total) * 100}%` : '0%';
      }
    }
  },

  /* ── Reschedule ── */

  rescheduleTask(taskId, taskName) {
    this._rescheduleTaskId = taskId;
    this._rescheduleTaskName = taskName;
    const titleEl = document.getElementById('reschedule-task-name');
    if (titleEl) titleEl.textContent = taskName;
    this.openModal('reschedule-modal');
  },

  async confirmReschedule(label, explicitDate) {
    this.closeModal('reschedule-modal');

    let dateStr;
    if (explicitDate) {
      dateStr = explicitDate;
    } else {
      const daysMap = { 'demain': 1, 'dans 2 jours': 2, 'semaine prochaine': 7 };
      let newDate;
      const now = new Date();

      if (label === 'ce week-end') {
        const day = now.getDay();
        const daysUntilSat = (6 - day + 7) % 7 || 7;
        newDate = new Date(now);
        newDate.setDate(now.getDate() + daysUntilSat);
      } else if (daysMap[label] !== undefined) {
        newDate = new Date(now);
        newDate.setDate(now.getDate() + daysMap[label]);
      } else {
        newDate = new Date(now.getTime() + 86400000);
      }
      dateStr = newDate.toISOString().slice(0, 10);
    }

    try {
      await fetch('/api/reschedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task_id: this._rescheduleTaskId,
          rescheduled_by: this.currentUser,
          new_date: dateStr
        })
      });
    } catch { /* silent */ }

    const row = document.querySelector(`.task-item[data-task-id="${this._rescheduleTaskId}"]`);
    if (row) {
      row.classList.add('done-anim');
      row.addEventListener('animationend', () => row.remove(), { once: true });
    }

    this.showToast(`${this._rescheduleTaskName} — reporté à ${label}`);
  },

  /* ── Cancel task ── */

  async cancelTask(taskId, taskName, btnEl) {
    try {
      await fetch('/api/task-cancellations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task_id: taskId,
          cancelled_by: this.currentUser
        })
      });
    } catch { /* silent */ }

    if (btnEl) {
      const row = btnEl.closest('.task-item');
      if (row) {
        row.classList.add('done-anim');
        row.addEventListener('animationend', () => row.remove(), { once: true });
      }
    }

    this.showToast(`${taskName} — annulée pour ce cycle`);
  },

  /* ── Assignment labels ── */

  getAssignmentLabel(assignedTo, lastDoneBy) {
    const me = this.currentUser;
    const other = this.getOtherUser();
    const otherName = USERS[other]?.name || other;

    switch (assignedTo) {
      case me:
        return { text: 'À moi', css: 'mine' };
      case other:
        return { text: `À ${otherName}`, css: 'theirs' };
      case 'together':
        return { text: 'Ensemble', css: 'ours' };
      case 'anyone':
        return { text: 'N\'importe qui', css: 'ours' };
      case 'alternate':
        if (!lastDoneBy) return { text: 'À moi (ton tour)', css: 'mine' };
        if (lastDoneBy === me) return { text: `À ${otherName} (son tour)`, css: 'theirs' };
        return { text: 'À moi (ton tour)', css: 'mine' };
      default:
        return { text: '', css: '' };
    }
  },

  /* ── Search ── */

  openSearch() {
    const overlay = document.getElementById('search-overlay');
    if (overlay) {
      overlay.classList.add('open');
      const input = document.getElementById('search-input');
      if (input) { input.value = ''; input.focus(); }
      document.getElementById('search-results').innerHTML = '';
    }
  },

  closeSearch() {
    const overlay = document.getElementById('search-overlay');
    if (overlay) overlay.classList.remove('open');
  },

  _searchTimeout: null,
  doSearch(q) {
    clearTimeout(this._searchTimeout);
    if (q.length < 2) {
      document.getElementById('search-results').innerHTML = '';
      return;
    }
    this._searchTimeout = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        if (!res.ok) return;
        const data = await res.json();
        this.renderSearchResults(data.results || []);
      } catch {}
    }, 200);
  },

  renderSearchResults(results) {
    const container = document.getElementById('search-results');
    if (!container) return;
    if (results.length === 0) {
      container.innerHTML = '<div class="search-empty">Aucun résultat</div>';
      return;
    }
    const typeInfo = {
      task: { icon: '📋', href: '/taches' },
      contact: { icon: '👥', href: '/contacts' },
      list: { icon: '📝', href: '/listes' },
      event: { icon: '📅', href: '/calendrier' },
      recipe: { icon: '🍽️', href: '/repas' },
    };
    container.innerHTML = results.map(r => {
      const info = typeInfo[r.type] || { icon: '📌', href: '#' };
      return `<a href="${info.href}" class="search-result-item" onclick="App.closeSearch()">
        <span class="search-result-icon">${info.icon}</span>
        <div>
          <div class="search-result-title">${this._escHtml(r.title)}</div>
          <div class="search-result-sub">${this._escHtml(r.subtitle || r.type)}</div>
        </div>
      </a>`;
    }).join('');
  },

  _escHtml(s) {
    if (!s) return '';
    const d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML;
  },

  /* ── Pull to refresh ── */

  initPullToRefresh() {
    let startY = 0;
    let pulling = false;
    const threshold = 80;

    let indicator = document.getElementById('pull-indicator');
    if (!indicator) {
      indicator = document.createElement('div');
      indicator.id = 'pull-indicator';
      indicator.className = 'pull-indicator';
      indicator.innerHTML = '<span class="pull-indicator-arrow">↓</span> Tirer pour rafraîchir';
      document.body.prepend(indicator);
    }

    document.addEventListener('touchstart', (e) => {
      if (window.scrollY === 0) {
        startY = e.touches[0].clientY;
        pulling = true;
      }
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
      if (!pulling) return;
      const diff = e.touches[0].clientY - startY;
      if (diff > 10 && diff < threshold * 2) {
        indicator.style.transform = `translateY(${Math.min(diff * 0.5, threshold)}px)`;
        indicator.style.opacity = Math.min(diff / threshold, 1);
      }
    }, { passive: true });

    document.addEventListener('touchend', () => {
      if (!pulling) return;
      pulling = false;
      const current = parseFloat(indicator.style.transform.replace(/[^0-9.-]/g, '')) || 0;
      if (current >= threshold * 0.8) {
        location.reload();
      }
      indicator.style.transform = 'translateY(0)';
      indicator.style.opacity = '0';
    }, { passive: true });
  },

  /* ── Helpers ── */

  formatDate(dateStr) {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return "Aujourd'hui";
    if (date.toDateString() === yesterday.toDateString()) return 'Hier';

    return date.toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  },

  formatTime(dateStr) {
    return new Date(dateStr).toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  },

  getOtherUser() {
    return this.currentUser === 'damien' ? 'lucie' : 'damien';
  },
};

/* ── User data ── */

const USERS = {
  damien: { id: 'damien', name: 'Damien', initial: 'D' },
  lucie: { id: 'lucie', name: 'Lucie', initial: 'L' },
};

/* ── Init ── */

document.addEventListener('DOMContentLoaded', () => App.init());

document.addEventListener('keydown', (e) => {
  // "/" opens search (unless typing in an input)
  if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
    e.preventDefault();
    App.openSearch();
  }
  // "Escape" closes search
  if (e.key === 'Escape') {
    App.closeSearch();
    App.closeAdminMenu();
  }
  // "n" opens quick add task on homepage (unless typing in an input)
  if (e.key === 'n' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
    const addModal = document.getElementById('add-task-modal');
    if (addModal) {
      e.preventDefault();
      App.openModal('add-task-modal');
    }
  }
});
