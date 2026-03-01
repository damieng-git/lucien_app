/* Paiements programmés — Fetch, render, wire add/edit/deactivate */

document.addEventListener('DOMContentLoaded', () => {
  function formatAmount(n) {
    return (Number(n) || 0).toLocaleString('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }) + ' €';
  }

  function formatDay(dom) {
    return dom === 1 ? '1er' : dom + '';
  }

  function paidByLabel(p) {
    return p.paid_by === 'damien' ? 'Damien' : p.paid_by === 'lucie' ? 'Lucie' : p.paid_by || '—';
  }

  function getMonthTitle() {
    const d = new Date();
    return d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  }

  async function fetchPayments() {
    const res = await fetch('/api/scheduled-payments');
    if (!res.ok) throw new Error('Erreur chargement');
    return res.json();
  }

  function renderPayments(payments) {
    const list = document.getElementById('payments-list');
    const totalEl = document.getElementById('payments-total');
    const titleEl = document.getElementById('payments-month-title');

    if (titleEl) titleEl.textContent = getMonthTitle();

    let monthlyTotal = 0;
    for (const p of payments) {
      monthlyTotal += Number(p.amount) || 0;
    }
    if (totalEl) totalEl.textContent = formatAmount(monthlyTotal);

    if (!list) return;

    if (!payments || payments.length === 0) {
      list.innerHTML = `
        <div class="card">
          <div class="empty-state">
            <div class="empty-state-icon">💳</div>
            <div class="empty-state-title">Aucun paiement programmé</div>
            <div class="empty-state-text">Ajoutez vos paiements récurrents (loyer, abonnements...)</div>
            <button class="btn btn-primary" id="payments-empty-add-btn">+ Ajouter un paiement</button>
          </div>
        </div>
      `;
      const addBtn = document.getElementById('payments-empty-add-btn');
      if (addBtn) addBtn.addEventListener('click', () => openAddModal());
      return;
    }

    let html = '<div class="card">';
    for (const p of payments) {
      const ratio = (p.split_ratio ?? 0) > 0 ? '50/50' : '100%';
      const autoBadge = p.auto_debit ? '<span class="badge badge-split" style="margin-left:4px">Prélèvement auto</span>' : '';
      html += `
        <div class="expense-item payment-item" data-payment-id="${p.id}" style="padding:12px 16px">
          <div class="expense-info" style="flex:1">
            <div class="expense-desc">${p.name}${autoBadge}</div>
            <div class="expense-meta">
              <span>${formatAmount(p.amount)}</span>
              <span>·</span>
              <span>Jour ${formatDay(p.day_of_month)}</span>
              <span>·</span>
              <span>${paidByLabel(p)}</span>
              <span>·</span>
              <span class="badge badge-split">${ratio}</span>
            </div>
          </div>
          <div style="display:flex;gap:8px">
            <button class="btn btn-secondary btn-sm payment-edit-btn" data-payment-id="${p.id}">Modifier</button>
            <button class="btn btn-secondary btn-sm payment-deactivate-btn" data-payment-id="${p.id}">Désactiver</button>
          </div>
        </div>
      `;
    }
    html += '</div>';
    list.innerHTML = html;

    list.querySelectorAll('.payment-edit-btn').forEach((btn) => {
      const p = payments.find((x) => String(x.id) === btn.dataset.paymentId);
      if (p) btn.addEventListener('click', () => openEditModal(p));
    });
    list.querySelectorAll('.payment-deactivate-btn').forEach((btn) => {
      const p = payments.find((x) => String(x.id) === btn.dataset.paymentId);
      if (p) btn.addEventListener('click', () => deactivatePayment(p));
    });
  }

  function openEditModal(payment) {
    document.getElementById('payment-name').value = payment.name;
    document.getElementById('payment-amount').value = payment.amount;
    document.getElementById('payment-day').value = payment.day_of_month;
    document.querySelectorAll('input[name="payment-paidby"]').forEach((r) => { r.checked = r.value === payment.paid_by; });
    document.getElementById('payment-category').value = payment.category || 'Loyer & charges';
    document.querySelectorAll('input[name="payment-split"]').forEach((r) => { r.checked = parseFloat(r.value) === (payment.split_ratio ?? 0); });
    document.getElementById('payment-autodebit').checked = !!payment.auto_debit;
    document.getElementById('payment-modal').dataset.editId = payment.id;
    document.querySelector('#payment-modal .modal-title').textContent = 'Modifier le paiement';
    App.openModal('payment-modal');
  }

  function openAddModal() {
    document.getElementById('payment-name').value = '';
    document.getElementById('payment-amount').value = '';
    document.getElementById('payment-day').value = '1';
    document.querySelector('input[name="payment-paidby"][value="damien"]').checked = true;
    document.getElementById('payment-category').value = 'Loyer & charges';
    document.querySelector('input[name="payment-split"][value="0"]').checked = true;
    document.getElementById('payment-autodebit').checked = false;
    document.getElementById('payment-modal').dataset.editId = '';
    document.querySelector('#payment-modal .modal-title').textContent = 'Ajouter un paiement';
    App.openModal('payment-modal');
  }

  async function savePayment() {
    const modal = document.getElementById('payment-modal');
    const editId = modal?.dataset?.editId;
    const isNew = !editId;

    const name = document.getElementById('payment-name')?.value?.trim();
    const amount = parseFloat(document.getElementById('payment-amount')?.value);
    const day = parseInt(document.getElementById('payment-day')?.value, 10);
    const paidBy = document.querySelector('input[name="payment-paidby"]:checked')?.value;
    const category = document.getElementById('payment-category')?.value;
    const splitVal = document.querySelector('input[name="payment-split"]:checked')?.value;
    const autoDebit = document.getElementById('payment-autodebit')?.checked;

    if (!name) {
      App.showToast('Nom requis');
      return;
    }
    if (!amount || amount <= 0) {
      App.showToast('Montant invalide');
      return;
    }
    if (!day || day < 1 || day > 31) {
      App.showToast('Jour invalide (1–31)');
      return;
    }

    const payload = {
      name,
      amount,
      day_of_month: day,
      paid_by: paidBy,
      category: category || 'Loyer & charges',
      split_ratio: splitVal ? parseFloat(splitVal) : 0,
      auto_debit: autoDebit ? 1 : 0
    };

    try {
      const url = isNew ? '/api/scheduled-payments' : `/api/scheduled-payments/${editId}`;
      const res = await fetch(url, {
        method: isNew ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        App.showToast(data.error || 'Erreur');
        return;
      }
      App.closeModal('payment-modal');
      App.showToast(isNew ? 'Paiement ajouté ✓' : 'Paiement modifié ✓');
      const result = await fetchPayments();
      renderPayments(result.scheduled_payments || []);
    } catch (err) {
      App.showToast('Erreur réseau');
    }
  }

  async function deactivatePayment(payment) {
    try {
      const res = await fetch(`/api/scheduled-payments/${payment.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        App.showToast(data.error || 'Erreur');
        return;
      }
      App.showToast('Paiement désactivé ✓');
      const result = await fetchPayments();
      renderPayments(result.scheduled_payments || []);
    } catch (err) {
      App.showToast('Erreur réseau');
    }
  }

  function wireAddButton() {
    const btn = document.querySelector('.page-header .btn-primary');
    if (btn) {
      btn.onclick = null;
      btn.addEventListener('click', () => openAddModal());
    }
  }

  function wireModalSave() {
    const saveBtn = document.querySelector('#payment-modal .btn-primary');
    if (saveBtn) {
      saveBtn.onclick = null;
      saveBtn.addEventListener('click', () => savePayment());
    }
  }

  async function init() {
    wireAddButton();
    wireModalSave();
    const data = await fetchPayments();
    renderPayments(data.scheduled_payments || []);
  }

  init();
});
