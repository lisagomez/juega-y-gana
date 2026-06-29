const Database = require('better-sqlite3');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const db = new Database(path.join(__dirname, 'juega_y_gana.db'));

// Habilitar WAL para mejor rendimiento
db.pragma('journal_mode = WAL');

// Crear tablas (si no existen — NUNCA se eliminan datos)
db.exec(`
  CREATE TABLE IF NOT EXISTS games (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    prize REAL NOT NULL,
    entry_price REAL NOT NULL,
    total_spots INTEGER NOT NULL,
    filled_spots INTEGER DEFAULT 0,
    status TEXT DEFAULT 'open',
    start_date TEXT,
    end_date TEXT,
    winner_username TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    game_id TEXT NOT NULL,
    boleto_number INTEGER NOT NULL,
    score INTEGER DEFAULT 0,
    has_played INTEGER DEFAULT 0,
    registered_via TEXT DEFAULT 'platform',
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (game_id) REFERENCES games(id)
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    game_id TEXT NOT NULL,
    amount REAL NOT NULL,
    status TEXT DEFAULT 'pending',
    method TEXT DEFAULT 'oxxo',
    reference TEXT,
    order_id TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (game_id) REFERENCES games(id)
  );

  CREATE TABLE IF NOT EXISTS scores (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    game_id TEXT NOT NULL,
    score INTEGER NOT NULL,
    played_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (game_id) REFERENCES games(id)
  );

  -- Reservas pendientes de pago por depósito OXXO.
  -- El usuario reserva, deposita en OXXO y el admin confirma => se generan credenciales.
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    game_id TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    amount REAL NOT NULL,
    reference TEXT NOT NULL,
    status TEXT DEFAULT 'pending',   -- pending | confirmed | rejected
    method TEXT DEFAULT 'oxxo',
    created_at TEXT DEFAULT (datetime('now')),
    confirmed_at TEXT,
    FOREIGN KEY (game_id) REFERENCES games(id)
  );
`);

// ----------------------------------------------------------------------------
// Datos de prueba (seed) — sólo si la tabla games está vacía.
// NUNCA se eliminan registros; este bloque sólo inserta la primera vez.
// ----------------------------------------------------------------------------
const gameCount = db.prepare('SELECT COUNT(*) AS c FROM games').get().c;

if (gameCount === 0) {
  const now = new Date();
  const iso = (d) => d.toISOString().slice(0, 19).replace('T', ' ');
  const plusHours = (h) => iso(new Date(now.getTime() + h * 3600 * 1000));
  const minusHours = (h) => iso(new Date(now.getTime() - h * 3600 * 1000));

  const insertGame = db.prepare(`
    INSERT INTO games (id, title, prize, entry_price, total_spots, filled_spots, status, start_date, end_date, winner_username)
    VALUES (@id, @title, @prize, @entry_price, @total_spots, @filled_spots, @status, @start_date, @end_date, @winner_username)
  `);
  const insertUser = db.prepare(`
    INSERT INTO users (id, username, password, name, email, game_id, boleto_number, score, has_played, registered_via)
    VALUES (@id, @username, @password, @name, @email, @game_id, @boleto_number, @score, @has_played, @registered_via)
  `);
  const insertScore = db.prepare(`
    INSERT INTO scores (id, user_id, game_id, score) VALUES (@id, @user_id, @game_id, @score)
  `);

  // Contraseña común para los usuarios de demo (texto plano: "demo1234")
  const demoHash = bcrypt.hashSync('demo1234', 10);

  // 1) Torneo ABIERTO — 60 lugares, 48 llenos
  const openGame = {
    id: crypto.randomUUID(),
    title: 'Flappy Bird — Torneo Relámpago',
    prize: 1000, entry_price: 50, total_spots: 60, filled_spots: 48,
    status: 'open', start_date: null, end_date: null, winner_username: null,
  };
  insertGame.run(openGame);

  // 2) Torneo EN VIVO — lleno, en curso (termina en ~30 hrs)
  const liveGame = {
    id: crypto.randomUUID(),
    title: 'Flappy Bird — Copa Nocturna',
    prize: 1000, entry_price: 50, total_spots: 60, filled_spots: 60,
    status: 'live', start_date: minusHours(18), end_date: plusHours(30), winner_username: null,
  };
  insertGame.run(liveGame);

  // 3) Torneo CERRADO — con ganador
  const closedGame = {
    id: crypto.randomUUID(),
    title: 'Flappy Bird — Torneo Inaugural',
    prize: 1000, entry_price: 50, total_spots: 60, filled_spots: 60,
    status: 'closed', start_date: minusHours(120), end_date: minusHours(72), winner_username: null,
  };
  insertGame.run(closedGame);

  // Jugadores demo del torneo EN VIVO (con puntaje => leaderboard)
  const livePlayers = [
    { name: 'Carlos Méndez', score: 142, played: 1 },
    { name: 'Ana Torres', score: 98, played: 1 },
    { name: 'Luis Ramírez', score: 76, played: 1 },
    { name: 'María López', score: 0, played: 0 },
    { name: 'Jorge Díaz', score: 55, played: 1 },
    { name: 'Sofía Cruz', score: 0, played: 0 },
  ];
  let boleto = 1;
  livePlayers.forEach((p, i) => {
    const uid = crypto.randomUUID();
    const username = `BIRD-LV${String.fromCharCode(65 + i)}${(i % 9) + 1}`;
    insertUser.run({
      id: uid, username, password: demoHash, name: p.name,
      email: `demo${boleto}@juegaygana.test`, game_id: liveGame.id,
      boleto_number: boleto, score: p.score, has_played: p.played, registered_via: 'platform',
    });
    if (p.played) insertScore.run({ id: crypto.randomUUID(), user_id: uid, game_id: liveGame.id, score: p.score });
    boleto++;
  });

  // Jugadores demo del torneo CERRADO (todos jugaron) — se elige ganador
  const closedPlayers = [
    { name: 'Pedro Gómez', score: 210 },
    { name: 'Elena Ruiz', score: 187 },
    { name: 'Diego Flores', score: 165 },
    { name: 'Valeria Núñez', score: 120 },
  ];
  let topUsername = null;
  let topScore = -1;
  boleto = 1;
  closedPlayers.forEach((p, i) => {
    const uid = crypto.randomUUID();
    const username = `BIRD-CL${String.fromCharCode(65 + i)}${(i % 9) + 1}`;
    insertUser.run({
      id: uid, username, password: demoHash, name: p.name,
      email: `winner${boleto}@juegaygana.test`, game_id: closedGame.id,
      boleto_number: boleto, score: p.score, has_played: 1, registered_via: 'platform',
    });
    insertScore.run({ id: crypto.randomUUID(), user_id: uid, game_id: closedGame.id, score: p.score });
    if (p.score > topScore) { topScore = p.score; topUsername = username; }
    boleto++;
  });
  db.prepare('UPDATE games SET winner_username = ? WHERE id = ?').run(topUsername, closedGame.id);

  console.log('🌱 Seed completado: 3 torneos (abierto / en vivo / cerrado).');
  console.log('   Usuarios demo — contraseña: "demo1234"');
  console.log(`   Ganador torneo cerrado: ${topUsername} (${topScore} pts)`);
}

module.exports = db;
