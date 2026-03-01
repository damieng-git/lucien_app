/* Listes — Fetch lists, detail view, add items, check/delete */

document.addEventListener('DOMContentLoaded', () => {
  let currentListId = null;
  let currentList = null;

  async function fetchLists() {
    const res = await fetch('/api/lists');
    if (!res.ok) throw new Error('Erreur chargement des listes');
    return res.json();
  }

  async function fetchListItems(listId) {
    const res = await fetch(`/api/lists/${listId}/items`);
    if (!res.ok) throw new Error('Erreur chargement des éléments');
    return res.json();
  }

  function renderListOverview(lists) {
    const container = document.getElementById('lists-container');
    if (!container) return;

    if (lists.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📝</div>
          <div class="empty-state-title">Aucune liste</div>
          <div class="empty-state-text">Créez votre première liste pour organiser vos courses, idées cadeaux, ou tout ce que vous voulez.</div>
          <button class="btn btn-primary" onclick="App.openModal('list-modal')">+ Nouvelle liste</button>
        </div>
      `;
      return;
    }

    const pinnedLists = lists.filter((l) => l.pinned);
    const regularLists = lists.filter((l) => !l.pinned);

    let html = '';
    if (pinnedLists.length > 0) {
      html += '<div class="lists-pinned" style="margin-bottom:16px"><div style="font-size:0.75rem;color:var(--text-muted);margin-bottom:8px">📌 Épinglées</div>';
      html += '<div class="lists-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px">';
      for (const list of pinnedLists) {
        html += `
          <div class="card list-card" data-list-id="${list.id}" style="cursor:pointer;padding:16px;text-align:center">
            <div style="font-size:2rem;margin-bottom:8px">${list.icon || '📝'}</div>
            <div style="font-weight:600">${list.title || 'Sans titre'}</div>
            <div class="text-muted" style="font-size:0.85rem">${list.item_count || 0} éléments</div>
          </div>
        `;
      }
      html += '</div></div>';
    }
    if (regularLists.length > 0) {
      html += '<div class="lists-regular">';
      if (pinnedLists.length > 0) html += '<div style="font-size:0.75rem;color:var(--text-muted);margin-bottom:8px">Autres listes</div>';
      html += '<div class="lists-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px">';
      for (const list of regularLists) {
        html += `
          <div class="card list-card" data-list-id="${list.id}" style="cursor:pointer;padding:16px;text-align:center">
            <div style="font-size:2rem;margin-bottom:8px">${list.icon || '📝'}</div>
            <div style="font-weight:600">${list.title || 'Sans titre'}</div>
            <div class="text-muted" style="font-size:0.85rem">${list.item_count || 0} éléments</div>
          </div>
        `;
      }
      html += '</div></div>';
    }

    container.innerHTML = html;

    const allLists = [...pinnedLists, ...regularLists];
    container.querySelectorAll('.list-card').forEach((card) => {
      card.addEventListener('click', () => openListDetail(allLists.find((l) => String(l.id) === card.dataset.listId)));
    });
  }

  function renderListDetail(list, items) {
    const container = document.getElementById('lists-container');
    if (!container) return;

    const isGrocery = list.list_type === 'grocery';

    let html = `
      <div style="margin-bottom:16px">
        <button class="btn btn-secondary btn-sm" id="list-back-btn">← Retour</button>
      </div>
      <div class="card" id="list-detail-card">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:16px">
          <span style="font-size:1.5rem">${list.icon || '📝'}</span>
          <h2 style="margin:0;font-size:1.25rem">${list.title || 'Sans titre'}</h2>
        </div>
        <div id="list-items-container">
    `;

    for (const item of items) {
      const isBought = isGrocery ? !!item.bought_by : !!item.checked;
      const checked = isBought ? 'checked' : '';
      const quantityBadge = isGrocery && item.quantity ? `<span class="badge badge-split" style="margin-right:4px">×${escapeHtml(item.quantity)}</span>` : '';
      const aisleTag = isGrocery && item.aisle ? `<span class="badge" style="font-size:0.7rem;background:var(--bg-warm);color:var(--text-muted)">${escapeHtml(item.aisle)}</span>` : '';
      html += `
        <div class="list-item-row" data-item-id="${item.id}" style="display:flex;align-items:center;gap:12px;padding:8px 0;border-bottom:1px solid var(--border-color,#eee)">
          <label style="display:flex;align-items:center;gap:8px;flex:1;cursor:pointer">
            <input type="checkbox" class="list-item-check" data-item-id="${item.id}" data-grocery="${isGrocery}" ${checked}>
            ${quantityBadge}
            ${aisleTag}
            <span style="text-decoration:${isBought ? 'line-through' : 'none'};color:${isBought ? 'var(--text-muted)' : 'inherit'}">${escapeHtml(item.content)}</span>
          </label>
          <button class="btn btn-secondary btn-sm list-item-delete" data-item-id="${item.id}">Suppr.</button>
        </div>
      `;
    }

    html += `
        </div>
        <div style="margin-top:16px;display:flex;gap:8px">
          <input type="text" class="form-input" id="list-new-item-input" placeholder="Nouvel élément..." style="flex:1">
          <button class="btn btn-primary" id="list-add-item-btn">Ajouter</button>
        </div>
      </div>
    `;

    container.innerHTML = html;

    document.getElementById('list-back-btn').addEventListener('click', showListOverview);
    document.getElementById('list-add-item-btn').addEventListener('click', addItem);
    document.getElementById('list-new-item-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') addItem();
    });

    container.querySelectorAll('.list-item-check').forEach((cb) => {
      cb.addEventListener('change', () => {
        const itemId = parseInt(cb.dataset.itemId, 10);
        const isGroceryItem = cb.dataset.grocery === 'true';
        if (isGroceryItem) {
          toggleBought(itemId, cb.checked);
        } else {
          toggleItem(itemId, cb.checked);
        }
      });
    });
    container.querySelectorAll('.list-item-delete').forEach((btn) => {
      btn.addEventListener('click', () => deleteItem(parseInt(btn.dataset.itemId, 10)));
    });
  }

  function escapeHtml(s) {
    const div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  async function openListDetail(list) {
    if (!list) return;
    currentListId = list.id;
    currentList = list;
    try {
      const data = await fetchListItems(list.id);
      renderListDetail(list, data.items || []);
    } catch (err) {
      App.showToast(err.message || 'Erreur');
    }
  }

  async function showListOverview() {
    currentListId = null;
    currentList = null;
    const data = await fetchLists();
    renderListOverview(data.lists || []);
  }

  async function addItem() {
    const input = document.getElementById('list-new-item-input');
    const content = input?.value?.trim();
    if (!content || !currentListId) return;
    if (!App.currentUser) {
      App.showToast('Sélectionne un profil d\'abord');
      return;
    }

    try {
      const res = await fetch(`/api/lists/${currentListId}/items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, added_by: App.currentUser })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        App.showToast(data.error || 'Erreur');
        return;
      }
      input.value = '';
      App.showToast('Élément ajouté ✓');
      const itemsData = await fetchListItems(currentListId);
      renderListDetail(currentList, itemsData.items || []);
    } catch (err) {
      App.showToast('Erreur réseau');
    }
  }

  async function toggleItem(itemId, checked) {
    if (!currentListId) return;
    try {
      const res = await fetch(`/api/lists/${currentListId}/items/${itemId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checked: checked ? 1 : 0 })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        App.showToast(data.error || 'Erreur');
        return;
      }
      App.showToast(checked ? 'Coché ✓' : 'Décoché');
    } catch (err) {
      App.showToast('Erreur réseau');
    }
  }

  async function toggleBought(itemId, bought) {
    if (!currentListId) return;
    try {
      const res = await fetch(`/api/lists/${currentListId}/items/${itemId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bought_by: bought ? App.currentUser : null })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        App.showToast(data.error || 'Erreur');
        return;
      }
      const itemsData = await fetchListItems(currentListId);
      renderListDetail(currentList, itemsData.items || []);
    } catch (err) {
      App.showToast('Erreur réseau');
    }
  }

  async function deleteItem(itemId) {
    if (!currentListId) return;
    try {
      const res = await fetch(`/api/lists/${currentListId}/items/${itemId}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        App.showToast(data.error || 'Erreur');
        return;
      }
      App.showToast('Élément supprimé ✓');
      const itemsData = await fetchListItems(currentListId);
      renderListDetail(currentList, itemsData.items || []);
    } catch (err) {
      App.showToast('Erreur réseau');
    }
  }

  function wireNewListModal() {
    const createBtn = document.querySelector('#list-modal .btn-primary');
    if (!createBtn) return;

    createBtn.onclick = null;
    createBtn.addEventListener('click', async () => {
      const title = document.getElementById('list-title')?.value?.trim();
      const icon = document.getElementById('list-icon')?.value?.trim() || '📝';
      const visibleTo = document.querySelector('input[name="list-visible"]:checked')?.value || 'both';
      const listType = document.getElementById('list-type')?.value || 'general';

      if (!title) {
        App.showToast('Titre requis');
        return;
      }
      if (!App.currentUser) {
        App.showToast('Sélectionne un profil d\'abord');
        return;
      }

      try {
        const res = await fetch('/api/lists', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            icon,
            list_type: listType,
            visible_to: visibleTo,
            created_by: App.currentUser
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          App.showToast(data.error || 'Erreur');
          return;
        }
        App.closeModal('list-modal');
        document.getElementById('list-title').value = '';
        document.getElementById('list-icon').value = '';
        const listTypeEl = document.getElementById('list-type');
        if (listTypeEl) listTypeEl.value = 'general';
        App.showToast('Liste créée ✓');
        const result = await fetchLists();
        renderListOverview(result.lists || []);
      } catch (err) {
        App.showToast('Erreur réseau');
      }
    });
  }

  async function ensureNotesRapides(lists) {
    const exists = lists.some((l) => l.title === 'Notes rapides');
    if (exists) return;
    if (!App.currentUser) return;
    try {
      await fetch('/api/lists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Notes rapides',
          icon: '📌',
          list_type: 'notes',
          created_by: App.currentUser,
          visible_to: 'both',
          pinned: 1
        })
      });
    } catch (err) {
      App.showToast('Erreur création Notes rapides');
    }
  }

  async function init() {
    wireNewListModal();
    let data = await fetchLists();
    let lists = data.lists || [];
    await ensureNotesRapides(lists);
    data = await fetchLists();
    lists = data.lists || [];
    renderListOverview(lists);
  }

  init();
});
