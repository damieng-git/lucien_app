# le lutin

Gestionnaire de tâches ménagères, dépenses et vie quotidienne pour Damien & Lucie.

## Objectif

Deux personnes, un appartement, un chat. Les tâches ménagères sont déséquilibrées. **le lutin** rend visible qui fait quoi, combien de temps ça prend, et qui dépense quoi — pour rééquilibrer la charge au quotidien.

## Fonctionnalités

### Tâches
- **Catalogue de tâches** — fréquences, temps estimé, attribution (fixe, alternée, libre)
- **Dashboard (Accueil)** — tâches en retard, à faire aujourd'hui, aperçu de demain, balance effort/dépenses sur 7 jours
- **Toutes les tâches** — vue filtrée par personne et catégorie avec statuts (en retard, à faire, à venir)
- **Gestion des tâches** — créer, modifier, archiver ; groupement par catégorie avec icônes, section archives séparée, recherche par texte, répartition théorique annualisée, pie charts interactifs par catégorie, vue tableau inline-editable sur desktop
- **Actions rapides** — marquer "Fait" (log via API), reporter (reschedule), annuler pour ce cycle
- **Demandes** — assigner une tâche à l'autre personne

### Dépenses & Paiements
- **Suivi des dépenses** — dépenses partagées, split configurable
- **Dépenses récurrentes** — abonnements et charges fixes
- **Paiements planifiés** — échéancier de paiements

### Bonus & Récompenses
- **Points bonus** — récompenser les actions exceptionnelles (hors tâches courantes)
- **Catalogue de récompenses** — définir des récompenses échangeables (restaurant, massage, etc.)
- **Échange de points** — demander et honorer des récompenses
- **Nudges** — suggérer à l'autre personne de donner des points

### Vie quotidienne
- **Calendrier** — événements et rendez-vous
- **Listes** — listes de courses et autres listes partagées
- **Repas** — planification des repas et recettes
- **Contacts** — carnet d'adresses partagé
- **Projets** — suivi de projets et tâches ponctuelles
- **Suivi chat** — suivi vétérinaire et soins du chat
- **Historique** — journal complet des activités
- **Météo** — prévisions pour plusieurs villes

### Autres
- **Recherche globale** — recherche rapide dans toutes les données
- **Rétrospective hebdomadaire** — résumé des tâches faites et de la répartition
- **Thème clair/sombre** — toggle dans le header
- **Mobile-first, desktop-enhanced** — UI compacte sur smartphone ; sur desktop le contenu s'élargit (max 1100 px), les tâches s'affichent sur une seule ligne (nom + durée + assignation) et la vue tableau prend toute la largeur

## Stack technique

| Composant | Technologie |
|---|---|
| Frontend | HTML + CSS + JS vanilla |
| Templates | EJS |
| Backend | Node.js + Express |
| Base de données | SQLite (via `better-sqlite3`) |
| Scheduler | `node-cron` |
| Process manager | pm2 (production) |

## Structure du projet

