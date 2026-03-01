# Modèle de données — Maison

## Vue d'ensemble

Base de données SQLite stockée dans `data/household.db`. Fichier unique, pas de serveur de base de données.

---

## Tables

### `users` — Les deux utilisateurs

| Colonne | Type | Contrainte | Description |
|---|---|---|---|
| `id` | TEXT | PRIMARY KEY | Identifiant (`damien`, `lucie`) |
| `name` | TEXT | NOT NULL | Nom affiché |
| `avatar` | TEXT | — | Chemin vers la photo de profil |

Données :

```sql
INSERT INTO users VALUES ('damien', 'Damien', '/avatars/damien.jpg');
INSERT INTO users VALUES ('lucie', 'Lucie', '/avatars/lucie.jpg');
```

---

### `tasks` — Catalogue de tâches

| Colonne | Type | Contrainte | Description |
|---|---|---|---|
| `id` | TEXT | PRIMARY KEY | Identifiant unique (`cuisiner-repas`, `passer-aspirateur`) |
| `name` | TEXT | NOT NULL | Nom de la tâche en français |
| `category` | TEXT | NOT NULL | Catégorie (voir liste ci-dessous) |
| `frequency_days` | INTEGER | — | Fréquence en jours (NULL = ponctuel) |
| `estimated_minutes` | INTEGER | NOT NULL | Temps estimé par occurrence |
| `assigned_to` | TEXT | DEFAULT 'anyone' | Attribution par défaut |
| `active` | INTEGER | DEFAULT 1 | 1 = active, 0 = archivée |
| `created_at` | TEXT | DEFAULT now | Date de création |

**Valeurs possibles pour `assigned_to` :**
- `damien` — toujours Damien
- `lucie` — toujours Lucie
- `alternate` — chacun son tour (basé sur le dernier log)
- `anyone` — pas d'attribution, celui qui le fait le logue
- `together` — à faire ensemble (les deux personnes participent)

**Catégories :**
- `Cuisine & Repas`
- `Ménage`
- `Chambre & Linge de maison`
- `Salle de bain`
- `Linge`
- `Chat`
- `Courses & Achats`
- `Administratif & Organisation`
- `Entretien`
- `Charge mentale`

---

### `logs` — Historique des tâches effectuées

| Colonne | Type | Contrainte | Description |
|---|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | ID unique |
| `task_id` | TEXT | NOT NULL, FK → tasks | Tâche effectuée |
| `done_by` | TEXT | NOT NULL, FK → users | Qui l'a fait |
| `minutes` | INTEGER | NOT NULL | Temps réel passé |
| `amount` | REAL | DEFAULT 0 | Dépense liée (optionnel) |
| `note` | TEXT | — | Commentaire libre |
| `completed_at` | TEXT | DEFAULT now | Horodatage de complétion |

**Exemple :**

```
id=1, task_id='cuisiner-repas', done_by='damien', minutes=35, amount=0, note='pâtes carbo', completed_at='2026-02-26T18:35:00'
id=2, task_id='courses-hebdo', done_by='lucie', minutes=55, amount=92.50, note='Monoprix', completed_at='2026-02-26T14:00:00'
```

---

### `expenses` — Dépenses

| Colonne | Type | Contrainte | Description |
|---|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | ID unique |
| `paid_by` | TEXT | NOT NULL, FK → users | Qui a payé |
| `amount` | REAL | NOT NULL | Montant en euros |
| `category` | TEXT | NOT NULL | Catégorie de dépense |
| `description` | TEXT | — | Description libre |
| `task_id` | TEXT | FK → tasks | Tâche liée (optionnel) |
| `split_ratio` | REAL | DEFAULT 0.0 | Ratio de partage (0.0 = perso, 0.5 = 50/50) |
| `date` | TEXT | DEFAULT now | Date de la dépense |

**Fonctionnement de `split_ratio` :**
- `0.0` → 100% à la charge de celui qui a payé (ex: courses faites par Lucie, Lucie assume)
- `0.5` → partagé 50/50 (ex: restaurant ensemble)
- `0.6` → 60% pour celui qui a payé, 40% pour l'autre
- `1.0` → 100% à la charge de l'autre (rare, mais possible)

**Calcul de la balance :**
Si Lucie paye 100€ avec `split_ratio=0.5` :
- Lucie : charge effective = 50€
- Damien : charge effective = 50€ (il "doit" 50€ à Lucie)

**Catégories de dépenses :**
- `Courses`
- `Maison`
- `Chat`
- `Abonnements`
- `Loyer & charges`
- `Santé`
- `Transport`
- `Restaurant`
- `Loisirs`
- `Autre`

---

### `requests` — Demandes de tâches

