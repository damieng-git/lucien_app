# Plan d'implémentation v4 — Maison

> Mis à jour le 26 février 2026.
> Ce document couvre les phases 0 à R (développement local). Les phases serveur/notifications/déploiement seront ajoutées plus tard.

---

## Vue d'ensemble

Maison est un assistant de couple : tâches ménagères, dépenses, calendrier partagé, listes collaboratives, contacts/anniversaires — le tout dans une webapp auto-hébergée pour Damien & Lucie (65 m², un chat).

**Principes :**
- Mobile-first, fonctionne aussi sur desktop
- Interface 100% en français
- SQLite (fichier unique, pas de serveur de BDD)
- Tech simple : Node.js, Express, EJS, vanilla JS
- Design warm & minimal (inspiré untillabs.com)
- Mode clair + mode sombre

---

## Phase 0 — Navigation horizontale ✅

Navigation cohérente sur toutes les pages via une barre horizontale scrollable sous le header.

| # | Tâche | Statut |
|---|---|---|
| 0.1 | `layout.ejs` : header unifié (logo + theme toggle + user) + `<nav class="top-nav">` avec 8 liens (Accueil, Calendrier, Tâches, Dépenses, Paiements, Listes, Historique, Gérer) | ✅ |
| 0.2 | CSS : `.top-nav`, `.top-nav-link`, `.top-nav-icon` — scrollable horizontalement, lien actif coloré | ✅ |
| 0.3 | `--nav-height: 44px`, `body padding-top: calc(header + nav)` | ✅ |
| 0.4 | Suppression du burger, side-menu, menu-overlay du layout | ✅ |
| 0.5 | Suppression des styles CSS : `.burger`, `.side-menu`, `.menu-*`, `.home-nav` | ✅ |
| 0.6 | `app.js` : nettoyage de `openMenu()`, `closeMenu()`, `initMenu()`, `initNavigation()` (plus nécessaires) | ✅ |

---

## Phase 1 — Améliorations UI ✅

| # | Tâche | Statut |
|---|---|---|
| 1.1 | **Accueil : bouton "+ Ajouter une tâche"** avec modal de création rapide (nom, catégorie, assigné, fréquence, durée, option ponctuelle) | ✅ |
| 1.2 | **Bouton "Annuler"** sur chaque tâche (à côté de Fait et Reporter) | ✅ |
| 1.3 | `app.js` : fonction `cancelTask(taskName)` — toast confirmation | ✅ |
| 1.4 | **Chips catégories avec emojis** dans "Toutes les tâches" et "Gérer les tâches" | ✅ |
| 1.5 | **Brancher le sélecteur Damien/Lucie** dans "Toutes les tâches" | ✅ |
| 1.6 | **"Ensemble"** comme option d'attribution dans tous les modals | ✅ |
| 1.7 | **Dépenses à venir** section dans Dépenses | ✅ |
| 1.8 | **Ajouter une dépense depuis le calendrier** | ✅ |

---

## Phase 2 — Mode clair / sombre ✅

| # | Tâche | Statut |
|---|---|---|
| 2.1 | Variables CSS : `[data-theme="dark"]` + `@media (prefers-color-scheme: dark)` fallback | ✅ |
| 2.2 | `App.initTheme()` + `App.toggleTheme()` + `localStorage` persistance | ✅ |
| 2.3 | Bouton toggle 🌙/☀️ dans le header (visible sur toutes les pages) | ✅ |
| 2.4 | `<meta name="theme-color">` mis à jour dynamiquement | ✅ |

---

## Phase 3 — Architecture EJS + Express ✅

| # | Tâche | Statut |
|---|---|---|
| 3.1 | `views/layout.ejs` : head, profile picker, header, top-nav, `<%- content %>`, modals partagés, scripts | ✅ |
| 3.2 | Vues page : `index.ejs`, `log.ejs`, `calendrier.ejs`, `expenses.ejs`, `history.ejs`, `tasks.ejs`, `paiements.ejs`, `listes.ejs` | ✅ |
| 3.3 | `src/server.js` : Express, statique, API, EJS | ✅ |
| 3.4 | `src/db.js` : SQLite `better-sqlite3` | ✅ |
| 3.5 | `src/seed.js` : users + tasks initiaux | ✅ |
| 3.6 | `src/routes/pages.js` : rendu EJS | ✅ |
| 3.7 | JS découpé : `public/js/app.js` (partagé) + scripts par page | ✅ |
| 3.8 | Suppression des anciens fichiers HTML statiques (`public/*.html`, `public/app.js`) | ✅ |

