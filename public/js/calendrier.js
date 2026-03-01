/* Calendrier — calendar grid with spanning event bars, day detail, and add modal */

const CalPage = {
  currentYear: new Date().getFullYear(),
  currentMonth: new Date().getMonth(),

  MONTH_NAMES: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  DAY_NAMES: ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'],

  TYPE_COLORS: {
    event: 'bar-event',
    reminder: 'bar-reminder',
    trip: 'bar-trip',
    birthday: 'bar-birthday',
    payment: 'bar-payment',
    task: 'bar-task',
    overdue: 'bar-overdue',
  },

  cachedData: {},

  toDateStr(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },

  parseDateStr(s) {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  },

  addDays(date, n) {
    const d = new Date(date);
    d.setDate(d.getDate() + n);
    return d;
  },

  dayOfWeekMon(d) {
    return (d.getDay() + 6) % 7;
  },

  /* ── Data fetching ── */

  async fetchData(year, month) {
    const monthStr = `${year}-${String(month + 1).padStart(2, '0')}`;
    const [tasksRes, logsRes, eventsRes, paymentsRes, contactsRes] = await Promise.all([
      fetch('/api/tasks'),
      fetch('/api/logs?days=90'),
      fetch(`/api/events?month=${monthStr}`),
      fetch('/api/scheduled-payments'),
      fetch('/api/contacts')
    ]);

    const tasks = (tasksRes.ok ? await tasksRes.json() : { tasks: [] }).tasks || [];
    const logs = (logsRes.ok ? await logsRes.json() : { logs: [] }).logs || [];
    const events = (eventsRes.ok ? await eventsRes.json() : { events: [] }).events || [];
    const payments = (paymentsRes.ok ? await paymentsRes.json() : { scheduled_payments: [] }).scheduled_payments || [];
    const contacts = (contactsRes.ok ? await contactsRes.json() : { contacts: [] }).contacts || [];

    return { tasks, logs, events, payments, contacts };
  },

  /* ── Task due dates ── */

  computeTasksByDate(tasks, logs) {
    const byDate = {};
    const today = this.toDateStr(new Date());
    const logsByTask = {};
    for (const log of logs) {
      if (!logsByTask[log.task_id]) logsByTask[log.task_id] = [];
      logsByTask[log.task_id].push(log);
    }
    for (const task of tasks) {
      const freq = task.frequency_days;
      if (!freq) continue;
      const taskLogs = (logsByTask[task.id] || []).sort((a, b) => (b.completed_at || '').localeCompare(a.completed_at || ''));
      const last = taskLogs[0];

      let nextDue;
      if (last) {
        const lastDate = this.parseDateStr((last.completed_at || '').slice(0, 10));
        nextDue = this.addDays(lastDate, freq);
      } else if (task.first_due_date) {
        nextDue = this.parseDateStr(task.first_due_date);
      } else {
        continue;
      }
      const nextStr = this.toDateStr(nextDue);
      if (!byDate[nextStr]) byDate[nextStr] = { tasks: [], overdue: [] };
      const entry = { ...task, task_name: task.name };
      if (nextStr < today) {
        byDate[nextStr].overdue.push(entry);
      } else {
        byDate[nextStr].tasks.push(entry);
      }
    }
    return byDate;
  },

  /* ── Events expansion ── */

  expandEventsForMonth(events, year, month) {
    const result = [];
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0);

    for (const ev of events) {
      const startDate = this.parseDateStr((ev.start_date || '').slice(0, 10));
      const endDate = ev.end_date ? this.parseDateStr((ev.end_date || '').slice(0, 10)) : startDate;
      const rec = ev.recurrence || 'none';

      if (rec === 'none') {
        result.push({ ...ev, _startDate: startDate, _endDate: endDate });
      } else if (rec === 'weekly') {
        let d = new Date(startDate);
        while (d < monthStart) d.setDate(d.getDate() + 7);
        while (d <= monthEnd) {
          result.push({ ...ev, _startDate: new Date(d), _endDate: new Date(d) });
          d.setDate(d.getDate() + 7);
        }
      } else if (rec === 'monthly') {
        const day = Math.min(startDate.getDate(), new Date(year, month + 1, 0).getDate());
        const d = new Date(year, month, day);
        if (d >= monthStart && d <= monthEnd) result.push({ ...ev, _startDate: d, _endDate: d });
      } else if (rec === 'yearly') {
        if (startDate.getMonth() === month) {
          const d = new Date(year, month, startDate.getDate());
          if (d >= monthStart && d <= monthEnd) result.push({ ...ev, _startDate: d, _endDate: d });
        }
      }
    }
    return result;
  },

  /* ── Birthdays ── */

  birthdaysForMonth(contacts, year, month) {
    const result = [];
    for (const c of contacts) {
      if (!c.birthday || c.birthday.length < 10) continue;
      const parts = c.birthday.split('-');
      if (parseInt(parts[1], 10) !== month + 1) continue;
      const day = parseInt(parts[2], 10);
      const d = new Date(year, month, day);
      result.push({ name: c.name, birthday: c.birthday, _startDate: d, _endDate: d, type: 'birthday', title: `🎂 ${c.name}` });
    }
    return result;
  },

  /* ── Payments ── */

  paymentsForMonth(payments, year, month) {
    const result = [];
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (const p of payments) {
      const dom = Math.min(p.day_of_month || 1, daysInMonth);
      const d = new Date(year, month, dom);
      result.push({ ...p, _startDate: d, _endDate: d, type: 'payment', title: `💳 ${p.name}` });
    }
    return result;
  },

  /* ── Render calendar (week-by-week with spanning bars) ── */

  async renderCalendar(year, month) {
    const monthEl = document.getElementById('cal-month');
    const daysEl = document.getElementById('cal-days');
    if (monthEl) monthEl.textContent = `${this.MONTH_NAMES[month]} ${year}`;
    if (!daysEl) return;

    const data = await this.fetchData(year, month);
    const tasksByDate = this.computeTasksByDate(data.tasks, data.logs);
    const expandedEvents = this.expandEventsForMonth(data.events, year, month);
    const birthdays = this.birthdaysForMonth(data.contacts, year, month);
    const payments = this.paymentsForMonth(data.payments, year, month);

    const allBarItems = [
      ...expandedEvents.map(ev => ({ ...ev, type: ev.type || 'event' })),
      ...birthdays,
      ...payments,
    ];

    this.cachedData = { tasksByDate, allBarItems, data };

    const firstDay = new Date(year, month, 1);
    const startPadding = this.dayOfWeekMon(firstDay);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonth = month === 0 ? 11 : month - 1;
    const prevYear = month === 0 ? year - 1 : year;
    const prevMonthDays = new Date(prevYear, prevMonth + 1, 0).getDate();
    const nextMonth = month === 11 ? 0 : month + 1;
    const nextYear = month === 11 ? year + 1 : year;
    const today = this.toDateStr(new Date());

    // Build flat list of all grid dates
    const gridDates = [];
    for (let i = 0; i < startPadding; i++) {
      const d = prevMonthDays - startPadding + i + 1;
      gridDates.push({ dateStr: `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, day: d, otherMonth: true });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      gridDates.push({ dateStr: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, day: d, otherMonth: false });
    }
    const totalCells = startPadding + daysInMonth;
    const remaining = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
    for (let i = 0; i < remaining; i++) {
      gridDates.push({ dateStr: `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`, day: i + 1, otherMonth: true });
    }

    // Add task-based items into allBarItems for bar rendering
    const allItems = [...allBarItems];
    for (const [dateStr, td] of Object.entries(tasksByDate)) {
      if (td.overdue?.length) allItems.push({ type: 'overdue', title: `${td.overdue.length} en retard`, _startDate: this.parseDateStr(dateStr), _endDate: this.parseDateStr(dateStr) });
      if (td.tasks?.length) allItems.push({ type: 'task', title: `${td.tasks.length} tâche${td.tasks.length > 1 ? 's' : ''}`, _startDate: this.parseDateStr(dateStr), _endDate: this.parseDateStr(dateStr) });
    }

    // Render week by week
    const weeks = [];
    for (let i = 0; i < gridDates.length; i += 7) {
      weeks.push(gridDates.slice(i, i + 7));
    }

    let html = '';
    for (const week of weeks) {
      html += '<div class="cal-week">';

      // Day numbers row
      for (const cell of week) {
        const isToday = cell.dateStr === today;
        const cls = ['cal-day-num'];
        if (isToday) cls.push('today');
        if (cell.otherMonth) cls.push('other-month');
        html += `<div class="${cls.join(' ')}" data-date="${cell.dateStr}">${cell.day}</div>`;
      }

      // Compute event bars for this week
      const weekStart = week[0].dateStr;
      const weekEnd = week[6].dateStr;

      const weekItems = allItems
        .filter(item => {
          const s = this.toDateStr(item._startDate);
          const e = this.toDateStr(item._endDate);
          return e >= weekStart && s <= weekEnd;
        })
        .sort((a, b) => {
          const durA = (a._endDate - a._startDate);
          const durB = (b._endDate - b._startDate);
          if (durB !== durA) return durB - durA; // longer events first
          return this.toDateStr(a._startDate).localeCompare(this.toDateStr(b._startDate));
        });

      // Assign lanes (max 3 per week)
      const MAX_LANES = 3;
      const lanes = [];
      const placed = [];

      for (const item of weekItems) {
        const s = this.toDateStr(item._startDate);
        const e = this.toDateStr(item._endDate);
        const clampedStart = s < weekStart ? weekStart : s;
        const clampedEnd = e > weekEnd ? weekEnd : e;

        const startIdx = week.findIndex(c => c.dateStr === clampedStart);
        const endIdx = week.findIndex(c => c.dateStr === clampedEnd);
        if (startIdx < 0 || endIdx < 0) continue;

        let laneIdx = -1;
        for (let l = 0; l < lanes.length && l < MAX_LANES; l++) {
          if (lanes[l] <= startIdx) { laneIdx = l; break; }
        }
        if (laneIdx === -1 && lanes.length < MAX_LANES) {
          laneIdx = lanes.length;
          lanes.push(0);
        }
        if (laneIdx === -1) continue; // overflow, skip

        lanes[laneIdx] = endIdx + 1;
        const isMultiDay = s !== e;
        const showLabel = clampedStart === s || clampedStart === weekStart;
        placed.push({ item, startIdx, endIdx, laneIdx, isMultiDay, showLabel });
      }

      // Render bar rows
      if (placed.length > 0) {
        const laneCount = Math.max(...placed.map(p => p.laneIdx)) + 1;
        for (let lane = 0; lane < laneCount; lane++) {
          const laneBars = placed.filter(p => p.laneIdx === lane);
          if (laneBars.length === 0) {
            html += '<div class="cal-bar-row"><div class="cal-bar-spacer" style="grid-column:1/8"></div></div>';
            continue;
          }

          html += '<div class="cal-bar-row">';
          let cursor = 0;
          for (const bar of laneBars.sort((a, b) => a.startIdx - b.startIdx)) {
            if (bar.startIdx > cursor) {
              html += `<div style="grid-column:${cursor + 1}/${bar.startIdx + 1}"></div>`;
            }
            const type = bar.item.type || 'event';
            const colorClass = this.TYPE_COLORS[type] || 'bar-event';
            const label = bar.showLabel ? this.escapeHtml(bar.item.title || bar.item.name || '') : '';
            const span = bar.endIdx - bar.startIdx + 1;

            const roundL = (this.toDateStr(bar.item._startDate) >= week[bar.startIdx].dateStr) ? 'round-l' : '';
            const roundR = (this.toDateStr(bar.item._endDate) <= week[bar.endIdx].dateStr) ? 'round-r' : '';

            html += `<div class="cal-bar ${colorClass} ${roundL} ${roundR}" style="grid-column:${bar.startIdx + 1}/${bar.endIdx + 2}" title="${this.escapeAttr(bar.item.title || '')}">${label}</div>`;
            cursor = bar.endIdx + 1;
          }
          html += '</div>';
        }
      }

      html += '</div>';
    }

    daysEl.innerHTML = html;

    // Click handlers on day numbers
    daysEl.querySelectorAll('.cal-day-num').forEach(cell => {
      cell.addEventListener('click', () => {
        this.showDayDetail(cell.dataset.date);
      });
    });
  },

  /* ── Day detail ── */

  showDayDetail(dateStr) {
    const headerEl = document.getElementById('day-detail-header');
    const listEl = document.getElementById('day-detail-list');
    const dayDetail = document.getElementById('day-detail');
    if (!headerEl || !listEl || !dayDetail) return;

    const d = this.parseDateStr(dateStr);
    const dayIdx = d.getDay() === 0 ? 6 : d.getDay() - 1;
    const dayName = this.DAY_NAMES[dayIdx];
    headerEl.textContent = `${dayName.charAt(0).toUpperCase() + dayName.slice(1)} ${d.getDate()} ${this.MONTH_NAMES[d.getMonth()]}`;

    const { tasksByDate, allBarItems } = this.cachedData;
    const td = tasksByDate?.[dateStr] || { tasks: [], overdue: [] };
    const allTasks = [...td.overdue, ...td.tasks];

    const dayEvents = (allBarItems || []).filter(item => {
      const s = this.toDateStr(item._startDate);
      const e = this.toDateStr(item._endDate);
      return dateStr >= s && dateStr <= e;
    });

    const hasContent = allTasks.length > 0 || dayEvents.length > 0;

    let html = '';
    if (!hasContent) {
      html = '<p style="color:var(--text-muted);font-size:0.875rem;">Rien de prévu</p>';
    } else {
      for (const t of allTasks) {
        const isOverdue = td.overdue.includes(t);
        const statusClass = isOverdue ? 'overdue' : 'due';
        const name = t.task_name || t.name;
        const safeId = this.escapeJsAttr(t.id);
        const safeName = this.escapeJsAttr(name);
        const mins = t.estimated_minutes || 15;
        html += `
          <div class="day-task" data-task-id="${this.escapeAttr(t.id)}">
            <span class="day-task-status ${statusClass}"></span>
            <div class="day-task-info">
              <div class="day-task-name">${this.escapeHtml(name)}</div>
            </div>
            <div class="task-action-group">
              <button type="button" class="btn btn-primary btn-sm" onclick="App.quickLog('${safeId}','${safeName}',${mins},this)">Fait</button>
              <button type="button" class="btn btn-ghost btn-sm" onclick="App.rescheduleTask('${safeId}','${safeName}')">Reporter</button>
              <button type="button" class="btn btn-ghost btn-sm" onclick="App.cancelTask('${safeId}','${safeName}',this)">Annuler</button>
            </div>
          </div>`;
      }

      for (const ev of dayEvents) {
        const type = ev.type || 'event';
        const colorClass = this.TYPE_COLORS[type] || 'bar-event';
        const time = ev.start_time ? ` — ${ev.start_time}` : '';
        const loc = ev.location ? ` — ${ev.location}` : '';
        const parts = ev.participants ? ` (${ev.participants === 'both' ? 'Les deux' : ev.participants === 'damien' ? 'Damien' : 'Lucie'})` : '';
        const isMultiDay = this.toDateStr(ev._startDate) !== this.toDateStr(ev._endDate);
        const dateRange = isMultiDay ? ` · ${this.toDateStr(ev._startDate)} → ${this.toDateStr(ev._endDate)}` : '';
        const amount = ev.amount ? ` · ${parseFloat(ev.amount).toFixed(2)} €` : '';

        html += `
          <div class="day-task">
            <span class="cal-bar ${colorClass}" style="width:4px;height:20px;border-radius:2px;flex-shrink:0"></span>
            <div class="day-task-info">
              <div class="day-task-name">${this.escapeHtml(ev.title || ev.name || '')}${time}${loc}${parts}${amount}${dateRange}</div>
            </div>
          </div>`;
      }
    }

    listEl.innerHTML = html;
    dayDetail.style.display = 'block';
  },

  /* ── Modal: type switching ── */

  openAddModal() {
    const today = new Date().toISOString().slice(0, 10);
    const startDate = document.getElementById('cal-start-date');
    const expenseDate = document.getElementById('cal-expense-date');
    if (startDate) startDate.value = today;
    if (expenseDate) expenseDate.value = today;
    this.updateFieldVisibility();
    App.openModal('calendar-add-modal');
  },

  updateFieldVisibility() {
    const checked = document.querySelector('input[name="cal-type"]:checked');
    const type = checked?.value || 'event';
    const standard = document.getElementById('cal-standard-fields');
    const birthday = document.getElementById('cal-birthday-fields');
    const expense = document.getElementById('cal-expense-fields');

    if (standard) standard.classList.toggle('hidden', type === 'birthday' || type === 'expense');
    if (birthday) birthday.classList.toggle('hidden', type !== 'birthday');
    if (expense) expense.classList.toggle('hidden', type !== 'expense');
  },

  /* ── Save ── */

  async save() {
    const checked = document.querySelector('input[name="cal-type"]:checked');
    const type = checked?.value || 'event';

    try {
      if (type === 'birthday') {
        await this.saveBirthday();
      } else if (type === 'expense') {
        await this.saveExpense();
      } else {
        await this.saveEvent(type);
      }
      App.closeModal('calendar-add-modal');
      App.showToast('Ajouté au calendrier ✓');
      this.renderCalendar(this.currentYear, this.currentMonth);
    } catch (err) {
      App.showToast(err.message || 'Erreur');
    }
  },

  async saveEvent(type) {
    const title = document.getElementById('cal-title')?.value?.trim();
    if (!title) throw new Error('Titre requis');

    const payload = {
      title,
      type,
      start_date: document.getElementById('cal-start-date')?.value,
      end_date: document.getElementById('cal-end-date')?.value || null,
      start_time: document.getElementById('cal-time')?.value || null,
      participants: document.querySelector('input[name="cal-participants"]:checked')?.value || 'both',
      recurrence: document.getElementById('cal-recurrence')?.value || 'none',
      location: document.getElementById('cal-location')?.value?.trim() || null,
      notes: document.getElementById('cal-notes')?.value?.trim() || null,
    };
    if (!payload.start_date) throw new Error('Date requise');

    const res = await fetch('/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Erreur serveur');
    }
  },

  async saveBirthday() {
    const name = document.getElementById('cal-bday-name')?.value?.trim();
    if (!name) throw new Error('Nom requis');
    const birthday = document.getElementById('cal-bday-date')?.value;
    if (!birthday) throw new Error('Date de naissance requise');
    const relationship = document.getElementById('cal-bday-relation')?.value?.trim() || null;

    const res = await fetch('/api/contacts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, birthday, relationship, visible_to: 'both' })
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Erreur serveur');
    }
  },

  async saveExpense() {
    const desc = document.getElementById('cal-expense-title')?.value?.trim();
    if (!desc) throw new Error('Titre requis');
    const amount = parseFloat(document.getElementById('cal-amount')?.value);
    if (isNaN(amount) || amount <= 0) throw new Error('Montant invalide');
    const date = document.getElementById('cal-expense-date')?.value;
    if (!date) throw new Error('Date requise');
    const paid_by = document.querySelector('input[name="cal-paidby"]:checked')?.value || 'damien';
    const split_ratio = parseFloat(document.querySelector('input[name="cal-split"]:checked')?.value || '0');
    const category = document.getElementById('cal-expense-category')?.value || 'Autre';

    const res = await fetch('/api/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description: desc, amount, date, paid_by, split_ratio, category })
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Erreur serveur');
    }
  },

  /* ── Helpers ── */

  escapeHtml(s) {
    if (!s) return '';
    const div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  },

  escapeAttr(s) {
    if (!s) return '';
    return String(s).replace(/"/g, '&quot;').replace(/</g, '&lt;');
  },

  escapeJsAttr(s) {
    if (!s) return '';
    return String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  },

  /* ── Init ── */

  init() {
    const prevBtn = document.getElementById('cal-prev');
    const nextBtn = document.getElementById('cal-next');

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (this.currentMonth === 0) { this.currentMonth = 11; this.currentYear--; }
        else this.currentMonth--;
        this.renderCalendar(this.currentYear, this.currentMonth);
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (this.currentMonth === 11) { this.currentMonth = 0; this.currentYear++; }
        else this.currentMonth++;
        this.renderCalendar(this.currentYear, this.currentMonth);
      });
    }

    document.querySelectorAll('input[name="cal-type"]').forEach(r => {
      r.addEventListener('change', () => this.updateFieldVisibility());
    });

    document.getElementById('cal-save-btn')?.addEventListener('click', () => this.save());

    this.renderCalendar(this.currentYear, this.currentMonth);
  }
};

document.addEventListener('DOMContentLoaded', () => CalPage.init());
