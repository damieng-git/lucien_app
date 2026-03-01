# Plan d'implémentation — Maison

## Vue d'ensemble

Maison est un gestionnaire de tâches ménagères et de dépenses auto-hébergé pour deux personnes (Damien & Lucie) vivant dans un appartement de 65m² avec un chat.

**Principes directeurs :**
- Tech simple, pas de sur-ingénierie
- Mobile-first, fonctionne aussi sur desktop
- Interface en français
- Auto-hébergé sur Hetzner VPS
- Données en SQLite (fichier unique, facile à sauvegarder)

---

## Phases d'implémentation

### Phase 0 — Fondations (~1 session)

#### Étape 0.1 — Initialisation du projet
- Créer la structure de dossiers
- Initialiser `package.json` et git
- Rédiger la documentation (ce fichier, schéma, API)
- **Livrable** : projet scaffoldé, plan documenté

#### Étape 0.2 — Catalogue de tâches en français
- Générer le fichier seed avec les ~85 tâches
- Organiser par catégorie, avec fréquence et temps estimé
- **Livrable** : `src/seed.js` prêt à exécuter

#### Étape 0.3 — Revue du catalogue avec Lucie
- Imprimer ou afficher la liste ensemble
- Pour chaque tâche : garder/supprimer, ajuster le temps, assigner un propriétaire
- **Livrable** : catalogue finalisé, personnalisé

---

### Phase 1 — Design & Prototype (~2 sessions)

#### Étape 1.1 — Construire les pages statiques HTML
4 pages avec données en dur, pas de backend :

| Page | Ce qu'on valide |
|---|---|
| `log.html` — Loguer une tâche | La sélection est-elle rapide ? Peut-on loguer en < 5 sec ? |
| `index.html` — Tableau de bord | La balance est-elle lisible ? Pas accusatoire ? |
| `expenses.html` — Dépenses | Ajouter une dépense est-il rapide ? Le résumé mensuel est-il clair ? |
| `tasks.html` — Gérer les tâches | Peut-on trouver et modifier une tâche facilement ? |

**Principes de design :**
- Mobile-first (320px minimum)
- Grands boutons tactiles (48px minimum)
- Interface en français
- Couleurs chaudes et accueillantes
- Avatars partout où une personne est mentionnée

**Livrable** : 4 fichiers HTML consultables sur téléphone

#### Étape 1.2 — Test sur téléphone
- Ouvrir les pages sur les téléphones de Damien et Lucie
- 5 minutes chacun à simuler l'utilisation
- Noter chaque point de friction
- **Livrable** : liste de corrections UX

#### Étape 1.3 — Corrections UX
- Itérer sur le HTML d'après les retours
- **Livrable** : UI finalisée, prête à être connectée

---

### Phase 2 — Backend & données (~2 sessions)

#### Étape 2.1 — Base SQLite
- Créer le schéma (voir `docs/data-model.md`)
- Implémenter le module de connexion (`db.js`)
- **Livrable** : `schema.sql`, `db.js`

#### Étape 2.2 — Routes API
Implémenter dans cet ordre de priorité :

| Priorité | Groupe | Endpoints |
|---|---|---|
| 1 | `/api/tasks` | GET, POST, PUT, DELETE |
| 2 | `/api/logs` | GET, POST, PUT, DELETE |
| 3 | `/api/balance` | GET (effort + dépenses) |
| 4 | `/api/expenses` | GET, POST, PUT, DELETE |
| 5 | `/api/requests` | GET, POST, PUT |
| 6 | `/api/my-day` | GET (résumé personnalisé) |

Chaque endpoint inclut :
- Validation des entrées (rejeter les données invalides)
- Gestion d'erreurs (codes HTTP appropriés)
- Format de réponse JSON cohérent

**Livrable** : API fonctionnelle, testable avec `curl`

#### Étape 2.3 — Données initiales
- Script de seed qui insère les utilisateurs et les tâches
- Quelques entrées de test optionnelles
- **Livrable** : base pré-remplie

---

### Phase 3 — Connecter le frontend (~3 sessions)

#### Étape 3.1 — Page Loguer
- Charger les tâches depuis `/api/tasks`
- Soumettre une complétion vers `/api/logs`
- Retour visuel de confirmation
- Option : attacher une dépense
- **Test** : loguer une tâche en < 5 sec sur mobile

#### Étape 3.2 — Tableau de bord
- Balance depuis `/api/balance?days=7` et `?days=30`
- Tâches en retard depuis `/api/my-day?user=xxx`
- Activité récente depuis `/api/logs?days=3`
- Demandes en attente depuis `/api/requests?for=xxx`
- Barres de balance, badges de retard, fil d'activité

#### Étape 3.3 — Dépenses
- Lister depuis `/api/expenses?month=xxx`
- Ajouter/modifier/supprimer
- Résumé mensuel et suggestion de régularisation

#### Étape 3.4 — Gestion des tâches
- CRUD complet sur les tâches
- Filtrage par catégorie
- Archiver/restaurer

#### Étape 3.5 — Demandes
- Bouton "Demander à [l'autre]" sur les tâches
- Badge de notification pour les demandes en attente
- Flux accepter/refuser

**Livrable** : application entièrement fonctionnelle avec données réelles

---

### Phase 4 — Finitions & PWA (~2 sessions)

#### Étape 4.1 — Progressive Web App
- `manifest.json` (nom, icônes, couleur de thème)
- Service worker pour cache hors ligne
- Cache local de la liste de tâches
- File d'attente des logs hors ligne, sync au retour
- Test "Ajouter à l'écran d'accueil" sur les deux téléphones