---

## Phase 4 — Tables de données ✅

| # | Table | Statut |
|---|---|---|
| 4.1 | `events` (event/reminder/trip/birthday) | ✅ |
| 4.2 | `contacts` (nom, relation, anniversaire, visible_to) | ✅ |
| 4.3 | `scheduled_payments` (montant, jour du mois, payeur, partage) | ✅ |
| 4.4 | `shared_lists` + `list_items` | ✅ |
| 4.5 | `task_cancellations` | ✅ |
| 4.6 | `reschedules` | ✅ |

---

## Phase 5 — Routes API backend ✅

| # | Endpoint | Statut |
|---|---|---|
| 5.1 | `/api/tasks` (GET, POST, PUT, DELETE + restore) | ✅ |
| 5.2 | `/api/logs` | ✅ |
| 5.3 | `/api/expenses` | ✅ |
| 5.4 | `/api/requests` | ✅ |
| 5.5 | `/api/balance` | ✅ |
| 5.6 | `/api/my-day` | ✅ |
| 5.7 | `/api/recurring-expenses` | ✅ |
| 5.8 | `/api/reschedules` | ✅ |
| 5.9 | `/api/events` | ✅ |
| 5.10 | `/api/contacts` | ✅ |
| 5.11 | `/api/scheduled-payments` | ✅ |
| 5.12 | `/api/lists` + `/api/lists/:id/items` | ✅ |
| 5.13 | `/api/task-cancellations` | ✅ |

---

## Phase 6 — Pages connectées aux APIs ✅

| # | Page | Statut |
|---|---|---|
| 6.1 | Calendrier (dots couleur, détail du jour, ajout events/expenses) | ✅ |
| 6.2 | Listes (CRUD listes + items) | ✅ |
| 6.3 | Paiements (paiements programmés, CRUD) | ✅ |
| 6.4 | Accueil (my-day, balance, requests, recent) | ✅ |
| 6.5 | Toutes les tâches (filtre personne + catégorie) | ✅ |
| 6.6 | Dépenses (CRUD + upcoming) | ✅ |
| 6.7 | Historique (logs, filtre dates) | ✅ |
| 6.8 | Gérer les tâches (CRUD complet) | ✅ |

---

## Phase 7 — Améliorations Gérer les tâches ✅

| # | Tâche | Statut |
|---|---|---|
| 7.1 | **Fréquence "Ponctuelle"** : checkbox dans le modal d'édition, envoie `frequency_days: null` | ✅ |
| 7.2 | **Labels de fréquence lisibles** : Quotidien, Hebdo, Mensuel, Ponctuelle, etc. (au lieu de "tous les X jours") | ✅ |
| 7.3 | **Bouton "Restaurer"** pour les tâches archivées (appelle `PUT /api/tasks/:id` avec `active: 1`) | ✅ |
| 7.4 | **Confirmation avant archivage** : `confirm()` avant de désactiver une tâche | ✅ |
| 7.5 | **Compteur par catégorie** : affiche "X actives · Y archivées" dans chaque groupe | ✅ |

---

## Phase R — Refactoring ✅

Refactoring structurel pour préparer le terrain aux fonctionnalités futures (meal planner, grocery list, pet tracker, projets partagés, etc.).

### R.1 — Système de migrations ✅

| # | Tâche | Statut |
|---|---|---|
| R.1.1 | Création de `src/migrations/` avec `001_initial.sql` (reprise du schema.sql complet + table `_migrations`) | ✅ |
| R.1.2 | Réécriture de `src/db.js` : lit les fichiers `.sql` dans `src/migrations/`, exécute ceux qui ne sont pas dans `_migrations`, log les migrations appliquées | ✅ |
| R.1.3 | Migration `002_extend_list_items.sql` : ajout colonnes `quantity`, `aisle`, `url`, `price`, `bought_by`, `rating`, `done_date` à `list_items` | ✅ |

