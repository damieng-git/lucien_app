# Référence API — Maison

## Conventions

- Base URL : `http://localhost:3000/api` (dev) ou `https://votre-domaine.com/api` (prod)
- Toutes les réponses sont en JSON
- Les dates sont au format ISO 8601 : `2026-02-26T18:35:00`
- Les erreurs retournent `{ "error": "message descriptif" }` avec un code HTTP approprié

### Codes HTTP utilisés

| Code | Signification |
|---|---|
| 200 | Succès |
| 201 | Créé avec succès |
| 400 | Données invalides (validation échouée) |
| 404 | Ressource non trouvée |
| 500 | Erreur serveur |

---

## Tâches — `/api/tasks`

### Lister les tâches

```
GET /api/tasks
GET /api/tasks?include=archived
```

**Réponse :**

```json
{
  "tasks": [
    {
      "id": "cuisiner-repas",
      "name": "Cuisiner un repas",
      "category": "Cuisine & Repas",
      "frequency_days": 1,
      "estimated_minutes": 40,
      "assigned_to": "alternate",
      "active": 1,
      "created_at": "2026-02-26T10:00:00"
    }
  ]
}
```

### Créer une tâche

```
POST /api/tasks
Content-Type: application/json

{
  "id": "nettoyer-terrasse",
  "name": "Nettoyer la terrasse",
  "category": "Ménage",
  "frequency_days": 30,
  "estimated_minutes": 20,
  "assigned_to": "alternate"
}
```

**Réponse :** `201 Created`

```json
{ "task": { "id": "nettoyer-terrasse", ... } }
```

**Validation :**
- `id` : requis, alphanumérique + tirets, 3–60 chars, unique
- `name` : requis, max 100 chars
- `category` : requis, doit être dans la liste autorisée
- `estimated_minutes` : requis, entier 1–480
- `frequency_days` : optionnel, entier 1–365
- `assigned_to` : optionnel, défaut `anyone`, valeurs : `damien`, `lucie`, `alternate`, `anyone`, `together`

### Modifier une tâche

```
PUT /api/tasks/:id
Content-Type: application/json

{
  "name": "Nettoyer la terrasse et le balcon",
  "estimated_minutes": 25
}
```

Seuls les champs envoyés sont modifiés. Les autres restent inchangés.

**Réponse :** `200 OK`

```json
{ "task": { "id": "nettoyer-terrasse", "name": "Nettoyer la terrasse et le balcon", ... } }
```

### Archiver une tâche

```
DELETE /api/tasks/:id
```

Met `active = 0`. La tâche disparaît des listes actives mais son historique est conservé.

**Réponse :** `200 OK`

```json
{ "message": "Tâche archivée" }
```

### Restaurer une tâche archivée

```
PUT /api/tasks/:id/restore
```

Remet `active = 1`.

**Réponse :** `200 OK`

```json
{ "task": { "id": "nettoyer-terrasse", "active": 1, ... } }
```

---

## Logs — `/api/logs`

### Lister les logs

```
GET /api/logs?days=30
GET /api/logs?from=2026-02-01&to=2026-02-28
```

**Réponse :**

```json
{
  "logs": [
    {
      "id": 1,
      "task_id": "cuisiner-repas",
      "task_name": "Cuisiner un repas",
      "done_by": "damien",
      "minutes": 35,
      "amount": 0,
      "note": "pâtes carbo",
      "completed_at": "2026-02-26T18:35:00"
    }
  ]
}
```

### Loguer une tâche

```
POST /api/logs
Content-Type: application/json

{
  "task_id": "cuisiner-repas",
  "done_by": "damien",
  "minutes": 35,
  "amount": 0,
  "note": "pâtes carbo"
}
```

**Réponse :** `201 Created`

```json
{ "log": { "id": 42, "task_id": "cuisiner-repas", ... } }
```

**Validation :**
- `task_id` : requis, doit exister dans la table tasks
- `done_by` : requis, `damien` ou `lucie`
- `minutes` : requis, entier 1–480
- `amount` : optionnel, nombre ≥ 0, max 2 décimales
- `note` : optionnel, max 500 chars
- `completed_at` : optionnel (défaut = maintenant), pas dans le futur, pas plus de 7 jours dans le passé

### Modifier un log

```
PUT /api/logs/:id
Content-Type: application/json

{
  "done_by": "lucie",
  "minutes": 40
}
```

**Réponse :** `200 OK`

### Supprimer un log

```
DELETE /api/logs/:id
```

**Réponse :** `200 OK`

```json
{ "message": "Entrée supprimée" }
```

---

## Dépenses — `/api/expenses`

### Lister les dépenses

```
GET /api/expenses?month=2026-02
GET /api/expenses?from=2026-02-01&to=2026-02-28
```

**Réponse :**

```json
{
  "expenses": [
    {
      "id": 1,
      "paid_by": "lucie",
      "amount": 92.50,
      "category": "Courses",
      "description": "Monoprix",
      "task_id": "courses-hebdo",
      "split_ratio": 0.0,
      "date": "2026-02-26T14:00:00"
    }
  ],
  "summary": {
    "total": 810.00,
    "damien": { "paid": 340.00, "effective": 355.00 },
    "lucie": { "paid": 470.00, "effective": 455.00 },
    "settlement": { "from": "damien", "to": "lucie", "amount": 50.00 }
  }
}
```

### Ajouter une dépense

```
POST /api/expenses
Content-Type: application/json

{
  "paid_by": "lucie",
  "amount": 92.50,
  "category": "Courses",
  "description": "Monoprix courses de la semaine",
  "task_id": "courses-hebdo",
  "split_ratio": 0.0
}
```