#### Étape 4.2 — Log rapide
Grille des tâches fréquentes sur le tableau de bord — un tap = loguer au temps par défaut :

```
┌──────────┐ ┌──────────┐ ┌──────────┐
│ Cuisiner │ │ Vaisselle│ │ Litière  │
│   40min  │ │   15min  │ │   5min   │
└──────────┘ └──────────┘ └──────────┘
```

#### Étape 4.3 — Renforcement positif
- Bouton "Merci" sur les tâches loguées
- Compteur de séries ("5 jours de vaisselle d'affilée")
- Résumé hebdomadaire ("Ensemble vous avez fait 42 tâches cette semaine")

#### Étape 4.4 — Finitions visuelles
- Animations sur les barres de balance
- Retour satisfaisant à la complétion (animation checkmark)
- Mode sombre
- Intégration des avatars partout

**Livrable** : app qui ressemble à une app native, fonctionne hors ligne

---

### Phase 5 — Rappels & automatisation (~1 session)

#### Étape 5.1 — Bot Telegram
1. Créer le bot via @BotFather
2. Créer un groupe : Damien + Lucie + le bot
3. Stocker le token et le chat ID dans la config

#### Étape 5.2 — Planificateur (node-cron)
- Rappel du matin (8h) : personnalisé par utilisateur
- Vérification du soir (20h, optionnel)
- Heures calmes et fréquence configurables

#### Étape 5.3 — Dépenses récurrentes
- Le 1er de chaque mois : créer auto les dépenses récurrentes
- Résumé Telegram : "Dépenses récurrentes de mars enregistrées"

**Livrable** : rappels automatisés + dépenses récurrentes

---

### Phase 6 — Déploiement sur Hetzner (~1 session)

#### Étape 6.1 — Dockeriser
- `Dockerfile` pour l'app Node.js
- `docker-compose.yml` avec app + Caddy
- Volume pour persister la base SQLite

#### Étape 6.2 — Provisionner le serveur
1. Hetzner CX22 (2 vCPU, 4GB RAM, ~4€/mois)
2. Pointer un domaine/sous-domaine vers l'IP
3. Installer Docker sur le serveur

#### Étape 6.3 — Déployer
- `docker compose up -d`
- Caddy provisionne HTTPS automatiquement

#### Étape 6.4 — Sauvegardes
- Cron quotidien : copie de `household.db` vers stockage distant
- Rétention : 30 jours de sauvegardes
- Tester la procédure de restauration

#### Étape 6.5 — Smoke test
- Ouvrir sur les deux téléphones
- Loguer une tâche, ajouter une dépense, vérifier la balance
- Tester les rappels Telegram
- Tester le mode hors ligne

**Livrable** : app en production, accessible partout, avec sauvegardes

---

### Phase 7 — Utilisation & itération (continu)

#### Étape 7.1 — Lancement doux (semaine 1)
- Utiliser l'app pendant une semaine complète
- Loguer ce qu'on peut, ne pas viser la perfection
- Revue ensemble en fin de semaine

#### Étape 7.2 — Ajustements (semaine 2)
- Corriger les irritants UX
- Ajuster les temps estimés
- Ajouter les tâches manquantes

#### Étape 7.3 — État stable (semaine 3+)
- Rappel mensuel : revoir la balance ensemble
- Régulariser les dépenses si besoin
- Adapter les tâches aux changements de vie

---

## Estimation de temps

| Phase | Durée estimée |
|---|---|
| Phase 0 — Fondations | 1 session |
| Phase 1 — Design & prototype | 2 sessions |
| Phase 2 — Backend | 2 sessions |
| Phase 3 — Connecter le frontend | 3 sessions |
| Phase 4 — Finitions & PWA | 2 sessions |
| Phase 5 — Rappels | 1 session |
| Phase 6 — Déploiement | 1 session |
| **Total MVP** (phases 0–3) | **~8 sessions** |
| **Total complet** (phases 0–6) | **~12 sessions** |

---

## Critères de complétion (par étape)

Une étape est terminée quand :
1. La fonctionnalité marche sur Chrome mobile et Firefox desktop
2. La validation serveur rejette les entrées invalides avec des messages clairs
3. L'interface est en français
4. Aucune erreur dans la console navigateur ou les logs serveur
5. Les données persistent après redémarrage du serveur

---

## Patterns UX

| Pattern | Implémentation |
|---|---|
| Identité utilisateur | Sélecteur de profil au 1er lancement, stocké dans `localStorage` |
| Édition | Édition inline avec toast d'annulation ("Modifié. [Annuler]", 5 secondes) |
| Confirmations | Actions destructrices → dialogue de confirmation ; éditions → toast annulable |
| Navigation mobile | Barre de tabs en bas : Accueil, Loguer, Tâches, Dépenses, Historique |
| Indicateurs de retard | Badge rouge avec nombre de jours de retard |
| Log rapide | Grille de tâches fréquentes, un tap = log au temps par défaut |
| Hors ligne | Service worker cache l'app + liste de tâches ; logs en file d'attente locale |

---

## Sécurité (minimale, proportionnée)

| Risque | Mitigation |
|---|---|
| Accès public | Mot de passe partagé (HTTP basic auth via Caddy) |
| Données en transit | HTTPS via Caddy + Let's Encrypt |
| Injection | Validation serveur + requêtes SQL paramétrées |
| Perte de données | Sauvegardes quotidiennes + SQLite WAL mode |