**Avantages :** Plus besoin de recréer la base pour modifier le schéma. Les changements futurs seront des fichiers `.sql` numérotés.

### R.2 — Module d'aide aux routes (`src/helpers.js`) ✅

| # | Fonction | Description |
|---|---|---|
| R.2.1 | `buildPartialUpdate(table, idCol, idVal, body, allowedFields)` | Construit un `UPDATE ... SET ...` dynamique à partir du `req.body`, avec validation par champ |
| R.2.2 | `validateRequired(body, fields)` | Vérifie que les champs requis sont présents |
| R.2.3 | `validators.*` | Validateurs réutilisables : `nonEmptyString(maxLen)`, `enumOf(options)`, `integer(min, max)`, `float(min, max)`, `nullable(inner)`, `boolean()`, `date()` |

**Avantages :** Réduit la duplication de code dans les routes. Les routes `PUT` passent de ~60 lignes à ~10 lignes de validation.

### R.3 — CSS modulaire ✅

| # | Fichier | Contenu |
|---|---|---|
| R.3.1 | `public/css/base.css` | Variables (`:root`, dark, system), reset, `body`, utilitaires |
| R.3.2 | `public/css/layout.css` | Header, top-nav (+ dropdown "Plus"), page layout, profile picker, theme toggle |
| R.3.3 | `public/css/components.css` | Avatars, cards, buttons, badges, chips, forms, modal, toast, alerts, balance bars, progress, etc. |
| R.3.4 | `public/css/tasks.css` | Task items, status dots, labels, activity feed, expense items |
| R.3.5 | `public/css/calendar.css` | Grille calendrier, dots, event bars, day detail |

`public/style.css` ne contient plus que 5 `@import url(...)`.

**Avantages :** Chaque nouvelle fonctionnalité peut avoir son propre fichier CSS sans toucher aux autres. Plus facile à maintenir et à déboguer.

### R.4 — Navigation à deux niveaux ✅

| # | Tâche | Statut |
|---|---|---|
| R.4.1 | Nav primaire (5 liens directs) : Accueil, Calendrier, Tâches, Dépenses, Listes | ✅ |
| R.4.2 | Menu "Plus" (dropdown) : Paiements, Historique, Gérer les tâches | ✅ |
| R.4.3 | CSS `.top-nav-more`, `.top-nav-dropdown`, `.top-nav-dropdown-link` | ✅ |
| R.4.4 | `App.toggleMoreMenu()`, `App.closeMoreMenu()` + click-outside handler | ✅ |

**Avantages :** La barre ne déborde plus sur mobile. Les nouvelles pages (Repas, Projets, etc.) iront dans "Plus" sans encombrer la nav principale.

### R.5 — Couche services (`src/services/`) ✅

| # | Module | Description |
|---|---|---|
| R.5.1 | `weather.js` | API OpenMeteo (gratuite, sans clé) — prévisions à 2 jours + suggestions ménage contextuelles |
| R.5.2 | `notifications.js` | Envoi Telegram via Bot API |
| R.5.3 | `scheduler.js` | Placeholder cron (rappels quotidiens, anniversaires, paiements, tâches en retard) |
| R.5.4 | `assignment.js` | Suggestion d'attribution basée sur l'effort des 30 derniers jours |
| R.5.5 | `grocery.js` | Agrégation d'ingrédients depuis un plan de repas (prêt quand les tables `recipes`/`meal_plan` existent) |

### R.6 — Système de seeds modulaire ✅

| # | Tâche | Statut |
|---|---|---|
| R.6.1 | Migration de `src/seed-data.json` → `src/seeds/tasks.json` | ✅ |
| R.6.2 | Création de `src/seeds/contacts.json`, `src/seeds/recipes.json` (vides, prêts à remplir) | ✅ |
| R.6.3 | Réécriture de `src/seed.js` : lecture dynamique des fichiers de seed, `INSERT OR IGNORE`, log du nombre d'enregistrements insérés | ✅ |

### R.7 — Rechargement du layout en développement ✅

