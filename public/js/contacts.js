/* Contacts -- Fetch, render, filter, CRUD */

const ContactsPage = {
  contacts: [],
  editingId: null,

  async load() {
    try {
      const res = await fetch('/api/contacts');
      if (!res.ok) throw new Error('Erreur chargement contacts');
      const data = await res.json();
      this.contacts = data.contacts || [];
      this.render(this.contacts);
    } catch (err) {
      App.showToast(err.message || 'Erreur de chargement');
    }
  },

  render(contacts) {
    const container = document.getElementById('contacts-list');
    if (!container) return;

    if (!contacts || contacts.length === 0) {
      container.innerHTML =
        '<div class="empty-state">' +
        '<div class="empty-state-icon">&#x1F465;</div>' +
        '<div class="empty-state-title">Aucun contact</div>' +
        '<div class="empty-state-text">Ajoutez votre premier contact</div>' +
        '<button class="btn btn-primary" onclick="ContactsPage.openModal(null)">+ Ajouter</button>' +
        '</div>';
      return;
    }

    const grouped = {};
    for (const c of contacts) {
      const rel = c.relationship || 'Autre';
      if (!grouped[rel]) grouped[rel] = [];
      grouped[rel].push(c);
    }

    const ICONS = { 'Famille': '\uD83D\uDC68\u200D\uD83D\uDC69\u200D\uD83D\uDC67', 'Amis': '\uD83E\uDEC2', 'Coll\u00E8gue': '\uD83D\uDCBC', 'Voisin': '\uD83C\uDFD8\uFE0F', 'Autre': '\uD83D\uDCCC' };
    let html = '';

    for (const [rel, list] of Object.entries(grouped)) {
      const icon = ICONS[rel] || '\uD83D\uDCCC';
      html += '<div style="margin-bottom:16px">';
      html += '<div class="text-muted" style="font-size:0.8rem;margin-bottom:6px">' + icon + ' ' + rel + '</div>';
      for (const c of list) {
        const bday = c.birthday
          ? new Date(c.birthday + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
          : '';
        html += '<div class="expense-item" style="cursor:pointer" onclick="ContactsPage.openModal(' + c.id + ')">';
        html += '<div class="expense-icon" style="font-size:1.4rem">' + icon + '</div>';
        html += '<div class="expense-info">';
        html += '<div class="expense-desc">' + ContactsPage._esc(c.name) + '</div>';
        html += '<div class="expense-meta">';
        if (bday) html += '<span>\uD83C\uDF82 ' + bday + '</span>';
        if (c.phone) html += '<span>\uD83D\uDCDE ' + ContactsPage._esc(c.phone) + '</span>';
        html += '</div>';
        if (c.notes) html += '<div class="expense-meta" style="margin-top:2px"><span>' + ContactsPage._esc(c.notes) + '</span></div>';
        html += '</div></div>';
      }
      html += '</div>';
    }

    container.innerHTML = html;
  },

  filter(rel) {
    document.querySelectorAll('#contact-filter-chips .chip').forEach(function(c) { c.classList.remove('active'); });
    event.target.classList.add('active');

    if (rel === 'all') {
      this.render(this.contacts);
    } else {
      this.render(this.contacts.filter(function(c) { return c.relationship === rel; }));
    }
  },

  openModal(id) {
    this.editingId = id;
    var title = document.getElementById('contact-modal-title');

    document.getElementById('contact-name').value = '';
    document.getElementById('contact-relationship').value = 'Famille';
    document.getElementById('contact-birthday').value = '';
    document.getElementById('contact-phone').value = '';
    document.getElementById('contact-email').value = '';
    document.getElementById('contact-notes').value = '';
    document.querySelector('input[name="contact-visible"][value="both"]').checked = true;

    if (id) {
      var c = this.contacts.find(function(x) { return x.id === id; });
      if (c) {
        title.textContent = 'Modifier le contact';
        document.getElementById('contact-name').value = c.name || '';
        document.getElementById('contact-relationship').value = c.relationship || 'Famille';
        document.getElementById('contact-birthday').value = c.birthday || '';
        document.getElementById('contact-phone').value = c.phone || '';
        document.getElementById('contact-email').value = c.email || '';
        document.getElementById('contact-notes').value = c.notes || '';
        var radio = document.querySelector('input[name="contact-visible"][value="' + (c.visible_to || 'both') + '"]');
        if (radio) radio.checked = true;
      }
    } else {
      title.textContent = 'Nouveau contact';
    }

    App.openModal('contact-modal');
  },

  async save() {
    var name = document.getElementById('contact-name').value.trim();
    if (!name) { App.showToast('Le nom est requis'); return; }

    var body = {
      name: name,
      relationship: document.getElementById('contact-relationship').value,
      birthday: document.getElementById('contact-birthday').value || null,
      phone: document.getElementById('contact-phone').value.trim() || null,
      email: document.getElementById('contact-email').value.trim() || null,
      notes: document.getElementById('contact-notes').value.trim() || null,
      visible_to: (document.querySelector('input[name="contact-visible"]:checked') || {}).value || 'both'
    };

    try {
      var url = this.editingId ? '/api/contacts/' + this.editingId : '/api/contacts';
      var method = this.editingId ? 'PUT' : 'POST';
      var res = await fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      var data = await res.json().catch(function() { return {}; });
      if (!res.ok) { App.showToast(data.error || 'Erreur'); return; }

      App.closeModal('contact-modal');
      App.showToast(this.editingId ? 'Contact modifi\u00E9 \u2713' : 'Contact ajout\u00E9 \u2713');
      this.load();
    } catch (err) {
      App.showToast('Erreur r\u00E9seau');
    }
  },

  async deleteContact(id) {
    if (!confirm('Supprimer ce contact ?')) return;
    try {
      var res = await fetch('/api/contacts/' + id, { method: 'DELETE' });
      if (!res.ok) { App.showToast('Erreur suppression'); return; }
      App.showToast('Contact supprim\u00E9');
      this.load();
    } catch (err) {
      App.showToast('Erreur r\u00E9seau');
    }
  },

  _esc: function(s) {
    if (!s) return '';
    var d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML;
  }
};

document.addEventListener('DOMContentLoaded', function() {
  ContactsPage.load();

  document.querySelectorAll('#contact-filter-chips .chip').forEach(function(chip) {
    chip.addEventListener('click', function() {
      ContactsPage.filter(chip.dataset.filter);
    });
  });
});
