const express = require('express');
const crypto = require('crypto');
const db = require('../db/database');
const { adminAuth } = require('../middleware/auth');
const { advanceTournaments, pickWinner } = require('../utils/tournamentLifecycle');

const router = express.Router();

// GET /api/games — listar todos (público). Avanza el ciclo de vida al consultar.
router.get('/', (req, res) => {
  advanceTournaments();
  const games = db.prepare('SELECT * FROM games ORDER BY created_at DESC').all();
  res.json({ games });
});

// GET /api/games/:id — un torneo (público)
router.get('/:id', (req, res) => {
  advanceTournaments();
  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(req.params.id);
  if (!game) return res.status(404).json({ error: 'Torneo no encontrado' });
  res.json({ game });
});

// POST /api/games — crear torneo (admin). spots = ceil(prize*3/entry)
router.post('/', adminAuth, (req, res) => {
  const { title, prize, entry_price } = req.body || {};
  if (!title || !prize || !entry_price) {
    return res.status(400).json({ error: 'title, prize y entry_price son requeridos' });
  }
  const prizeN = Number(prize);
  const entryN = Number(entry_price);
  if (prizeN <= 0 || entryN <= 0) {
    return res.status(400).json({ error: 'prize y entry_price deben ser mayores a 0' });
  }

  const totalSpots = Math.ceil((prizeN * 3) / entryN);
  const id = crypto.randomUUID();
  db.prepare(`
    INSERT INTO games (id, title, prize, entry_price, total_spots, filled_spots, status)
    VALUES (?, ?, ?, ?, ?, 0, 'open')
  `).run(id, title.trim(), prizeN, entryN, totalSpots);

  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(id);
  res.status(201).json({ game });
});

// PATCH /api/games/:id/activate — pasar a 'live', end_date = now + 48hrs
router.patch('/:id/activate', adminAuth, (req, res) => {
  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(req.params.id);
  if (!game) return res.status(404).json({ error: 'Torneo no encontrado' });
  if (game.status === 'closed') {
    return res.status(400).json({ error: 'El torneo ya está cerrado' });
  }

  const start = new Date();
  const end = new Date(start.getTime() + 48 * 3600 * 1000);
  const fmt = (d) => d.toISOString().slice(0, 19).replace('T', ' ');

  db.prepare(`UPDATE games SET status = 'live', start_date = ?, end_date = ? WHERE id = ?`)
    .run(fmt(start), fmt(end), game.id);

  res.json({ game: db.prepare('SELECT * FROM games WHERE id = ?').get(game.id) });
});

// PATCH /api/games/:id/close — cerrar, elegir ganador por mayor score
router.patch('/:id/close', adminAuth, (req, res) => {
  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(req.params.id);
  if (!game) return res.status(404).json({ error: 'Torneo no encontrado' });

  // Ganador = mayor puntaje entre quienes jugaron (desempate: quien lo logró primero)
  const winner = pickWinner(game.id);

  const fmt = (d) => d.toISOString().slice(0, 19).replace('T', ' ');
  db.prepare(`UPDATE games SET status = 'closed', winner_username = ?, end_date = ? WHERE id = ?`)
    .run(winner ? winner.username : null, fmt(new Date()), game.id);

  res.json({
    game: db.prepare('SELECT * FROM games WHERE id = ?').get(game.id),
    winner: winner || null,
  });
});

module.exports = router;
