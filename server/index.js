require('dotenv').config();
const express = require('express');
const cors = require('cors');

// Inicializa la base de datos (crea tablas + seed si está vacía)
require('./db/database');

const app = express();

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000' }));
app.use(express.json());

// Rutas
app.use('/api/auth', require('./routes/auth'));
app.use('/api/games', require('./routes/games'));
app.use('/api/tickets', require('./routes/tickets'));
app.use('/api/scores', require('./routes/scores'));
app.use('/api/admin', require('./routes/admin'));

// Healthcheck
app.get('/api/health', (req, res) => res.json({ ok: true, service: 'juega-y-gana-api' }));

// 404
app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

// Manejo de errores
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Error interno del servidor' });
});

// Ciclo de vida automático de torneos: full -> live (a las 48 hrs de llenarse)
// y live -> closed (a las 48 hrs de juego). Se revisa cada 30 s y al arrancar.
const { advanceTournaments } = require('./utils/tournamentLifecycle');
advanceTournaments();
setInterval(advanceTournaments, 30 * 1000);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`🚀 API de Juega y Gana escuchando en http://localhost:${PORT}`);
});
