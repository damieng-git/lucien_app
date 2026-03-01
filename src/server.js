const express = require('express');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// Page routes
app.use('/', require('./routes/pages'));

// API routes
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/logs', require('./routes/logs'));
app.use('/api/expenses', require('./routes/expenses'));
app.use('/api/requests', require('./routes/requests'));
app.use('/api/balance/theoretical', require('./routes/balance-theoretical'));
app.use('/api/balance', require('./routes/balance'));
app.use('/api/my-day', require('./routes/my-day'));
app.use('/api/recurring-expenses', require('./routes/recurring-expenses'));
app.use('/api/reschedules', require('./routes/reschedules'));
app.use('/api/events', require('./routes/events'));
app.use('/api/contacts', require('./routes/contacts'));
app.use('/api/scheduled-payments', require('./routes/scheduled-payments'));
app.use('/api/lists', require('./routes/lists'));
app.use('/api/task-cancellations', require('./routes/task-cancellations'));
app.use('/api/recipes', require('./routes/recipes'));
app.use('/api/meal-plan', require('./routes/meal-plan'));
app.use('/api/pet-records', require('./routes/pet-records'));
app.use('/api/projects', require('./routes/projects'));
app.use('/api/search', require('./routes/search'));
app.use('/api/weather', require('./routes/weather'));
app.use('/api/assignment', require('./routes/assignment'));
app.use('/api/weekly-retro', require('./routes/weekly-retro'));
app.use('/api/rewards', require('./routes/rewards'));
app.use('/api/bonus-points', require('./routes/bonus-points'));
app.use('/api/redemptions', require('./routes/redemptions'));

app.use((err, req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Erreur serveur' });
});

app.listen(PORT, () => {
  console.log(`Maison running on http://localhost:${PORT}`);
});
