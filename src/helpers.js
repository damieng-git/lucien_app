/**
 * Build a partial UPDATE query from request body.
 * @param {string} table - Table name
 * @param {string} idColumn - Column name for the WHERE clause (usually 'id')
 * @param {any} idValue - Value of the id
 * @param {object} body - req.body
 * @param {object} allowedFields - Map of field name -> validator function or null
 *   validator returns { value } on success or { error } on failure
 * @returns {{ sql: string, params: any[] } | { error: string }}
 */
function buildPartialUpdate(table, idColumn, idValue, body, allowedFields) {
  const updates = [];
  const values = [];

  for (const [field, validator] of Object.entries(allowedFields)) {
    if (body[field] === undefined) continue;

    if (validator) {
      const result = validator(body[field], field);
      if (result.error) return { error: result.error };
      updates.push(`${field} = ?`);
      values.push(result.value);
    } else {
      updates.push(`${field} = ?`);
      values.push(body[field]);
    }
  }

  if (updates.length === 0) return { noop: true };

  values.push(idValue);
  return {
    sql: `UPDATE ${table} SET ${updates.join(', ')} WHERE ${idColumn} = ?`,
    params: values
  };
}

// Common validators
const validators = {
  nonEmptyString(maxLen = 100) {
    return (val, field) => {
      if (!val || typeof val !== 'string') return { error: `${field} doit être une chaîne non vide` };
      if (val.length > maxLen) return { error: `${field} ne doit pas dépasser ${maxLen} caractères` };
      return { value: val.trim() };
    };
  },

  enumOf(options) {
    return (val, field) => {
      if (!options.includes(val)) return { error: `${field} doit être parmi: ${options.join(', ')}` };
      return { value: val };
    };
  },

  integer(min, max) {
    return (val, field) => {
      const n = parseInt(val, 10);
      if (isNaN(n)) return { error: `${field} doit être un nombre` };
      if (min !== undefined && n < min) return { error: `${field} doit être >= ${min}` };
      if (max !== undefined && n > max) return { error: `${field} doit être <= ${max}` };
      return { value: n };
    };
  },

  float(min, max) {
    return (val, field) => {
      const n = parseFloat(val);
      if (isNaN(n)) return { error: `${field} doit être un nombre` };
      if (min !== undefined && n < min) return { error: `${field} doit être >= ${min}` };
      if (max !== undefined && n > max) return { error: `${field} doit être <= ${max}` };
      return { value: n };
    };
  },

  nullable(innerValidator) {
    return (val, field) => {
      if (val === null || val === '') return { value: null };
      if (innerValidator) return innerValidator(val, field);
      return { value: val };
    };
  },

  boolean() {
    return (val, field) => {
      const v = val === true || val === 1 ? 1 : 0;
      return { value: v };
    };
  },

  date() {
    return (val, field) => {
      if (!val || typeof val !== 'string') return { error: `${field} doit être une date valide` };
      if (!/^\d{4}-\d{2}-\d{2}/.test(val)) return { error: `${field} doit être au format YYYY-MM-DD` };
      return { value: val };
    };
  }
};

/**
 * Validate that required fields are present in body
 * @returns {string|null} error message or null
 */
function validateRequired(body, fields) {
  for (const field of fields) {
    if (body[field] === undefined || body[field] === null || body[field] === '') {
      return `${field} est requis`;
    }
  }
  return null;
}

module.exports = { buildPartialUpdate, validators, validateRequired };
