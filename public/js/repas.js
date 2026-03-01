const RepasPage = {
  weekOffset: 0,
  meals: [],
  recipes: [],

  async init() {
    await Promise.all([this.loadMeals(), this.loadRecipes()]);
    this.renderWeek();
    this.renderRecipes();
  },

  getWeekDates() {
    const now = new Date();
    const monday = new Date(now);
    monday.setDate(now.getDate() - now.getDay() + 1 + this.weekOffset * 7);
    const dates = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      dates.push(d.toISOString().slice(0, 10));
    }
    return dates;
  },

  async loadMeals() {
    const dates = this.getWeekDates();
    try {
      const res = await fetch(`/api/meal-plan?from=${dates[0]}&to=${dates[6]}`);
      if (res.ok) {
        const data = await res.json();
        this.meals = data.meals || [];
      }
    } catch {}
  },

  async loadRecipes() {
    try {
      const res = await fetch('/api/recipes');
      if (res.ok) {
        const data = await res.json();
        this.recipes = data.recipes || [];
      }
    } catch {}
  },

  renderWeek() {
    const dates = this.getWeekDates();
    const label = document.getElementById('repas-week-label');
    const grid = document.getElementById('repas-grid');
    if (!grid) return;

    const dayNames = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
    const today = new Date().toISOString().slice(0, 10);

    if (label) {
      const start = new Date(dates[0]);
      const end = new Date(dates[6]);
      label.textContent = `${start.toLocaleDateString('fr-FR', {day:'numeric', month:'short'})} — ${end.toLocaleDateString('fr-FR', {day:'numeric', month:'short'})}`;
    }

    let html = '';
    dates.forEach((date, i) => {
      const isToday = date === today;
      const lunch = this.meals.find(m => m.date === date && m.meal_type === 'lunch');
      const dinner = this.meals.find(m => m.date === date && m.meal_type === 'dinner');
      const dayNum = new Date(date).getDate();

      html += `<div class="card" style="margin-bottom:8px;${isToday ? 'border-color:var(--primary)' : ''}">
        <div style="font-weight:600;font-size:0.875rem;margin-bottom:8px;color:${isToday ? 'var(--primary)' : 'var(--text)'}">${dayNames[i]} ${dayNum}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <div style="font-size:0.8125rem;color:var(--text-secondary)">
            <span style="color:var(--text-muted)">🥗</span> ${lunch ? this.esc(lunch.custom_meal || lunch.recipe_title || '—') : '<span style="color:var(--text-muted)">—</span>'}
          </div>
          <div style="font-size:0.8125rem;color:var(--text-secondary)">
            <span style="color:var(--text-muted)">🍝</span> ${dinner ? this.esc(dinner.custom_meal || dinner.recipe_title || '—') : '<span style="color:var(--text-muted)">—</span>'}
          </div>
        </div>
      </div>`;
    });

    grid.innerHTML = html;
  },

  renderRecipes() {
    const container = document.getElementById('recipes-list');
    if (!container) return;
    if (this.recipes.length === 0) {
      container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📖</div><div class="empty-state-title">Aucune recette</div><div class="empty-state-text">Ajoutez vos recettes préférées.</div></div>';
      return;
    }
    container.innerHTML = this.recipes.map(r =>
      `<div class="card" style="margin-bottom:8px;cursor:pointer" onclick="RepasPage.openRecipeModal(${r.id})">
        <div class="card-title">${this.esc(r.title)}</div>
        <div class="card-subtitle">${r.prep_time || 0} min prep · ${r.cook_time || 0} min cuisson</div>
      </div>`
    ).join('');
  },

  prevWeek() { this.weekOffset--; this.loadMeals().then(() => this.renderWeek()); },
  nextWeek() { this.weekOffset++; this.loadMeals().then(() => this.renderWeek()); },

  openAddModal() {
    document.getElementById('meal-date').value = new Date().toISOString().slice(0, 10);
    document.getElementById('meal-custom').value = '';
    App.openModal('meal-modal');
  },

  async saveMeal() {
    const payload = {
      date: document.getElementById('meal-date').value,
      meal_type: document.getElementById('meal-type').value,
      custom_meal: document.getElementById('meal-custom').value.trim() || null,
      cook: document.getElementById('meal-cook').value || null,
    };
    if (!payload.date) { App.showToast('Date requise'); return; }
    try {
      const res = await fetch('/api/meal-plan', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
      if (res.ok) {
        App.closeModal('meal-modal');
        App.showToast('Repas ajouté ✓');
        await this.loadMeals();
        this.renderWeek();
      } else {
        const d = await res.json().catch(() => ({}));
        App.showToast(d.error || 'Erreur');
      }
    } catch { App.showToast('Erreur réseau'); }
  },

  openRecipeModal(id) {
    document.getElementById('recipe-modal-title').textContent = id ? 'Modifier la recette' : 'Nouvelle recette';
    if (id) {
      const r = this.recipes.find(x => x.id === id);
      if (!r) return;
      document.getElementById('recipe-title').value = r.title || '';
      document.getElementById('recipe-prep').value = r.prep_time || '';
      document.getElementById('recipe-cook').value = r.cook_time || '';
      document.getElementById('recipe-ingredients').value = r.ingredients ? (typeof r.ingredients === 'string' ? r.ingredients : JSON.parse(r.ingredients).join('\n')) : '';
      document.getElementById('recipe-steps').value = r.steps ? (typeof r.steps === 'string' ? r.steps : JSON.parse(r.steps).join('\n')) : '';
    } else {
      document.getElementById('recipe-title').value = '';
      document.getElementById('recipe-prep').value = '';
      document.getElementById('recipe-cook').value = '';
      document.getElementById('recipe-ingredients').value = '';
      document.getElementById('recipe-steps').value = '';
    }
    this._editRecipeId = id;
    App.openModal('recipe-modal');
  },

  async saveRecipe() {
    const title = document.getElementById('recipe-title').value.trim();
    if (!title) { App.showToast('Titre requis'); return; }
    const payload = {
      title,
      prep_time: parseInt(document.getElementById('recipe-prep').value) || null,
      cook_time: parseInt(document.getElementById('recipe-cook').value) || null,
      ingredients: document.getElementById('recipe-ingredients').value.trim() || null,
      steps: document.getElementById('recipe-steps').value.trim() || null,
      created_by: App.currentUser,
    };
    try {
      const url = this._editRecipeId ? `/api/recipes/${this._editRecipeId}` : '/api/recipes';
      const method = this._editRecipeId ? 'PUT' : 'POST';
      const res = await fetch(url, { method, headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
      if (res.ok) {
        App.closeModal('recipe-modal');
        App.showToast(this._editRecipeId ? 'Recette modifiée ✓' : 'Recette ajoutée ✓');
        await this.loadRecipes();
        this.renderRecipes();
      } else {
        const d = await res.json().catch(() => ({}));
        App.showToast(d.error || 'Erreur');
      }
    } catch { App.showToast('Erreur réseau'); }
  },

  esc(s) { if (!s) return ''; const d = document.createElement('div'); d.textContent = s; return d.innerHTML; },
};

document.addEventListener('DOMContentLoaded', () => RepasPage.init());