| # | Tâche | Statut |
|---|---|---|
| R.7.1 | `pages.js` : `getLayout()` relit `layout.ejs` à chaque requête quand `NODE_ENV !== 'production'`, cache en production | ✅ |

### R.8 — Exemple de refactoring route ✅

| # | Tâche | Statut |
|---|---|---|
| R.8.1 | `routes/tasks.js` : `PUT /:id` refactorisé avec `buildPartialUpdate()` + `TASK_FIELDS` déclaratif | ✅ |

---

## Navigation finale

### Barre primaire (visible sur toutes les pages)

```
🏠 Accueil  📅 Calendrier  📋 Tâches  💰 Dépenses  📝 Listes  ⋯ Plus ▾
```

### Menu "Plus" (dropdown)

```
💳 Paiements
🕐 Historique
⚙️ Gérer les tâches
```

---

## Palette de couleurs — Calendrier

| Type | Couleur | Dot CSS |
|---|---|---|
| Tâches | `--primary` (vert) | `.dot-task` |
| Événements | `#3B82F6` (bleu) | `.dot-event` |
| Rappels | `#8B5CF6` (violet) | `.dot-reminder` |
| Paiements | `#F59E0B` (orange) | `.dot-payment` |
| Anniversaires | `#EC4899` (rose) | `.dot-birthday` |
| Voyages | `#06B6D4` (teal) | `.dot-trip` |

---

## Palette de thèmes

### Clair (défaut)

| Variable | Valeur |
|---|---|
| `--bg` | `#FAFAF7` |
| `--bg-card` | `#FFFFFF` |
| `--bg-warm` | `#F5F3EE` |
| `--text` | `#1A1A1A` |
| `--text-secondary` | `#52524E` |
| `--text-muted` | `#8A8A86` |
| `--border` | `#E8E6E1` |

### Sombre

| Variable | Valeur |
|---|---|
| `--bg` | `#141413` |
| `--bg-card` | `#1E1E1C` |
| `--bg-warm` | `#242422` |
| `--text` | `#EDEDEC` |
| `--text-secondary` | `#A3A39F` |
| `--text-muted` | `#6B6B67` |
| `--border` | `#2E2E2C` |

---

## Arborescence projet (post-refactoring)

```
PRIVATE/dam_lucie/
├── data/                    # SQLite (gitignored)
│   └── household.db
├── docs/
│   └── implementation-plan.md
├── public/
│   ├── css/                 # CSS modulaire
│   │   ├── base.css
│   │   ├── calendar.css
│   │   ├── components.css
│   │   ├── layout.css
│   │   └── tasks.css
│   ├── js/                  # JS par page
│   │   ├── app.js           # Partagé (theme, user, modals, toasts)
│   │   ├── calendrier.js
│   │   ├── expenses.js
│   │   ├── history.js
│   │   ├── index.js
│   │   ├── listes.js
│   │   ├── log.js
│   │   ├── paiements.js
│   │   └── tasks.js
│   └── style.css            # Point d'entrée (@imports)
├── src/
│   ├── db.js                # Connexion SQLite + migrations auto
│   ├── helpers.js            # Validation + partial update builder
│   ├── seed.js               # Seeding modulaire
│   ├── server.js             # Express app
│   ├── migrations/
│   │   ├── 001_initial.sql
│   │   └── 002_extend_list_items.sql
│   ├── routes/
│   │   ├── balance.js
│   │   ├── contacts.js
│   │   ├── events.js
│   │   ├── expenses.js
│   │   ├── lists.js
│   │   ├── logs.js
│   │   ├── my-day.js
│   │   ├── pages.js
│   │   ├── recurring-expenses.js
│   │   ├── requests.js
│   │   ├── reschedules.js
│   │   ├── scheduled-payments.js
│   │   ├── task-cancellations.js
│   │   └── tasks.js
│   ├── seeds/
│   │   ├── contacts.json
│   │   ├── recipes.json
│   │   └── tasks.json
│   └── services/
│       ├── assignment.js
│       ├── grocery.js
│       ├── notifications.js
│       ├── scheduler.js
│       └── weather.js
├── views/
│   ├── layout.ejs
│   ├── index.ejs
│   ├── log.ejs
│   ├── calendrier.ejs
│   ├── expenses.ejs
│   ├── history.ejs
│   ├── tasks.ejs
│   ├── paiements.ejs
│   └── listes.ejs
├── package.json
└── schema.sql               # Référence (utilisé par les migrations)
```

