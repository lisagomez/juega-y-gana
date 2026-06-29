const express = require('express');
const crypto = require('crypto');
const db = require('../db/database');
const { auth } = require('../middleware/auth');

const router = express.Router();

// POST /api/scores — guardar puntaje. Solo si has_played = 0. Una sola oportunidad.
router.post('/', auth, (req, res) => {
  const { score } = req.body || {};
  const scoreN = Math.max(0, Math.floor(Number(score)));
  if (Number.isNaN(scoreN)) {
    return res.status(400).json({ error: 'Puntaje inválido' });
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

  if (user.has_played === 1) {
    return res.status(409).json({ error: 'Ya jugaste tu única oportunidad', score: user.score });
  }

  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(user.game_id);
  if (!game || game.status !== 'live') {
    return res.status(400).json({ error: 'El torneo no está en vivo' });
  }

  // Transacción atómica: registra score + marca has_played
  const save = db.transaction(() => {
    db.prepare('INSERT INTO scores (id, user_id, game_id, score) VALUES (?, ?, ?, ?)')
      .run(crypto.randomUUID(), user.id, user.game_id, scoreN);
    db.prepare('UPDATE users SET score = ?, has_played = 1 WHERE id = ?').run(scoreN, user.id);
  });
  save();

  res.status(201).json({ ok: true, score: scoreN });
});

// GET /api/scores/:gameId — leaderboard top 20
router.get('/:gameId', (req, res) => {
  const leaderboard = db.prepare(`
    SELECT u.username, u.name, u.score, u.has_played
    FROM users u
    WHERE u.game_id = ? AND u.has_played = 1
    ORDER BY u.score DESC, u.created_at ASC
    LIMIT 20
  `).all(req.params.gameId);
  res.json({ leaderboard });
});

module.exports = router;