| Colonne | Type | Contrainte | Description |
|---|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | ID unique |
| `task_id` | TEXT | NOT NULL, FK → tasks | Tâche demandée |
| `requested_by` | TEXT | NOT NULL, FK → users | Qui demande |
| `assigned_to` | TEXT | NOT NULL, FK → users | À qui on demande |
| `due_date` | TEXT | — | Date limite (optionnel) |
| `note` | TEXT | — | Message accompagnant la demande |
| `status` | TEXT | DEFAULT 'pending' | État de la demande |
| `created_at` | TEXT | DEFAULT now | Date de création |

**Flux de statuts :**

```
pending → accepted → done
            ↘
          declined
```

---

### `recurring_expenses` — Dépenses récurrentes

| Colonne | Type | Contrainte | Description |
|---|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | ID unique |
| `paid_by` | TEXT | NOT NULL, FK → users | Qui paye habituellement |
| `amount` | REAL | NOT NULL | Montant mensuel |
| `category` | TEXT | NOT NULL | Catégorie |
| `description` | TEXT | — | Description (ex: "Netflix", "Loyer") |
| `split_ratio` | REAL | DEFAULT 0.5 | Ratio de partage |
| `day_of_month` | INTEGER | DEFAULT 1 | Jour du mois pour l'auto-log |
| `active` | INTEGER | DEFAULT 1 | 1 = actif, 0 = désactivé |

Le scheduler crée automatiquement une entrée dans `expenses` chaque mois pour chaque dépense récurrente active.

---

### `reschedules` — Reports de tâches

| Colonne | Type | Contrainte | Description |
|---|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | ID unique |
| `task_id` | TEXT | NOT NULL, FK → tasks | Tâche reportée |
| `rescheduled_by` | TEXT | NOT NULL, FK → users | Qui a reporté |
| `new_date` | TEXT | NOT NULL | Nouvelle date cible |
| `created_at` | TEXT | DEFAULT now | Date du report |

Quand un utilisateur reporte une tâche, la `new_date` remplace temporairement la date calculée par `frequency_days`. Le prochain log réinitialise le cycle normal.

---

### `events` — Événements du calendrier