---

## Phase U — Améliorations UX ✅

Corrections rapides qui améliorent la qualité perçue sans ajouter de fonctionnalités.

| # | Tâche | Statut |
|---|---|---|
| U.1 | **Burger menu à gauche** (☰ à côté de "maison") pour les pages admin : Contacts, Repas, Projets, Chat, Historique, Gérer les tâches | ✅ |
| U.2 | **Paiements dans la nav principale** — 6 liens directs (Accueil, Calendrier, Tâches, Dépenses, Listes, Paiements). Suppression du dropdown "Plus". | ✅ |
| U.3 | **Empty states** — Message + CTA sur chaque page vide (Listes, Dépenses, Paiements, Historique) | ✅ |
| U.4 | **Badge retard** — Point rouge sur "Tâches" dans la nav quand des tâches sont en retard | ✅ |
| U.5 | **Animation "Fait"** — Checkmark vert + slide-out de la ligne quand on marque une tâche faite | ✅ |

---

## Phase S — Données d'exemple ✅

Pré-remplir la base pour que l'app ait du contenu dès l'ouverture.

| # | Tâche | Statut |
|---|---|---|
| S.1 | **Listes starter** : 🛒 Courses, 🎁 Idées cadeaux Maman, 🍿 Idées sorties, 🏠 À acheter maison | ✅ |
| S.2 | **Contacts exemple** avec anniversaires (7 contacts famille + amis) | ✅ |
| S.3 | **Paiements programmés** : Loyer, Netflix, Électricité, Internet, Assurance | ✅ |

---

## Phase F1 — Fonctionnalités (upgrade de l'existant) ✅

| # | Tâche | Statut |
|---|---|---|
| F1.1 | **Page Contacts** — Burger menu, CRUD complet, filtres par relation, anniversaires, notes/cadeaux | ✅ |
| F1.2 | **Carte météo sur Accueil** — 3 villes (Berlin, Brest, Laval), API Open-Meteo, suggestions ménage | ✅ |
| F1.3 | **Suggestion d'attribution** — API `/api/assignment/:taskId`, logique alternate/anyone | ✅ |
| F1.4 | **Liste courses intelligente** — Type "grocery" avec quantité, rayon, checkbox acheté | ✅ |
| F1.5 | **Notes rapides** — Liste épinglée "Notes rapides" auto-créée, section épinglée en haut | ✅ |

---

## Phase F2 — Nouvelles fonctionnalités (nouvelles tables) ✅

| # | Tâche | Tables | Statut |
|---|---|---|---|
| F2.1 | **Planificateur de repas** — Grille semaine, qui cuisine, recettes CRUD | `recipes`, `meal_plan` | ✅ |
| F2.2 | **Courses auto** — Service `grocery.js` prêt, lié aux recettes | (utilise `grocery.js`) | ✅ |
| F2.3 | **Suivi chat** — Poids, véto, vaccins, médicaments, rappels | `pet_records` | ✅ |
| F2.4 | **Projets partagés** — Projets multi-étapes avec sous-tâches, progression | `projects`, `project_steps` | ✅ |

---

## Phase F3 — Polish ✅

| # | Tâche | Statut |
|---|---|---|
| F3.1 | **Recherche globale** — `/` ouvre overlay, recherche tâches/contacts/listes/événements/recettes | ✅ |
| F3.2 | **Raccourcis clavier** — `/` = recherche, `n` = nouvelle tâche, `Esc` = fermer | ✅ |
| F3.3 | **Pull-to-refresh** sur mobile (touch gesture) | ✅ |
| F3.4 | **Animations de transition** — Fade-in sur `<main>`, slide-out "done" sur les tâches | ✅ |
| F3.5 | **Carte rétrospective hebdo** — Résumé de la semaine sur Accueil (tâches, minutes, dépenses, répartition) | ✅ |
| F3.6 | **Calendrier inline bars** — Barres colorées dans chaque cellule du jour (remplacement des dots + bars externes) | ✅ |

