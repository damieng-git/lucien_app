const router = require('express').Router();
const path = require('path');
const ejs = require('ejs');
const fs = require('fs');

const viewsDir = path.join(__dirname, '..', '..', 'views');
const layoutPath = path.join(viewsDir, 'layout.ejs');
const isDev = process.env.NODE_ENV !== 'production';

let cachedLayout = null;

function getLayout() {
  if (!isDev && cachedLayout) return cachedLayout;
  cachedLayout = fs.readFileSync(layoutPath, 'utf8');
  return cachedLayout;
}

function renderPage(res, page, title, pageScript) {
  try {
    const contentPath = path.join(viewsDir, `${page}.ejs`);
    const content = ejs.render(
      fs.readFileSync(contentPath, 'utf8'),
      { page, title }
    );
    const html = ejs.render(getLayout(), {
      page,
      title,
      pageScript: pageScript || null,
      content
    });
    res.send(html);
  } catch (err) {
    console.error(`Error rendering page "${page}":`, err);
    res.status(500).send('Internal Server Error');
  }
}

router.get('/', (req, res) => renderPage(res, 'index', 'Accueil', 'index'));
router.get('/calendrier', (req, res) => renderPage(res, 'calendrier', 'Calendrier', 'calendrier'));
router.get('/taches', (req, res) => renderPage(res, 'log', 'Toutes les tâches', 'log'));
router.get('/depenses', (req, res) => renderPage(res, 'expenses', 'Dépenses', 'expenses'));
router.get('/paiements', (req, res) => renderPage(res, 'paiements', 'Paiements', 'paiements'));
router.get('/listes', (req, res) => renderPage(res, 'listes', 'Listes', 'listes'));
router.get('/historique', (req, res) => renderPage(res, 'history', 'Historique', 'history'));
router.get('/gerer', (req, res) => renderPage(res, 'tasks', 'Gérer les tâches', 'tasks'));
router.get('/contacts', (req, res) => renderPage(res, 'contacts', 'Contacts', 'contacts'));
router.get('/chat', (req, res) => renderPage(res, 'chat', 'Suivi chat', 'chat'));
router.get('/repas', (req, res) => renderPage(res, 'repas', 'Repas', 'repas'));
router.get('/projets', (req, res) => renderPage(res, 'projets', 'Projets', 'projets'));
router.get('/recompenses', (req, res) => renderPage(res, 'recompenses', 'Récompenses', 'recompenses'));

module.exports = router;
