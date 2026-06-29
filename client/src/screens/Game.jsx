import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../api';
import FlappyBird from '../components/FlappyBird';

export default function Game() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [game, setGame] = useState(null);
  const [saved, setSaved] = useState(null); // puntaje guardado
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState('');

  useEffect(() => {
    if (!localStorage.getItem('token')) { navigate('/login'); return; }
    (async () => {
      try {
        const me = await api.get('/api/auth/me');
        setUser(me.data.user);
        const g = await api.get(`/api/games/${me.data.user.game_id}`);
        setGame(g.data.game);
        if (me.data.user.has_played) setSaved(me.data.user.score);
      } catch (err) {
        if (err.response?.status === 401) navigate('/login');
        else setError('No se pudo cargar el juego.');
      }
    })();
  }, [navigate]);

  // Timer de 48 hrs visible
  useEffect(() => {
    if (game?.status !== 'live' || !game?.end_date) return;
    const end = new Date(game.end_date.replace(' ', 'T') + 'Z').getTime();
    const tick = () => {
      const diff = Math.max(0, end - Date.now());
      const h = Math.floor(diff / 3.6e6);
      const m = Math.floor((diff % 3.6e6) / 6e4);
      const s = Math.floor((diff % 6e4) / 1000);
      setCountdown(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [game]);

  const handleGameOver = useCallback(async (score) => {
    setSaving(true);
    try {
      const res = await api.post('/api/scores', { score });
      setSaved(res.data.score);
    } catch (err) {
      // 409 => ya había jugado; mostramos su puntaje previo
      setSaved(err.response?.data?.score ?? score);
      if (err.response?.status !== 409) {
        setError(err.response?.data?.error || 'No se pudo guardar el puntaje.');
      }
    } finally {
      setSaving(false);
    }
  }, []);

  if (error) return <div className="container"><div className="error">{error}</div></div>;
  if (!user || !game) return <div className="container"><p className="muted">Cargando…</p></div>;

  const alreadyPlayed = user.has_played === 1;
  const notLive = game.status !== 'live';

  return (
    <div className="container" style={{ maxWidth: 520 }}>
      <div className="spread" style={{ marginBottom: 14 }}>
        <div>
          <h1 style={{ marginBottom: 2 }}>Flappy Bird</h1>
          <p className="subtitle" style={{ margin: 0 }}>{game.title}</p>
        </div>
        {game.status === 'live' && (
          <div className="center">
            <div className="muted" style={{ fontSize: 12 }}>Cierra en</div>
            <div className="countdown" style={{ fontSize: 20 }}>{countdown}</div>
          </div>
        )}
      </div>

      {notLive ? (
        <div className="card center">
          <p>Este torneo no está en vivo. No puedes jugar todavía.</p>
          <Link to="/lobby" className="btn">Volver al lobby</Link>
        </div>
      ) : saved !== null ? (
        <div className="card center stack">
          <div style={{ fontSize: 40 }}>✅</div>
          <h2 style={{ margin: 0 }}>Puntaje guardado</h2>
          <div className="big-number gold">{saved}</div>
          <p className="muted">Tuviste una sola oportunidad y ya la usaste. ¡Suerte!</p>
          <Link to="/lobby" className="btn">Ver tabla de posiciones</Link>
        </div>
      ) : (
        <div className="stack" style={{ alignItems: 'center' }}>
          <FlappyBird onGameOver={handleGameOver} disabled={alreadyPlayed} />
          {saving && <p className="muted">Guardando puntaje…</p>}
          <p className="muted center" style={{ fontSize: 13 }}>
            ⚠️ Una sola vida. Al morir, tu puntaje se guarda automáticamente y no podrás jugar de nuevo.
          </p>
        </div>
      )}
    </div>
  );
}
