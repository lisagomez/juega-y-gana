const express = require('express');
const crypto = require('crypto');
const db = require('../db/database');
const { adminAuth } = require('../middleware/auth');
const { registerBoletos } = require('../utils/registration');
const { sendCredentialsEmail } = require('../utils/email');

const router = express.Router();

// Genera una referencia OXXO legible: PREFIJO-XXXXXXXXXX
function generateReference() {
  const prefix = process.env.OXXO_REFERENCE_PREFIX || 'JYG';
  const num = String(crypto.randomInt(0, 1e10)).padStart(10, '0');
  return `${prefix}-${num}`;
}

// POST /api/tickets/reserve — reserva por depósito OXXO (público).
// Crea una orden PENDIENTE. Las credenciales se generan cuando el admin confirma el depósito.
router.post('/reserve', (req, res) => {
  const { name, email, gameId, quantity } = req.body || {};
  const qty = Math.floor(Number(quantity)) || 1;
  if (!name || !email || !gameId) {
    return res.status(400).json({ error: 'name, email y gameId son requeridos' });
  }
  if (qty < 1) return res.status(400).json({ error: 'Cantidad inválida' });

  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(gameId);
  if (!game) return res.status(404).json({ error: 'Torneo no encontrado' });
  if (game.status !== 'open') {
    return res.status(400).json({ error: 'Este torneo no está abierto para compra' });
  }
  const remaining = game.total_spots - game.filled_spots;
  if (qty > remaining) {
    return res.status(400).json({ error: `Sólo quedan ${remaining} lugares disponibles` });
  }

  const id = crypto.randomUUID();
  const reference = generateReference();
  const amount = game.entry_price * qty;

  db.prepare(`
    INSERT INTO orders (id, name, email, game_id, quantity, amount, reference, status, method)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', 'oxxo')
  `).run(id, name.trim(), email.trim(), gameId, qty, amount, reference);

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);

  res.status(201).json({
    order,
    payment: {
      method: 'OXXO',
      payee: process.env.OXXO_PAYEE || 'Juega y Gana',
      clabe: process.env.OXXO_CLABE || '',
      reference,
      amount,
      instructions: [
        'Acude a cualquier tienda OXXO.',
        `Indica que harás un depósito por $${amount} MXN.`,
        `Proporciona la referencia: ${reference}`,
        'Conserva tu comprobante.',
        'Al validar tu depósito te enviaremos tus credenciales por correo.',
      ],
    },
  });
});

// POST /api/tickets/manual — registro manual del admin (WhatsApp/Messenger).
// Genera credenciales de inmediato (el admin ya validó el pago) y envía email.
router.post('/manual', adminAuth, async (req, res) => {
  const { name, email, gameId, quantity } = req.body || {};
  try {
    const { game, credentials } = registerBoletos({
      name: (name || '').trim(),
      email: (email || '').trim(),
      gameId,
      quantity: Math.floor(Number(quantity)) || 1,
      method: 'manual',
    });

    const emailResult = await sendCredentialsEmail(email, name, game.title, credentials);
    res.status(201).json({ credentials, game, emailSent: emailResult.sent });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

module.exports = router;
