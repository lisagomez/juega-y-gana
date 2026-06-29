import React, { useEffect, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import api from '../api';

export default function BuyTicket() {
  const query = new URLSearchParams(useLocation().search);
  const preselected = query.get('game');

  const [step, setStep] = useState(1);
  const [games, setGames] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [gameId, setGameId] = useState(preselected || '');
  const [quantity, setQuantity] = useState(1);

  const [payment, setPayment] = useState(null); // datos OXXO devueltos por reserve

  useEffect(() => {
    api.get('/api/games')
      .then((res) => {
        const open = res.data.games.filter((g) => g.status === 'open');
        setGames(open);
        if (!preselected && open[0]) setGameId(open[0].id);
      })
      .catch(() => setError('No se pudieron cargar los torneos.'));
  }, [preselected]);

  const game = games.find((g) => g.id === gameId);
  const total = game ? game.entry_price * quantity : 0;

  const next = () => setStep((s) => s + 1);
  const back = () => setStep((s) => s - 1);

  const validateStep1 = () => {
    if (!name.trim() || !email.trim()) { setError('Completa tu nombre y correo.'); return false; }
    if (!/^\S+@\S+\.\S+$/.test(email)) { setError('Correo inválido.'); return false; }
    setError(''); return true;
  };

  // Step 2 -> crea la reserva (orden OXXO pendiente) y avanza a las instrucciones
  const reserve = async () => {
    if (!gameId) { setError('Elige un torneo.'); return; }
    setError(''); setLoading(true);
    try {
      const res = await api.post('/api/tickets/reserve', { name, email, gameId, quantity: Number(quantity) });
      setPayment(res.data.payment);
      next();
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo crear la reserva.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 560 }}>
      <h1>Comprar boleto</h1>
      <p className="subtitle">Pago por depósito en OXXO. Tus credenciales llegan al validar el pago.</p>

      <div className="steps">
        {[1, 2, 3, 4].map((n) => <div key={n} className={`step ${step >= n ? 'done' : ''}`} />)}
      </div>

      {error && <div className="error" style={{ marginBottom: 14 }}>{error}</div>}

      {/* Paso 1: datos */}
      {step === 1 && (
        <div className="card">
          <h2>1. Tus datos</h2>
          <div className="field">
            <label>Nombre completo</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" />
          </div>
          <div className="field">
            <label>Correo electrónico</label>
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tucorreo@ejemplo.com" />
          </div>
          <p className="muted" style={{ fontSize: 13 }}>Enviaremos tus credenciales a este correo.</p>
          <button className="btn block" onClick={() => validateStep1() && next()}>Continuar</button>
        </div>
      )}

      {/* Paso 2: torneo + cantidad */}
      {step === 2 && (
        <div className="card">
          <h2>2. Torneo y boletos</h2>
          <div className="field">
            <label>Torneo</label>
            <select value={gameId} onChange={(e) => setGameId(e.target.value)}>
              <option value="">Elige un torneo</option>
              {games.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title} — premio ${g.prize} ({g.total_spots - g.filled_spots} lugares)
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Cantidad de boletos</label>
            <input type="number" min="1" max={game ? game.total_spots - game.filled_spots : 1}
              value={quantity} onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))} />
          </div>
          {game && (
            <div className="notice" style={{ marginBottom: 14 }}>
              Cada boleto = 1 usuario y contraseña únicos. Total: <b className="gold">${total} MXN</b> por {quantity} boleto(s).
            </div>
          )}
          <div className="row">
            <button className="btn ghost" onClick={back}>Atrás</button>
            <button className="btn" style={{ flex: 1 }} onClick={reserve} disabled={loading}>
              {loading ? 'Generando referencia…' : 'Continuar al pago'}
            </button>
          </div>
        </div>
      )}

      {/* Paso 3: instrucciones OXXO */}
      {step === 3 && payment && (
        <div className="card">
          <h2>3. Paga en OXXO 🏪</h2>
          <div className="stack">
            <div className="cred" style={{ flexDirection: 'column', gap: 6 }}>
              <div className="spread"><span className="muted">Monto a depositar</span><b className="gold">${payment.amount} MXN</b></div>
              <div className="spread"><span className="muted">Referencia</span><b className="mono u">{payment.reference}</b></div>
              <div className="spread"><span className="muted">Beneficiario</span><b>{payment.payee}</b></div>
              {payment.clabe && <div className="spread"><span className="muted">CLABE</span><b className="mono">{payment.clabe}</b></div>}
            </div>
            <ol className="muted" style={{ fontSize: 14, lineHeight: 1.7, paddingLeft: 18 }}>
              {payment.instructions.map((i, idx) => <li key={idx}>{i}</li>)}
            </ol>
          </div>
          <button className="btn block" onClick={next} style={{ marginTop: 8 }}>Ya hice mi depósito</button>
        </div>
      )}

      {/* Paso 4: confirmación */}
      {step === 4 && (
        <div className="card center stack">
          <div style={{ fontSize: 40 }}>📨</div>
          <h2 style={{ margin: 0 }}>¡Reserva registrada!</h2>
          <p className="muted">
            En cuanto validemos tu depósito en OXXO, generaremos tus credenciales y las enviaremos a
            <b> {email}</b>. Cada boleto tendrá su propio usuario y contraseña.
          </p>
          <Link to="/" className="btn">Volver a torneos</Link>
          <Link to="/login" className="muted">Ya tengo mis credenciales → ingresar</Link>
        </div>
      )}
    </div>
  );
}
