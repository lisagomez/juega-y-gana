import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../api';

function useCountdown(endDate) {
  const [left, setLeft] = useState('');
  useEffect(() => {
    if (!endDate) return;
    const end = new Date(endDate.replace(' ', 'T') + 'Z').getTime();
    const tick = () => {
      const diff = end - Date.now();
      if (diff <= 0) { setLeft('00:00:00'); return; }
      const h = Math.floor(diff / 3.6e6);
      const m = Math.floor((diff % 3.6e6) / 6e4);
      const s = Math.floor((diff % 6e4) / 1000);
      setLeft(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endDate]);
  return left;
}

export default function Lobby() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [game, setGame] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const me = await api.get('/api/auth/me');
      setUser(me.data.user);
      const g = await api.get(`/api/games/${me.data.user.game_id}`);
      setGame(g.data.game);
      const lb = await api.get(`/api/scores/${me.data.user.game_id}`);
      setLeaderboard(lb.data.leaderboard);
    } catch (err) {
      if (err.response?.status === 401) {
        navigate('/login');
      } else {
        setError('No se pudo cargar tu lobby.');
      }
    }
  }, [navigate]);

  useEffect(() => {
    if (!localStorage.getItem('token')) { navigate('/login'); return; }
    load();
    const id = setInterval(load, 10000); // refresca leaderboard / estado
    return () => clearInterval(id);
  }, [load, navigate]);

  const countdown = useCountdown(game?.status === 'live' ? game?.end_date : null);
  const startCountdown = useCountdown(game?.status === 'full' ? game?.start_date : null);
  const STATUS_LABEL = { open: 'Abierto', full: 'Lleno', live: 'En vivo', closed: 'Cerrado' };

  if (error) return <div className="container"><div className="error">{error}</div></div>;
  if (!user || !game) return <div className="container"><p className="muted">Cargando…</p></div>;

  const pct = Math.min(100, Math.round((game.filled_spots / game.total_spots) * 100));

  return (
    <div className="container" style={{ maxWidth: 760 }}>
      <h1>Tu lobby</h1>
      <p className="subtitle">{game.title}</p>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="spread">
          <div>
            <div className="muted" style={{ fontSize: 13 }}>Tu boleto</div>
            <div className="mono" style={{ fontSize: 18 }}>
              <span className="gold">{user.username}</span> · boleto #{user.boleto_number}
            </div>
          </div>
          <span className={`badge ${game.status}`}>{STATUS_LABEL[game.status] || game.status}</span>
        </div>
      </div>

      {/* Estado del torneo */}
      {game.status === 'open' && (
        <div className="card" style={{ marginBottom: 18 }}>
          <h2>Esperando que se llene</h2>
          <div className="progress"><div style={{ width: `${pct}%` }} /></div>
          <p className="meta muted" style={{ marginTop: 8 }}>
            {game.filled_spots}/{game.total_spots} lugares. El torneo inicia 48 hrs después de llenarse.
          </p>
        </div>
      )}

      {game.status === 'full' && (
        <div className="card" style={{ marginBottom: 18 }}>
          <h2>¡Cupo lleno! 🎉</h2>
          <p className="muted" style={{ marginTop: 0 }}>El torneo inicia automáticamente en:</p>
          <div className="countdown">{startCountdown}</div>
          <p className="muted" style={{ fontSize: 13 }}>
            Cuando arranque tendrás 48 hrs para jugar tu <b>única</b> oportunidad. Vuelve aquí o revisa tu correo.
          </p>
        </div>
      )}

      {game.status === 'live' && (
        <div className="card" style={{ marginBottom: 18 }}>
          <div className="spread">
            <div>
              <h2 style={{ marginBottom: 4 }}>¡Torneo en vivo!</h2>
              <p className="muted" style={{ margin: 0 }}>Tiempo restante para jugar:</p>
              <div className="countdown">{countdown}</div>
            </div>
            <div className="center">
              {user.has_played ? (
                <div>
                  <div className="muted">Tu puntaje</div>
                  <div className="big-number gold">{user.score}</div>
                  <div className="muted" style={{ fontSize: 12 }}>Ya jugaste tu única oportunidad</div>
                </div>
              ) : (
                <Link to="/game" className="btn gold" style={{ fontSize: 16, padding: '14px 24px' }}>
                  ▶ JUGAR AHORA
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {game.status === 'closed' && (
        <div className="card" style={{ marginBottom: 18 }}>
          <h2>Torneo cerrado</h2>
          <p>Ganador: <b className="gold">{game.winner_username || '—'}</b></p>
          {game.winner_username === user.username && (
            <div className="notice">🏆 ¡Felicidades! Ganaste este torneo.</div>
          )}
        </div>
      )}

      {/* Leaderboard */}
      <div className="card">
        <h2>Tabla de posiciones</h2>
        {leaderboard.length === 0 ? (
          <p className="muted">Aún nadie ha jugado.</p>
        ) : (
          <table>
            <thead><tr><th>#</th><th>Jugador</th><th>Puntaje</th></tr></thead>
            <tbody>
              {leaderboard.map((p, i) => (
                <tr key={p.username} style={p.username === user.username ? { background: 'rgba(124,108,248,.1)' } : {}}>
                  <td>{i === 0 ? '🏆' : i + 1}</td>
                  <td className="mono">{p.username}{p.username === user.username ? ' (tú)' : ''}</td>
                  <td className="gold"><b>{p.score}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
