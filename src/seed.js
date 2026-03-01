const db = require('./db');
const path = require('path');
const fs = require('fs');

const SEEDS_DIR = path.join(__dirname, 'seeds');

function loadSeed(filename) {
  const p = path.join(SEEDS_DIR, filename);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

console.log('Seeding database...');

// Users
const insertUser = db.prepare('INSERT OR IGNORE INTO users (id, name, avatar) VALUES (?, ?, ?)');
insertUser.run('damien', 'Damien', '/avatars/damien.jpg');
insertUser.run('lucie', 'Lucie', '/avatars/lucie.jpg');
console.log('  Users: 2 inserted');

// Tasks
const tasksData = loadSeed('tasks.json');
if (tasksData?.tasks?.length) {
  const insertTask = db.prepare(`
    INSERT OR IGNORE INTO tasks (id, name, category, frequency_days, estimated_minutes, assigned_to)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertMany = db.transaction((tasks) => {
    let count = 0;
    for (const task of tasks) {
      const result = insertTask.run(
        task.id, task.name, task.category,
        task.frequency_days || null,
        task.estimated_minutes,
        task.assigned_to || 'anyone'
      );
      if (result.changes > 0) count++;
    }
    return count;
  });
  const count = insertMany(tasksData.tasks);
  console.log(`  Tasks: ${count} inserted (${tasksData.tasks.length} total in seed)`);
}

// Contacts
const contactsData = loadSeed('contacts.json');
if (contactsData?.contacts?.length) {
  const insertContact = db.prepare(`
    INSERT INTO contacts (name, relationship, birthday, notes, visible_to)
    SELECT ?, ?, ?, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM contacts WHERE name = ?)
  `);
  let count = 0;
  for (const c of contactsData.contacts) {
    const r = insertContact.run(
      c.name,
      c.relationship || null,
      c.birthday || null,
      c.notes || null,
      c.visible_to || 'both',
      c.name
    );
    if (r.changes > 0) count++;
  }
  console.log(`  Contacts: ${count} inserted (${contactsData.contacts.length} total in seed)`);
}

// Lists
const listsData = loadSeed('lists.json');
if (listsData?.lists?.length) {
  const insertList = db.prepare(`
    INSERT INTO shared_lists (title, icon, created_by, visible_to, pinned, list_type)
    SELECT ?, ?, ?, ?, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM shared_lists WHERE title = ? AND created_by = ?)
  `);
  const insertItem = db.prepare(`
    INSERT INTO list_items (list_id, content, added_by, position)
    SELECT ?, ?, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM list_items WHERE list_id = ? AND content = ?)
  `);
  const getListId = db.prepare('SELECT id FROM shared_lists WHERE title = ? AND created_by = ?');
  let listsCount = 0;
  let itemsCount = 0;
  for (const list of listsData.lists) {
    const r = insertList.run(
      list.title,
      list.icon || '📝',
      list.created_by,
      list.visible_to || 'both',
      list.pinned ?? 0,
      list.list_type || 'general',
      list.title,
      list.created_by
    );
    if (r.changes > 0) listsCount++;
    const row = getListId.get(list.title, list.created_by);
    const listId = row?.id;
    if (!listId) continue;
    const items = list.items || [];
    for (let pos = 0; pos < items.length; pos++) {
      const content = items[pos];
      const addedBy = list.created_by;
      const r2 = insertItem.run(listId, content, addedBy, pos, listId, content);
      if (r2.changes > 0) itemsCount++;
    }
  }
  console.log(`  Lists: ${listsCount} inserted, ${itemsCount} items (${listsData.lists.length} total lists in seed)`);
}

// Scheduled payments
const paymentsData = loadSeed('payments.json');
if (paymentsData?.payments?.length) {
  const insertPayment = db.prepare(`
    INSERT INTO scheduled_payments (name, amount, day_of_month, paid_by, split_ratio, category, auto_debit)
    SELECT ?, ?, ?, ?, ?, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM scheduled_payments WHERE name = ? AND day_of_month = ?)
  `);
  let count = 0;
  for (const p of paymentsData.payments) {
    const r = insertPayment.run(
      p.name,
      p.amount,
      p.day_of_month,
      p.paid_by,
      p.split_ratio ?? 0.5,
      p.category || 'Loyer & charges',
      p.auto_debit ?? 0,
      p.name,
      p.day_of_month
    );
    if (r.changes > 0) count++;
  }
  console.log(`  Payments: ${count} inserted (${paymentsData.payments.length} total in seed)`);
}

// Recipes
const recipesData = loadSeed('recipes.json');
if (recipesData?.recipes?.length) {
  console.log(`  Recipes: ${recipesData.recipes.length} found in seed (insert not yet implemented)`);
}

console.log('Seed complete.');