**Réponse :** `201 Created`

**Validation :**
- `paid_by` : requis, `damien` ou `lucie`
- `amount` : requis, nombre > 0, max 2 décimales, max 99999
- `category` : requis, doit être dans la liste autorisée
- `description` : optionnel, max 200 chars
- `task_id` : optionnel, doit exister si fourni
- `split_ratio` : optionnel, nombre entre 0.0 et 1.0, défaut 0.0

### Modifier une dépense

```
PUT /api/expenses/:id
Content-Type: application/json

{
  "amount": 95.00,
  "description": "Monoprix + boulangerie"
}
```

**Réponse :** `200 OK`

### Supprimer une dépense

```
DELETE /api/expenses/:id
```

**Réponse :** `200 OK`

---

## Demandes — `/api/requests`

### Lister les demandes

```
GET /api/requests?for=lucie
GET /api/requests?for=lucie&status=pending
```

**Réponse :**

```json
{
  "requests": [
    {
      "id": 1,
      "task_id": "passer-aspirateur",
      "task_name": "Passer l'aspirateur",
      "requested_by": "damien",
      "assigned_to": "lucie",
      "due_date": "2026-02-28",
      "note": "Je rentre tard ce soir",
      "status": "pending",
      "created_at": "2026-02-26T18:00:00"
    }
  ]
}
```

### Créer une demande

```
POST /api/requests
Content-Type: application/json

{
  "task_id": "passer-aspirateur",
  "requested_by": "damien",
  "assigned_to": "lucie",
  "due_date": "2026-02-28",
  "note": "Je rentre tard ce soir"
}
```

**Réponse :** `201 Created`

### Mettre à jour le statut

```
PUT /api/requests/:id
Content-Type: application/json

{
  "status": "accepted"
}
```

Valeurs autorisées : `accepted`, `declined`, `done`.

Quand le statut passe à `done`, un log est automatiquement créé dans la table `logs`.

**Réponse :** `200 OK`

---

## Balance — `/api/balance`

### Obtenir la balance

```
GET /api/balance?days=7
GET /api/balance?days=30
GET /api/balance?month=2026-02
```

**Réponse :**

```json
{
  "period": { "from": "2026-01-27", "to": "2026-02-26" },
  "effort": {
    "damien": { "minutes": 1110, "tasks_done": 42 },
    "lucie": { "minutes": 672, "tasks_done": 31 },
    "difference_minutes": 438,
    "leader": "damien"
  },
  "expenses": {
    "damien": { "total_paid": 340.00, "effective": 355.00 },
    "lucie": { "total_paid": 470.00, "effective": 455.00 },
    "difference_effective": 100.00,
    "leader": "lucie",
    "settlement": {
      "from": "damien",
      "to": "lucie",
      "amount": 50.00
    }
  }
}
```

**Calcul `effective` (montant effectif après splits) :**
- Pour chaque dépense avec `split_ratio > 0` : le payeur assume `(1 - split_ratio)`, l'autre assume `split_ratio`
- Montant effectif = somme de tout ce qu'une personne assume réellement

**Calcul `settlement` :**
- `difference / 2` = montant à transférer pour égaliser

---

## Ma journée — `/api/my-day`

### Obtenir le résumé personnalisé

```
GET /api/my-day?user=damien
```

**Réponse :**

```json
{
  "user": "damien",
  "date": "2026-02-26",
  "overdue": [
    {
      "task_id": "nettoyer-miroir-sdb",
      "task_name": "Nettoyer le miroir de la salle de bain",
      "days_overdue": 3,
      "last_done_by": "lucie",
      "last_done_at": "2026-02-16T10:00:00"
    }
  ],
  "due_today": [
    {
      "task_id": "litiere-ramasser",
      "task_name": "Ramasser la litière",
      "assigned_to": "alternate",
      "your_turn": true
    }
  ],
  "requests_pending": [
    {
      "id": 3,
      "task_name": "Passer l'aspirateur",
      "from": "lucie",
      "due_date": "2026-02-26",
      "note": "Je suis en réunion"
    }
  ],
  "streaks": [
    { "task_name": "Faire la vaisselle", "days": 5 }
  ],
  "weekly_summary": {
    "your_minutes": 320,
    "your_tasks": 18,
    "total_minutes": 590,
    "total_tasks": 35
  }
}
```

---

## Reports — `/api/reschedules`

### Reporter une tâche

```
POST /api/reschedules
Content-Type: application/json

{
  "task_id": "nettoyer-douche",
  "rescheduled_by": "damien",
  "new_date": "2026-02-28"
}
```

**Réponse :** `201 Created`

```json
{ "reschedule": { "id": 1, "task_id": "nettoyer-douche", "new_date": "2026-02-28", ... } }
```

### Obtenir le prochain report actif

```
GET /api/reschedules/:task_id/active
```

Retourne le report le plus récent si `new_date` est dans le futur, sinon `null`.

---

## Dépenses récurrentes — `/api/recurring-expenses`

### Lister

```
GET /api/recurring-expenses
```

### Créer

```
POST /api/recurring-expenses
Content-Type: application/json

{
  "paid_by": "damien",
  "amount": 15.00,
  "category": "Abonnements",
  "description": "Netflix",
  "split_ratio": 0.5,
  "day_of_month": 15
}
```

### Modifier

```
PUT /api/recurring-expenses/:id
```

### Désactiver

```
DELETE /api/recurring-expenses/:id
```

Met `active = 0`.