| Colonne | Type | Contrainte | Description |
|---|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | ID unique |
| `title` | TEXT | NOT NULL | Titre de l'événement |
| `type` | TEXT | NOT NULL, DEFAULT 'event' | `event`, `reminder`, `trip`, `birthday` |
| `start_date` | TEXT | NOT NULL | Date de début (ISO) |
| `end_date` | TEXT | — | Date de fin (NULL pour événements d'un jour ; pour voyages multi-jours) |
| `start_time` | TEXT | — | Heure de début (NULL = journée entière) |
| `recurrence` | TEXT | DEFAULT 'none' | `none`, `weekly`, `monthly`, `yearly` |
| `participants` | TEXT | DEFAULT 'both' | `damien`, `lucie`, ou `both` |
| `location` | TEXT | — | Lieu |
| `notes` | TEXT | — | Notes libres |
| `created_at` | TEXT | DEFAULT now | Date de création |

---

### `contacts` — Contacts et anniversaires

| Colonne | Type | Contrainte | Description |
|---|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | ID unique |
| `name` | TEXT | NOT NULL | Nom du contact |
| `relationship` | TEXT | — | Famille, ami, collègue, voisin... |
| `birthday` | TEXT | — | Anniversaire (YYYY-MM-DD) |
| `phone` | TEXT | — | Téléphone |
| `email` | TEXT | — | Email |
| `notes` | TEXT | — | Idées cadeaux, etc. |
| `visible_to` | TEXT | DEFAULT 'both' | `damien`, `lucie`, ou `both` |
| `created_at` | TEXT | DEFAULT now | Date de création |

---

### `scheduled_payments` — Paiements programmés

| Colonne | Type | Contrainte | Description |
|---|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | ID unique |
| `name` | TEXT | NOT NULL | Nom (ex: "Loyer", "Netflix") |
| `amount` | REAL | NOT NULL | Montant en euros (CHECK > 0) |
| `day_of_month` | INTEGER | NOT NULL | Jour du mois (1–31) |
| `paid_by` | TEXT | NOT NULL, FK → users | Qui paye |
| `split_ratio` | REAL | DEFAULT 0.5 | Ratio de partage (0.0–1.0) |
| `category` | TEXT | NOT NULL | Catégorie de dépense |
| `auto_debit` | INTEGER | DEFAULT 0 | 1 = prélèvement automatique |
| `active` | INTEGER | DEFAULT 1 | 1 = actif, 0 = désactivé |
| `created_at` | TEXT | DEFAULT now | Date de création |

---

### `shared_lists` — Listes partagées

| Colonne | Type | Contrainte | Description |
|---|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | ID unique |
| `title` | TEXT | NOT NULL | Titre de la liste |
| `icon` | TEXT | DEFAULT '📝' | Emoji d'icône |
| `created_by` | TEXT | NOT NULL, FK → users | Créateur |
| `visible_to` | TEXT | DEFAULT 'both' | `damien`, `lucie`, ou `both` |
| `pinned` | INTEGER | DEFAULT 0 | 1 = épinglée |
| `created_at` | TEXT | DEFAULT now | Date de création |

---

### `list_items` — Éléments de liste

| Colonne | Type | Contrainte | Description |
|---|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | ID unique |
| `list_id` | INTEGER | NOT NULL, FK → shared_lists ON DELETE CASCADE | Liste parente |
| `content` | TEXT | NOT NULL | Contenu de l'élément |
| `checked` | INTEGER | DEFAULT 0 | 0 = non cochée, 1 = cochée |
| `added_by` | TEXT | NOT NULL, FK → users | Qui a ajouté |
| `position` | INTEGER | DEFAULT 0 | Ordre d'affichage |
| `created_at` | TEXT | DEFAULT now | Date de création |

---

### `task_cancellations` — Annulations de tâches

| Colonne | Type | Contrainte | Description |
|---|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | ID unique |
| `task_id` | TEXT | NOT NULL, FK → tasks | Tâche annulée |
| `cancelled_by` | TEXT | NOT NULL, FK → users | Qui a annulé |
| `reason` | TEXT | — | Motif (optionnel) |
| `cancelled_at` | TEXT | DEFAULT now | Date d'annulation |

---

## Données calculées (pas stockées)

Ces informations sont calculées à la volée par le serveur :

### Statut d'une tâche

```
last_done = dernier log pour cette tâche
days_since = aujourd'hui - last_done.completed_at
next_due = last_done + task.frequency_days

Si days_since < frequency_days - 1 → "À jour"
Si days_since == frequency_days - 1  → "Bientôt"
Si days_since == frequency_days      → "À faire"
Si days_since > frequency_days       → "En retard (N jours)"
Si aucun log                         → "Jamais fait"
```

### Balance effort

```sql
SELECT done_by, SUM(minutes) as total_minutes, COUNT(*) as total_tasks
FROM logs
WHERE completed_at >= date('now', '-N days')
GROUP BY done_by;
```

### Balance dépenses

```sql
-- Dépenses directes (split_ratio = 0)
-- Dépenses partagées (split_ratio > 0 : répartir entre les deux)
-- Résultat : montant effectif par personne, différence, suggestion de régularisation
```

### Tour de rôle (assigned_to = 'alternate')

```sql
SELECT done_by FROM logs
WHERE task_id = ?
ORDER BY completed_at DESC
LIMIT 1;
-- Si le dernier = 'damien' → c'est au tour de 'lucie', et vice versa
```

---

## Règles de validation

| Champ | Règle |
|---|---|
| `task.id` | Alphanumérique minuscule + tirets, 3–60 caractères, unique |
| `task.name` | Non vide, max 100 caractères |
| `task.category` | Doit être dans la liste autorisée |
| `task.estimated_minutes` | Entier, 1–480 |
| `task.frequency_days` | Entier 1–365, ou NULL |
| `task.assigned_to` | `damien`, `lucie`, `alternate`, `anyone`, ou `together` |
| `log.task_id` | Doit exister dans la table tasks |
| `log.done_by` | `damien` ou `lucie` |
| `log.minutes` | Entier, 1–480 |
| `log.completed_at` | Pas dans le futur, pas plus vieux que 7 jours |
| `expense.amount` | Nombre > 0, max 2 décimales, max 99999 |
| `expense.split_ratio` | Nombre entre 0.0 et 1.0 |
| `expense.category` | Doit être dans la liste autorisée |
| `request.status` | `pending`, `accepted`, `declined`, ou `done` |
| `event.type` | `event`, `reminder`, `trip`, ou `birthday` |
| `event.recurrence` | `none`, `weekly`, `monthly`, ou `yearly` |
| `event.participants` | `damien`, `lucie`, ou `both` |
| `contact.visible_to` | `damien`, `lucie`, ou `both` |
| `scheduled_payment.amount` | > 0, max 2 décimales |
| `scheduled_payment.day_of_month` | Entier 1–31 |
| `list_item.content` | Non vide, max 500 caractères |

---

## Sauvegarde

| Quoi | Comment | Fréquence |
|---|---|---|
| Base SQLite | Copie de `household.db` vers stockage distant | Quotidien, 3h du matin |
| Rétention | 30 dernières sauvegardes | Glissant |
| Test de restauration | Télécharger une sauvegarde, ouvrir dans un navigateur SQLite | Mensuel (manuel) |
| Avatars | Dans le repo Git | À chaque changement |
