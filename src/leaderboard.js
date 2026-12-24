function validInitials(name) {
  return typeof name === 'string' && /^[A-Z]{3}$/.test(name);
}

function validScore(score) {
  return Number.isSafeInteger(score) && score > 0;
}

function qualifies(rows, score) {
  return validScore(score) && (rows.length < 10 || score > rows[9].score);
}

function validEntry(row) {
  return validScore(row?.score) && validInitials(row.initials);
}

// Ignore malformed JSON. Storage access failures are handled by each store.
function parseStored(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
