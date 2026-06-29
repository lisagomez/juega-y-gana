const crypto = require('crypto');
const db = require('../db/database');
const { generateCredentials } = require('./credentials');
const { markFullIfNeeded } = require('./tournamentLifecycle');

// Genera `quantity` boletos (usuario+password únicos) para un torneo,
// crea las transacciones y aumenta filled_spots. Operación atómica.
// Devuelve la lista de credenciales en texto plano para mostrar/enviar.
//
// NUNCA elimina datos; sólo inserta.
function registerBoletos({ name, email, gameId, quantity, method, reference = null, orderId = null }) {
  const qty = Math.floor(Number(quantity));
  if (!name || !email || !gameId || !qty || qty < 1) {
    throw Object.assign(new Error('Datos de registro incompletos'), { status: 400 });
  }

  const run = db.transaction(() => {
    const game = db.prepare('SELECT * FROM games WHERE id = ?').get(gameId);
    if (!game) throw Object.assign(new Error('Torneo no encontrado'), { status: 404 });
    if (game.status === 'closed') {
      throw Object.assign(new Error('El torneo ya está cerrado'), { status: 400 });
    }
    const remaining = game.total_spots - game.filled_spots;
    if (qty > remaining) {
      throw Object.assign(new Error(`Sólo quedan ${remaining} lugares disponibles`), { status: 400 });
    }

    const insertUser = db.prepare(`
      INSERT INTO users (id, username, password, name, email, game_id, boleto_number, registered_via)
      VALUES (@id, @username, @password, @name, @email, @game_id, @boleto_number, @registered_via)
    `);
    const insertTx = db.prepare(`
      INSERT INTO transactions (id, user_id, game_id, amount, status, method, reference, order_id)
      VALUES (@id, @user_id, @game_id, @amount, 'confirmed', @method, @reference, @order_id)
    `);

    const credentials = [];
    for (let i = 0; i < qty; i++) {
      const { username, password, hash } = generateCredentials();
      const userId = crypto.randomUUID();
      const boletoNumber = game.filled_spots + 1 + i;
      insertUser.run({
        id: userId,
        username,
        password: hash,
        name,
        email,
        game_id: gameId,
        boleto_number: boletoNumber,
        registered_via: method === 'manual' ? 'manual' : 'platform',
      });
      insertTx.run({
        id: crypto.randomUUID(),
        user_id: userId,
        game_id: gameId,
        amount: game.entry_price,
        method,
        reference,
        order_id: orderId,
      });
      credentials.push({ username, password, boleto_number: boletoNumber });
    }

    db.prepare('UPDATE games SET filled_spots = filled_spots + ? WHERE id = ?').run(qty, gameId);

    // Si con estos boletos se llenó el torneo, se marca 'full' y se programa
    // el inicio automático (48 hrs) y el cierre (96 hrs).
    markFullIfNeeded(gameId);

    return { game: db.prepare('SELECT * FROM games WHERE id = ?').get(gameId), credentials };
  });

  return run();
}

module.exports = { registerBoletos };
