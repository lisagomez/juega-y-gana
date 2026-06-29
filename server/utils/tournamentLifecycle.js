const db = require('../db/database');

// Fecha en formato SQL UTC ('YYYY-MM-DD HH:MM:SS'), con offset opcional en horas.
function sqlNow(offsetHours = 0) {
  return new Date(Date.now() + offsetHours * 3600 * 1000)
    .toISOString().slice(0, 19).replace('T', ' ');
}

// Ganador = mayor puntaje entre quienes jugaron (desempate: quien lo logró primero).
function pickWinner(gameId) {
  return db.prepare(`
    SELECT username, score
    FROM users
    WHERE game_id = ? AND has_played = 1
    ORDER BY score DESC, created_at ASC
    LIMIT 1
  `).get(gameId) || null;
}

// Si un torneo 'open' acaba de llenarse, lo marca 'full' y programa:
//   inicio  = ahora + 48 hrs   (start_date)
//   cierre  = ahora + 96 hrs   (end_date = inicio + 48 hrs de juego)
// Debe llamarse después de aumentar filled_spots.
function markFullIfNeeded(gameId) {
  const g = db.prepare('SELECT * FROM games WHERE id = ?').get(gameId);
  if (g && g.status === 'open' && g.filled_spots >= g.total_spots) {
    db.prepare(`UPDATE games SET status = 'full', start_date = ?, end_date = ? WHERE id = ?`)
      .run(sqlNow(48), sqlNow(96), gameId);
    return true;
  }
  return false;
}

// Avanza automáticamente los torneos según el reloj:
//   full -> live   cuando ya pasó start_date
//   live -> closed cuando ya pasó end_date (elige ganador)
// NUNCA elimina datos; sólo cambia 'status' y asigna el ganador.
function advanceTournaments() {
  const now = sqlNow(0);
  let activated = 0;
  let closed = 0;

  const toLive = db.prepare(
    `SELECT id FROM games WHERE status = 'full' AND start_date IS NOT NULL AND start_date <= ?`
  ).all(now);
  const setLive = db.prepare(`UPDATE games SET status = 'live' WHERE id = ?`);
  for (const g of toLive) { setLive.run(g.id); activated++; }

  const toClose = db.prepare(
    `SELECT id FROM games WHERE status = 'live' AND end_date IS NOT NULL AND end_date <= ?`
  ).all(now);
  const setClosed = db.prepare(`UPDATE games SET status = 'closed', winner_username = ? WHERE id = ?`);
  for (const g of toClose) {
    const w = pickWinner(g.id);
    setClosed.run(w ? w.username : null, g.id);
    closed++;
  }

  if (activated || closed) {
    console.log(`⏱️  Ciclo de vida: ${activated} torneo(s) a 'live', ${closed} cerrado(s).`);
  }
  return { activated, closed };
}

module.exports = { advanceTournaments, markFullIfNeeded, pickWinner, sqlNow };
