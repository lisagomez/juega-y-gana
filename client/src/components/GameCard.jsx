import React from 'react';
import { Link } from 'react-router-dom';

const STATUS_LABEL = { open: 'Abierto', full: 'Lleno', live: 'En vivo', closed: 'Cerrado' };

function formatDate(sql) {
  if (!sql) return '';
  const d = new Date(sql.replace(' ', 'T') + 'Z');
  return d.toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function GameCard({ game }) {
  const pct = Math.min(100, Math.round((game.filled_spots / game.total_spots) * 100));
  const remaining = game.total_spots - game.filled_spots;

  return (
    <div className="card gamecard">
      <div className="spread">
        <span className="emoji">🐦</span>
        <span className={`badge ${game.status}`}>{STATUS_LABEL[game.status] || game.status}</span>
      </div>

      <div>
        <div className="muted" style={{ fontSize: 13 }}>{game.title}</div>
        <div className="prize">${game.prize.toLocaleString()} <span className="muted" style={{ fontSize: 13 }}>de premio</span></div>
      </div>

      <div className="meta">Entrada: <b className="gold">${game.entry_price}</b> · {game.total_spots} lugares</div>

      <div>
        <div className="progress"><div style={{ width: `${pct}%` }} /></div>
        <div className="meta" style={{ marginTop: 6 }}>
          {game.filled_spots}/{game.total_spots} lugares ({game.status === 'open' ? `${remaining} disponibles` : `${pct}%`})
        </div>
      </div>

      {game.status === 'closed' ? (
        <div className="winner">🏆 Ganador: {game.winner_username || '—'}</div>
      ) : game.status === 'live' ? (
        <div className="row">
          <Link to="/login" className="btn ghost block">Tengo boleto → ingresar</Link>
        </div>
      ) : game.status === 'full' ? (
        <div className="stack">
          <div className="meta gold">🔒 Cupo lleno · inicia {formatDate(game.start_date)}</div>
          <Link to="/login" className="btn ghost block">Tengo boleto → ingresar</Link>
        </div>
      ) : (
        <div className="row" style={{ gap: 8 }}>
          <Link to={`/buy?game=${game.id}`} className="btn" style={{ flex: 1 }}>Comprar boleto</Link>
          <Link to="/login" className="btn ghost" style={{ flex: 1 }}>Tengo boleto</Link>
        </div>
      )}
    </div>
  );
}
