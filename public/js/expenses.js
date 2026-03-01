/* Dépenses — Fetch, render, wire expense modal */

document.addEventListener('DOMContentLoaded', () => {
  const CATEGORY_ICONS = {
    'Courses': '🛒',
    'Maison': '🏠',
    'Chat': '🐱',
    'Abonnements': '📱',
    'Loyer & charges': '🏠',
    'Santé': '💊',
    'Transport': '🚗',
    'Restaurant': '🍽️',
    'Loisirs': '🎮',
    'Autre': '📦'
  };

  function formatAmount(n) {
    return (Number(n) || 0).toLocaleString('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }) + ' €';
  }

  function getCurrentMonth() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function formatMonthKey(monthKey) {
    const [y, m] = monthKey.split('-');
    const date = new Date(parseInt(y, 10), parseInt(m, 10) - 1);
    return date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  }

  function formatDateFr(dateStr) {
    return new Date(dateStr).toLocaleDateString('fr-FR', {
      weekday: 'short',
      day: 'numeric',
      month: 'short'
    });
  }

  function getIcon(category) {
    return CATEGORY_ICONS[category] || '💰';
  }

  async function fetchExpenses(month) {
    const res = await fetch(`/api/expenses?month=${month}`);
    if (!res.ok) throw new Error('Erreur lors du chargement des dépenses');
    return res.json();
  }

  async function fetchScheduledPayments() {
    const res = await fetch('/api/scheduled-payments');
    if (!res.ok) throw new Error('Erreur lors du chargement des paiements');
    return res.json();
  }

  function renderSummary(summary, monthKey) {
    const box = document.querySelector('.summary-box');
    if (!box) return;

    const paidD = summary.paid?.damien ?? 0;
    const paidL = summary.paid?.lucie ?? 0;
    const effD = summary.effective?.damien ?? 0;
    const effL = summary.effective?.lucie ?? 0;
    const s = summary.settlement;

    let settlementHtml = '';
    if (s && s.amount > 0) {
      const fromName = s.from === 'damien' ? 'Damien' : 'Lucie';
      const toName = s.to === 'damien' ? 'Damien' : 'Lucie';
      settlementHtml = `<div class="summary-highlight mt-4">${fromName} doit ${formatAmount(s.amount)} à ${toName}</div>`;
    }

    box.innerHTML = `
      <div class="summary-box-title">${formatMonthKey(monthKey)}</div>
      <div class="summary-row">
        <span>Damien a payé</span>
        <span>${formatAmount(paidD)}</span>
      </div>
      <div class="summary-row">
        <span>Lucie a payé</span>
        <span>${formatAmount(paidL)}</span>
      </div>
      <div class="summary-divider"></div>
      <div class="summary-row">
        <span>Après partages</span>
        <span>D: ${formatAmount(effD)} · L: ${formatAmount(effL)}</span>
      </div>
      ${settlementHtml}
    `;
  }

  function renderExpenseList(expenses) {
    const container = document.getElementById('expense-list');
    if (!container) return;

    if (!expenses || expenses.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">💰</div>
          <div class="empty-state-title">Aucune dépense</div>
          <div class="empty-state-text">Ajoutez votre première dépense...</div>
          <button class="btn btn-primary" onclick="App.openModal('expense-modal')">+ Ajouter une dépense</button>
        </div>
      `;
      return;
    }

    const byDate = {};
    for (const e of expenses) {
      const key = (e.date || '').slice(0, 10);
      if (!byDate[key]) byDate[key] = [];
      byDate[key].push(e);
    }
    const keys = Object.keys(byDate).sort().reverse();

    let html = '';
    for (const key of keys) {
      const items = byDate[key];
      const label = key ? formatDateFr(key + 'T12:00:00') : 'Date inconnue';
      html += `<div class="expense-date-group" style="margin-bottom:12px"><div class="text-muted" style="font-size:0.8rem;margin-bottom:4px">${label}</div>`;
      for (const e of items) {
        const splitBadge = (e.split_ratio ?? 0) > 0
          ? `<span class="badge badge-split">50/50</span>`
          : '';
        html += `
          <div class="expense-item">
            <div class="expense-icon">${getIcon(e.category)}</div>
            <div class="expense-info">
              <div class="expense-desc">${e.description || e.category}</div>
              <div class="expense-meta">
                <span>${e.paid_by === 'damien' ? 'Damien' : 'Lucie'}</span>
                <span>·</span>
                <span>${e.category}</span>
                ${splitBadge ? ` <span>·</span> ${splitBadge}` : ''}
              </div>
            </div>
            <div class="text-right">
              <div class="expense-amount">${formatAmount(e.amount)}</div>
            </div>
          </div>
        `;
      }
      html += '</div>';
    }

    container.innerHTML = html;
  }

  function renderScheduledPayments(payments) {
    const sections = document.querySelectorAll('.section');
    const firstSection = sections[0];
    if (!firstSection) return;

    let card = firstSection.querySelector('.card');
    if (!card) {
      card = document.createElement('div');
      card.className = 'card';
      firstSection.appendChild(card);
    }

    const paidByLabel = (p) => {
      if (p.paid_by === 'damien') return 'Damien';
      if (p.paid_by === 'lucie') return 'Lucie';
      return p.paid_by || '—';
    };

    const dayLabel = (dom) => (dom === 1 ? '1er' : dom + '');
    const monthNames = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
    const now = new Date();

    let html = '';
    for (const p of (payments.scheduled_payments || [])) {
      const dateLabel = `${dayLabel(p.day_of_month)} ${monthNames[now.getMonth()]}`;
      const ratio = (p.split_ratio ?? 0) > 0 ? '50/50' : '100%';
      const autoBadge = p.auto_debit ? '<span class="badge badge-split" style="margin-left:4px">Prélèvement auto</span>' : '';
      html += `
        <div class="expense-item">
          <div class="expense-icon">${getIcon(p.category || 'Autre')}</div>
          <div class="expense-info">
            <div class="expense-desc">${p.name}${autoBadge}</div>
            <div class="expense-meta">
              <span>${paidByLabel(p)}</span>
              <span>·</span>
              <span>${dateLabel}</span>
              <span>·</span>
              <span class="badge badge-split">${ratio}</span>
            </div>
          </div>
          <div class="text-right">
            <div class="expense-amount">${formatAmount(p.amount)}</div>
          </div>
        </div>
      `;
    }

    card.innerHTML = html || '<div class="text-muted" style="padding:16px">Aucun paiement programmé</div>';
  }

  async function loadData() {
    const month = getCurrentMonth();
    try {
      const [expData, payData] = await Promise.all([
        fetchExpenses(month),
        fetchScheduledPayments()
      ]);
      renderSummary(expData.summary || {}, month);
      renderExpenseList(expData.expenses || []);
      renderScheduledPayments(payData);
    } catch (err) {
      App.showToast(err.message || 'Erreur de chargement');
    }
  }

  function wireExpenseModal() {
    const btn = document.querySelector('#expense-modal .btn-primary');
    if (!btn) return;

    btn.onclick = null;
    btn.addEventListener('click', async () => {
      const paidBy = document.querySelector('input[name="expense-person"]:checked')?.value;
      const amount = parseFloat(document.getElementById('expense-amount')?.value);
      const category = document.getElementById('expense-category')?.value;
      const description = document.getElementById('expense-desc')?.value?.trim() || '';
      const splitVal = document.querySelector('input[name="expense-split"]:checked')?.value;
      const splitRatio = splitVal ? parseFloat(splitVal) : 0;

      if (!paidBy || !category) {
        App.showToast('Remplis au moins payeur et catégorie');
        return;
      }
      if (!amount || amount <= 0) {
        App.showToast('Montant invalide');
        return;
      }

      try {
        const res = await fetch('/api/expenses', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            paid_by: paidBy,
            amount,
            category,
            description: description || undefined,
            split_ratio: splitRatio
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          App.showToast(data.error || 'Erreur');
          return;
        }
        App.closeModal('expense-modal');
        document.getElementById('expense-amount').value = '';
        document.getElementById('expense-desc').value = '';
        App.showToast('Dépense enregistrée ✓');
        loadData();
      } catch (err) {
        App.showToast('Erreur réseau');
      }
    });
  }

  loadData();
  wireExpenseModal();
});