## Phase F4 — Balance théorique & équité ✅

Visualisation de la répartition théorique (annualisée) des tâches entre Damien et Lucie,
comparée à l'effort réel constaté.

| # | Tâche | Statut |
|---|---|---|
| F4.1 | **API `/api/balance/theoretical`** — Calcule les minutes annualisées par personne à partir du catalogue de tâches actives (fréquence × temps estimé, réparti selon `assigned_to`) | ✅ |
| F4.2 | **Carte "Répartition théorique" sur Accueil** — Barre de répartition annualisée + comparaison avec l'effort réel (30j) | ✅ |
| F4.3 | **Jauge d'équité sur Gérer les tâches** — Bannière sticky en haut de page, mise à jour en live quand on modifie les attributions | ✅ |

---

## Architecture finale

```
PRIVATE/dam_lucie/
├── data/
│   └── household.db
├── docs/
│   └── implementation-plan.md
├── public/
│   ├── css/
│   │   ├── base.css
│   │   ├── layout.css
│   │   ├── components.css
│   │   ├── tasks.css
│   │   └── calendar.css
│   ├── js/
│   │   ├── app.js          (shared: theme, auth, search, shortcuts, pull-refresh)
│   │   ├── index.js         (accueil: weather, retro, quick add)
│   │   ├── calendrier.js
│   │   ├── log.js
│   │   ├── expenses.js
│   │   ├── listes.js        (grocery, notes rapides, pinned)
│   │   ├── paiements.js
│   │   ├── history.js
│   │   ├── tasks.js          (gérer les tâches)
│   │   ├── contacts.js
│   │   ├── repas.js          (meal planner + recipes)
│   │   ├── projets.js        (projects + steps)
│   │   └── chat.js           (pet tracker)
│   └── style.css             (CSS imports)
├── views/
│   ├── layout.ejs            (header, burger menu, nav, search, modals)
│   ├── index.ejs
│   ├── calendrier.ejs
│   ├── log.ejs
│   ├── expenses.ejs
│   ├── listes.ejs
│   ├── paiements.ejs
│   ├── history.ejs
│   ├── tasks.ejs
│   ├── contacts.ejs
│   ├── repas.ejs
│   ├── projets.ejs
│   └── chat.ejs
├── src/
│   ├── server.js
│   ├── db.js                 (migrations, WAL mode)
│   ├── seed.js               (reads from src/seeds/)
│   ├── helpers.js             (validators, buildPartialUpdate)
│   ├── migrations/
│   │   ├── 001_initial.sql
│   │   ├── 002_extend_list_items.sql
│   │   └── 003_new_features.sql
│   ├── seeds/
│   │   ├── tasks.json         (95 household tasks)
│   │   ├── contacts.json      (7 sample contacts)
│   │   ├── lists.json         (4 starter lists)
│   │   ├── payments.json      (5 recurring payments)
│   │   └── recipes.json
│   ├── routes/
│   │   ├── pages.js           (14 page routes)
│   │   ├── tasks.js
│   │   ├── logs.js
│   │   ├── expenses.js
│   │   ├── lists.js
│   │   ├── contacts.js
│   │   ├── events.js
│   │   ├── scheduled-payments.js
│   │   ├── recipes.js
│   │   ├── meal-plan.js
│   │   ├── pet-records.js
│   │   ├── projects.js
│   │   ├── search.js
│   │   ├── weather.js
│   │   ├── assignment.js
│   │   ├── weekly-retro.js
│   │   ├── my-day.js
│   │   ├── balance.js
│   │   ├── requests.js
│   │   ├── reschedules.js
│   │   ├── task-cancellations.js
│   │   └── recurring-expenses.js
│   └── services/
│       ├── weather.js
│       ├── notifications.js
│       ├── scheduler.js
│       ├── assignment.js
│       └── grocery.js
└── package.json
```

---

## Phases infra (hors scope local)

- Phase I.1 : Notifications Telegram + scheduler (`src/services/scheduler.js` prêt)
- Phase I.2 : Déploiement Hetzner (Docker + Caddy + HTTPS)
- Phase I.3 : PWA (manifest, service worker, offline)