```
├── README.md
├── package.json
│
├── docs/
│   ├── plan.md                     # Plan d'implémentation
│   ├── implementation-plan.md      # Plan détaillé
│   ├── data-model.md               # Schéma de la base de données
│   └── api.md                      # Référence des endpoints API
│
├── src/
│   ├── server.js                   # Point d'entrée Express
│   ├── db.js                       # Connexion SQLite + migrations auto
│   ├── schema.sql                  # Schéma initial de la base
│   ├── seed.js                     # Données initiales
│   ├── helpers.js                  # Fonctions utilitaires
│   ├── migrations/                 # Migrations incrémentales (SQL)
│   │   ├── 001_initial.sql
│   │   ├── 002_extend_list_items.sql
│   │   ├── 003_new_features.sql
│   │   ├── 004_task_first_due.sql
│   │   ├── 005_alternate_first.sql
│   │   ├── 006_bonus_rewards.sql
│   │   └── 007_seed_starter_points.sql
│   ├── routes/
│   │   ├── pages.js                # Routes EJS (rendu des pages)
│   │   ├── tasks.js                # /api/tasks
│   │   ├── logs.js                 # /api/logs
│   │   ├── expenses.js             # /api/expenses
│   │   ├── recurring-expenses.js   # /api/recurring-expenses
│   │   ├── requests.js             # /api/requests
│   │   ├── balance.js              # /api/balance
│   │   ├── balance-theoretical.js  # /api/balance/theoretical
│   │   ├── my-day.js               # /api/my-day
│   │   ├── reschedules.js          # /api/reschedules
│   │   ├── task-cancellations.js   # /api/task-cancellations
│   │   ├── assignment.js           # /api/assignment
│   │   ├── events.js               # /api/events
│   │   ├── contacts.js             # /api/contacts
│   │   ├── lists.js                # /api/lists
│   │   ├── recipes.js              # /api/recipes
│   │   ├── meal-plan.js            # /api/meal-plan
│   │   ├── pet-records.js          # /api/pet-records
│   │   ├── projects.js             # /api/projects
│   │   ├── scheduled-payments.js   # /api/scheduled-payments
│   │   ├── rewards.js              # /api/rewards
│   │   ├── bonus-points.js         # /api/bonus-points
│   │   ├── redemptions.js          # /api/redemptions
│   │   ├── search.js               # /api/search
│   │   ├── weather.js              # /api/weather
│   │   └── weekly-retro.js         # /api/weekly-retro
│   ├── seeds/                      # Données de seed (JSON)
│   │   ├── contacts.json
│   │   ├── lists.json
│   │   ├── payments.json
│   │   ├── recipes.json
│   │   └── tasks.json
│   └── services/
│       ├── assignment.js           # Logique d'attribution des tâches
│       ├── grocery.js              # Gestion des courses
│       ├── notifications.js        # Notifications
│       ├── scheduler.js            # Tâches planifiées (cron)
│       └── weather.js              # Service météo
│
├── views/                          # Templates EJS
│   ├── layout.ejs                  # Layout principal (header, nav, menu)
│   ├── index.ejs                   # Accueil / Dashboard
│   ├── log.ejs                     # Toutes les tâches
│   ├── tasks.ejs                   # Gérer les tâches
│   ├── expenses.ejs                # Dépenses
│   ├── calendrier.ejs              # Calendrier
│   ├── listes.ejs                  # Listes
│   ├── paiements.ejs               # Paiements
│   ├── recompenses.ejs             # Bonus & Récompenses
│   ├── contacts.ejs                # Contacts
│   ├── repas.ejs                   # Repas
│   ├── projets.ejs                 # Projets
│   ├── chat.ejs                    # Suivi chat
│   └── history.ejs                 # Historique
│
├── public/
│   ├── style.css                   # Import principal des styles
│   ├── favicon.svg
│   ├── css/
│   │   ├── base.css                # Variables, reset, typographie
│   │   ├── layout.css              # Header, nav, menu, page layout
│   │   ├── components.css          # Cards, boutons, badges, modals
│   │   ├── tasks.css               # Styles spécifiques aux tâches
│   │   └── calendar.css            # Styles du calendrier
│   └── js/
│       ├── app.js                  # JS partagé (auth, thème, actions)
│       ├── index.js                # Dashboard / Accueil
│       ├── log.js                  # Toutes les tâches
│       ├── tasks.js                # Gérer les tâches
│       ├── expenses.js             # Dépenses
│       ├── calendrier.js           # Calendrier
│       ├── listes.js               # Listes
│       ├── paiements.js            # Paiements
│       ├── recompenses.js          # Bonus & Récompenses
│       ├── chat.js                 # Suivi chat
│       ├── history.js              # Historique
│       ├── projets.js              # Projets
│       └── repas.js                # Repas
│
└── data/
    └── household.db                # Base SQLite (créée au premier lancement)
```

## Pages

| URL | Page | Description |
|-----|------|-------------|
| `/` | Accueil | Dashboard : tâches en retard, aujourd'hui, demain, balance 7j, rétrospective |
| `/taches` | Tâches | Toutes les tâches par statut (en retard, à faire, à venir) avec filtres |
| `/gerer` | Gérer | Créer/modifier/archiver les tâches, répartition théorique |
| `/calendrier` | Calendrier | Événements et rendez-vous |
| `/depenses` | Dépenses | Suivi des dépenses partagées |
| `/listes` | Listes | Listes de courses et listes partagées |
| `/paiements` | Paiements | Paiements planifiés |
| `/recompenses` | Bonus | Points bonus, récompenses, échanges |
| `/contacts` | Contacts | Carnet d'adresses partagé |
| `/repas` | Repas | Planning des repas et recettes |
| `/projets` | Projets | Suivi de projets |
| `/chat` | Suivi chat | Soins et suivi vétérinaire |
| `/historique` | Historique | Journal complet des activités |

## Démarrage rapide

### Développement local

```bash
npm install
npm run dev
# → http://localhost:3000
```

### Production (pm2)

```bash
npm install
pm2 start src/server.js --name lucien
```

## Documentation

- [Plan d'implémentation](docs/plan.md)
- [Plan détaillé](docs/implementation-plan.md)
- [Modèle de données](docs/data-model.md)
- [Référence API](docs/api.md)
