import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import GameCard from '../components/GameCard';

export default function Home() {
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/api/games')
      .then((res) => setGames(res.data.games))
      .catch(() => setError('No se pudieron cargar los torneos. ¿El servidor está encendido?'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container">
      <div className="spread" style={{ marginBottom: 18 }}>
        <div>
          <h1>Torneos de Flappy Bird 🐦</h1>
          <p className="subtitle">Compra tu boleto, consigue el mayor puntaje y gana en efectivo.</p>
        </div>
        <Link to="/buy" className="btn gold">Comprar boleto</Link>
      </div>

      {error && <div className="error">{error}</div>}
      {loading && <p className="muted">Cargando torneos…</p>}

      <div className="grid">
        {games.map((g) => <GameCard key={g.id} game={g} />)}
      </div>

      {!loading && games.length === 0 && !error && (
        <p className="muted">Aún no hay torneos. Vuelve pronto.</p>
      )}
    </div>
  );
}
