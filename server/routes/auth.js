const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db/database');
const { auth, signToken } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/login — valida usuario + password, devuelve JWT + datos (sin password)
router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Usuario y contraseña son requeridos' });
  }

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username.trim());
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Credenciales incorrectas' });
  }

  const token = signToken({ id: user.id, username: user.username, game_id: user.game_id });
  const { password: _pw, ...safeUser } = user;
  res.json({ token, user: safeUser });
});

// GET /api/auth/me — datos del usuario autenticado (sin password)
router.get('/me', auth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
  const { password: _pw, ...safeUser } = user;
  res.json({ user: safeUser });
});

module.exports = router;
