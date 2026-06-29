const express = require('express');
const db = require('../db/database');
const { adminAuth } = require('../middleware/auth');
const { registerBoletos } = require('../utils/registration');
const { sendCredentialsEmail } = require('../utils/email');

const router = express.Router();

// Todas las rutas de admin requieren la clave (header x-admin-key)
router.use(adminAuth);

// GET /api/admin/stats — ingresos, participantes, torneos activos
router.get('/stats', (req, res) => {
  const revenue = db.prepare(`SELECT COALESCE(SUM(amount), 0) AS total FROM transactions WHERE status = 'confirmed'`).get().total;
  const participants = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  const liveTournaments = db.prepare(`SELECT COUNT(*) AS c FROM games WHERE status = 'live'`).get().c;
  const openTournaments = db.prepare(`SELECT COUNT(*) AS c FROM games WHERE status = 'open'`).get().c;
  const pendingOrders = db.prepare(`SELECT COUNT(*) AS c FROM orders WHERE status = 'pending'`).get().c;

  res.json({
    stats: {
      revenue,
      participants,
      liveTournaments,
      openTournaments,
      pendingOrders,
    },
  });
});

// GET /api/admin/users — todos los usuarios con su torneo y estado (sin password)
router.get('/users', (req, res) => {
  const users = db.prepare(`
    SELECT u.id, u.username, u.name, u.email, u.boleto_number, u.score, u.has_played,
           u.registered_via, u.created_at, g.title AS game_title, g.status AS game_status
    FROM users u
    JOIN games g ON g.id = u.game_id
    ORDER BY u.created_at DESC
  `).all();
  res.json({ users });
});

// GET /api/admin/transactions — todas las transacciones
router.get('/transactions', (req, res) => {
  const transactions = db.prepare(`
    SELECT t.*, u.username, u.name, g.title AS game_title
    FROM transactions t
    JOIN users u ON u.id = t.user_id
    JOIN games g ON g.id = t.game_id
    ORDER BY t.created_at DESC
  `).all();
  res.json({ transactions });
});

// GET /api/admin/orders — reservas OXXO (por defecto las pendientes)
router.get('/orders', (req, res) => {
  const status = req.query.status || 'pending';
  const orders = db.prepare(`
    SELECT o.*, g.title AS game_title
    FROM orders o
    JOIN games g ON g.id = o.game_id
    WHERE o.status = ?
    ORDER BY o.created_at DESC
  `).all(status);
  res.json({ orders });
});

// POST /api/admin/orders/:id/confirm — confirmar depósito OXXO => generar credenciales + email
router.post('/orders/:id/confirm', async (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!order) return res.status(404).json({ error: 'Orden no encontrada' });
  if (order.status !== 'pending') {
    return res.status(400).json({ error: `La orden ya está ${order.status}` });
  }

  try {
    const { game, credentials } = registerBoletos({
      name: order.name,
      email: order.email,
      gameId: order.game_id,
      quantity: order.quantity,
      method: 'oxxo',
      reference: order.reference,
      orderId: order.id,
    });

    db.prepare(`UPDATE orders SET status = 'confirmed', confirmed_at = datetime('now') WHERE id = ?`).run(order.id);

    const emailResult = await sendCredentialsEmail(order.email, order.name, game.title, credentials);
    res.json({ credentials, game, emailSent: emailResult.sent });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// POST /api/admin/orders/:id/reject — rechazar reserva (no se borra, sólo se marca)
router.post('/orders/:id/reject', (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!order) return res.status(404).json({ error: 'Orden no encontrada' });
  if (order.status !== 'pending') {
    return res.status(400).json({ error: `La orden ya está ${order.status}` });
  }
  db.prepare(`UPDATE orders SET status = 'rejected' WHERE id = ?`).run(order.id);
  res.json({ ok: true });
});

module.exports = router;
