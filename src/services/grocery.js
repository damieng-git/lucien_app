/* Grocery list generation from meal plan recipes */

function aggregateIngredients(db, weekStart, weekEnd) {
  const meals = db.prepare(`
    SELECT mp.*, r.ingredients
    FROM meal_plan mp
    LEFT JOIN recipes r ON mp.recipe_id = r.id
    WHERE mp.date >= ? AND mp.date <= ?
  `).all(weekStart, weekEnd);

  const ingredientMap = {};

  for (const meal of meals) {
    if (!meal.ingredients) continue;
    let items;
    try { items = JSON.parse(meal.ingredients); } catch { continue; }

    for (const item of items) {
      const key = (item.name || '').toLowerCase().trim();
      if (!key) continue;
      if (!ingredientMap[key]) {
        ingredientMap[key] = { name: item.name, qty: 0, unit: item.unit || '' };
      }
      ingredientMap[key].qty += parseFloat(item.qty) || 1;
    }
  }

  return Object.values(ingredientMap);
}

module.exports = { aggregateIngredients };
