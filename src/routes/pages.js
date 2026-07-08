const router = require('express').Router();
const path = require('path');
const ejs = require('ejs');

const viewsDir = path.join(__dirname, '..', '..', 'views');

function renderPage(res, view, opts = {}) {
  const { page, title, pageScript } = opts;
  const viewFile = path.join(viewsDir, `${view}.ejs`);
  ejs.renderFile(viewFile, { page, title }, (err, content) => {
    if (err) { console.error(err); return res.status(500).send('Render error'); }
    res.render('layout', { page, title, content, pageScript: pageScript || view });
  });
}

router.get('/', (req, res) => renderPage(res, 'index', { page: 'index', title: 'Accueil' }));
router.get('/taches', (req, res) => renderPage(res, 'log', { page: 'log', title: 'Toutes les tâches', pageScript: 'log' }));
router.get('/gerer', (req, res) => renderPage(res, 'tasks', { page: 'tasks', title: 'Gérer les tâches', pageScript: 'tasks' }));
router.get('/depenses', (req, res) => renderPage(res, 'expenses', { page: 'expenses', title: 'Dépenses', pageScript: 'expenses' }));
router.get('/calendrier', (req, res) => renderPage(res, 'calendrier', { page: 'calendrier', title: 'Calendrier', pageScript: 'calendrier' }));
router.get('/contacts', (req, res) => renderPage(res, 'contacts', { page: 'contacts', title: 'Contacts', pageScript: 'contacts' }));
router.get('/listes', (req, res) => renderPage(res, 'listes', { page: 'listes', title: 'Listes', pageScript: 'listes' }));
router.get('/paiements', (req, res) => renderPage(res, 'paiements', { page: 'paiements', title: 'Paiements', pageScript: 'paiements' }));
router.get('/repas', (req, res) => renderPage(res, 'repas', { page: 'repas', title: 'Repas', pageScript: 'repas' }));
router.get('/recompenses', (req, res) => renderPage(res, 'recompenses', { page: 'recompenses', title: 'Récompenses', pageScript: 'recompenses' }));
router.get('/projets', (req, res) => renderPage(res, 'projets', { page: 'projets', title: 'Projets', pageScript: 'projets' }));
router.get('/chat', (req, res) => renderPage(res, 'chat', { page: 'chat', title: 'Suivi chat', pageScript: 'chat' }));
router.get('/historique', (req, res) => renderPage(res, 'history', { page: 'history', title: 'Historique', pageScript: 'history' }));

module.exports = router;
