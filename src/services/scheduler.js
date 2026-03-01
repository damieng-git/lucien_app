/* Cron scheduler for notifications — activated when Telegram is configured */

// Placeholder: will be wired up when notification settings are built
// Uses node-cron (already in package.json)

function init(db) {
  // Will register cron jobs here:
  // - 08:00 daily task summary
  // - Birthday reminders (morning of)
  // - Event reminders (day before)
  // - Payment reminders (3 days before)
  // - Overdue task alerts
  console.log('Scheduler: ready (no jobs configured yet)');
}

module.exports = { init };
