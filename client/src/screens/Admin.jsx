import React, { useEffect, useState, useCallback } from 'react';
import api from '../api';

function CredList({ creds }) {
  if (!creds || !creds.length) return null;
  return (
    <div style={{ marginTop: 12 }}>
      <div className="muted" style={{ fontSize: 13, marginBottom: 4 }}>Credenciales generadas (cópialas/compártelas):</div>
      {creds.map((c, i) => (
        <div className="cred" key={i}>
          <span>Boleto {c.boleto_number}</span>
          <span className="mono u">{c.username}</span>
          <span className="mono p">{c.password}</span>
        </div>
      ))}
    </div>
  );
}

export default function Admin() {
  const [authed, setAuthed] = useState(!!localStorage.getItem('adminKey'));
  const [keyInput, setKeyInput] = useState('');
  const [keyError, setKeyError] = useState('');
  const [tab, setTab] = useState('torneos');

  const [stats, setStats] = useState(null);
  const [games, setGames] = useState([]);
  const [users, setUsers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [s, g, u, o] = await Promise.all([
        api.get('/api/admin/stats'),
        api.get('/api/games'),
        api.get('/api/admin/users'),
        api.get('/api/admin/orders?status=pending'),
      ]);
      setStats(s.data.stats);
      setGames(g.data.games);
      setUsers(u.data.users);
      setOrders(o.data.orders);
    } catch (err) {
      if (err.response?.status === 403) {
        localStorage.removeItem('adminKey');
        setAuthed(false);
        setKeyError('Clave de administrador incorrecta.');
      } else {
        setError('No se pudieron cargar los datos.');
      }
    }
  }, []);

  useEffect(() => { if (authed) loadAll(); }, [authed, loadAll]);

  const submitKey = (e) => {
    e.preventDefault();
    localStorage.setItem('adminKey', keyInput.trim());
    setKeyError('');
    setAuthed(true);
  };

  if (!authed) {
    return (
      <div className="container" style={{ maxWidth: 400 }}>
        <h1>Panel de administración</h1>
        <form className="card" onSubmit={submitKey}>
          {keyError && <div className="error" style={{ marginBottom: 12 }}>{keyError}</div>}
          <div className="field">
            <label>Clave de administrador</label>
            <input type="password" value={keyInput} onChange={(e) => setKeyInput(e.target.value)} placeholder="x-admin-key" />
          </div>
          <button className="btn block">Entrar</button>
          <p className="muted" style={{ fontSize: 12, marginTop: 10 }}>Por defecto en dev: <span className="mono">admin_juegaygana_2025</span></p>
        </form>
      </div>
    );
  }

  const TABS = [
    ['torneos', 'Torneos'],
    ['participantes', 'Participantes'],
    ['crear', 'Crear torneo'],
    ['manual', 'Registro manual'],
    ['oxxo', `Depósitos OXXO${orders.length ? ` (${orders.length})` : ''}`],
  ];

  return (
    <div className="container">
      <div className="spread">
        <h1>Panel de administración</h1>
        <button className="btn ghost sm" onClick={() => { localStorage.removeItem('adminKey'); setAuthed(false); }}>Salir</button>
      </div>

      {stats && (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px,1fr))', marginBottom: 18 }}>
          <Stat label="Ingresos" value={`$${stats.revenue.toLocaleString()}`} gold />
          <Stat label="Participantes" value={stats.participants} />
          <Stat label="Torneos en vivo" value={stats.liveTournaments} />
          <Stat label="Torneos abiertos" value={stats.openTournaments} />
          <Stat label="Depósitos pendientes" value={stats.pendingOrders} />
        </div>
      )}

      {error && <div className="error" style={{ marginBottom: 14 }}>{error}</div>}

      <div className="tabs">
        {TABS.map(([k, label]) => (
          <div key={k} className={`tab ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>{label}</div>
        ))}
      </div>

      {tab === 'torneos' && <TorneosTab games={games} reload={loadAll} />}
      {tab === 'participantes' && <ParticipantesTab users={users} />}
      {tab === 'crear' && <CrearTab reload={loadAll} />}
      {tab === 'manual' && <ManualTab games={games} reload={loadAll} />}
      {tab === 'oxxo' && <OxxoTab orders={orders} reload={loadAll} />}
    </div>
  );
}

function Stat({ label, value, gold }) {
  return (
    <div className="card">
      <div className="muted" style={{ fontSize: 13 }}>{label}</div>
      <div className={`big-number ${gold ? 'gold' : ''}`}>{value}</div>
    </div>
  );
}

function TorneosTab({ games, reload }) {
  const [busy, setBusy] = useState('');
  const act = async (id, action) => {
    setBusy(id + action);
    try { await api.patch(`/api/games/${id}/${action}`); await reload(); }
    catch (err) { alert(err.response?.data?.error || 'Error'); }
    finally { setBusy(''); }
  };
  return (
    <div className="card" style={{ overflowX: 'auto' }}>
      <table>
        <thead><tr><th>Torneo</th><th>Estado</th><th>Lugares</th><th>Premio</th><th>Ganador</th><th>Acciones</th></tr></thead>
        <tbody>
          {games.map((g) => (
            <tr key={g.id}>
              <td>{g.title}</td>
              <td><span className={`badge ${g.status}`}>{({ open: 'Abierto', full: 'Lleno', live: 'En vivo', closed: 'Cerrado' })[g.status] || g.status}</span></td>
              <td>{g.filled_spots}/{g.total_spots}</td>
              <td className="gold">${g.prize}</td>
              <td className="mono">{g.winner_username || '—'}</td>
              <td>
                <div className="row" style={{ gap: 6 }}>
                  {g.status !== 'closed' && (
                    <button className="btn sm" disabled={g.status === 'live' || busy === g.id + 'activate'} onClick={() => act(g.id, 'activate')}>Activar</button>
                  )}
                  {g.status !== 'closed' && (
                    <button className="btn sm danger" disabled={busy === g.id + 'close'} onClick={() => act(g.id, 'close')}>Cerrar</button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ParticipantesTab({ users }) {
  return (
    <div className="card" style={{ overflowX: 'auto' }}>
      <table>
        <thead><tr><th>Usuario</th><th>Nombre</th><th>Correo</th><th>Torneo</th><th>Vía</th><th>Puntaje</th><th>Jugó</th></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td className="mono u">{u.username}</td>
              <td>{u.name}</td>
              <td className="muted">{u.email}</td>
              <td>{u.game_title}</td>
              <td><span className="badge open">{u.registered_via}</span></td>
              <td className="gold">{u.score}</td>
              <td>{u.has_played ? '✅' : '—'}</td>
            </tr>
          ))}
          {users.length === 0 && <tr><td colSpan="7" className="muted">Sin participantes aún.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function CrearTab({ reload }) {
  const [title, setTitle] = useState('Flappy Bird — Nuevo Torneo');
  const [prize, setPrize] = useState(1000);
  const [entry, setEntry] = useState(50);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const spots = entry > 0 ? Math.ceil((prize * 3) / entry) : 0;

  const create = async (e) => {
    e.preventDefault();
    setErr(''); setMsg('');
    try {
      await api.post('/api/games', { title, prize: Number(prize), entry_price: Number(entry) });
      setMsg('Torneo creado.');
      await reload();
    } catch (error) { setErr(error.response?.data?.error || 'Error al crear el torneo.'); }
  };

  return (
    <form className="card" style={{ maxWidth: 460 }} onSubmit={create}>
      <h2>Crear torneo</h2>
      {err && <div className="error" style={{ marginBottom: 12 }}>{err}</div>}
      {msg && <div className="notice" style={{ marginBottom: 12 }}>{msg}</div>}
      <div className="field"><label>Título</label><input value={title} onChange={(e) => setTitle(e.target.value)} /></div>
      <div className="field"><label>Premio ($)</label><input type="number" value={prize} onChange={(e) => setPrize(e.target.value)} /></div>
      <div className="field"><label>Precio de entrada ($)</label><input type="number" value={entry} onChange={(e) => setEntry(e.target.value)} /></div>
      <div className="notice" style={{ marginBottom: 14 }}>
        Lugares calculados automáticamente: <b className="gold">{spots}</b>
        <div className="muted" style={{ fontSize: 12 }}>= ceil(premio × 3 / entrada) → asegura 3x bruto</div>
      </div>
      <button className="btn block">Crear torneo</button>
    </form>
  );
}

function ManualTab({ games, reload }) {
  const openGames = games.filter((g) => g.status === 'open');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [gameId, setGameId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [creds, setCreds] = useState(null);
  const [info, setInfo] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setInfo(''); setCreds(null); setBusy(true);
    try {
      const res = await api.post('/api/tickets/manual', { name, email, gameId, quantity: Number(quantity) });
      setCreds(res.data.credentials);
      setInfo(res.data.emailSent ? 'Credenciales generadas y enviadas por correo.' : 'Credenciales generadas (el envío de correo falló — compártelas manualmente).');
      setName(''); setEmail('');
      await reload();
    } catch (error) { setErr(error.response?.data?.error || 'Error en el registro manual.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="card" style={{ maxWidth: 480 }}>
      <h2>Registro manual (WhatsApp / Messenger)</h2>
      <p className="muted" style={{ fontSize: 13 }}>Usa esto cuando ya confirmaste el pago por otro medio. Genera credenciales de inmediato.</p>
      {err && <div className="error" style={{ marginBottom: 12 }}>{err}</div>}
      {info && <div className="notice" style={{ marginBottom: 12 }}>{info}</div>}
      <form onSubmit={submit}>
        <div className="field"><label>Nombre</label><input value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="field"><label>Correo</label><input value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="field">
          <label>Torneo</label>
          <select value={gameId} onChange={(e) => setGameId(e.target.value)}>
            <option value="">Elige un torneo abierto</option>
            {openGames.map((g) => <option key={g.id} value={g.id}>{g.title} ({g.total_spots - g.filled_spots} libres)</option>)}
          </select>
        </div>
        <div className="field"><label>Cantidad de boletos</label><input type="number" min="1" value={quantity} onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))} /></div>
        <button className="btn block" disabled={busy}>{busy ? 'Generando…' : 'Generar credenciales'}</button>
      </form>
      <CredList creds={creds} />
    </div>
  );
}

function OxxoTab({ orders, reload }) {
  const [creds, setCreds] = useState(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');

  const confirm = async (id) => {
    setBusy(id); setErr(''); setCreds(null);
    try {
      const res = await api.post(`/api/admin/orders/${id}/confirm`);
      setCreds(res.data.credentials);
      await reload();
    } catch (error) { setErr(error.response?.data?.error || 'Error al confirmar.'); }
    finally { setBusy(''); }
  };
  const reject = async (id) => {
    if (!window.confirm('¿Rechazar esta reserva?')) return;
    setBusy(id); setErr('');
    try { await api.post(`/api/admin/orders/${id}/reject`); await reload(); }
    catch (error) { setErr(error.response?.data?.error || 'Error al rechazar.'); }
    finally { setBusy(''); }
  };

  return (
    <div className="card" style={{ overflowX: 'auto' }}>
      <h2>Depósitos OXXO pendientes</h2>
      <p className="muted" style={{ fontSize: 13 }}>Al confirmar, se generan las credenciales y se envían por correo.</p>
      {err && <div className="error" style={{ marginBottom: 12 }}>{err}</div>}
      <table>
        <thead><tr><th>Referencia</th><th>Cliente</th><th>Torneo</th><th>Boletos</th><th>Monto</th><th>Acciones</th></tr></thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td className="mono u">{o.reference}</td>
              <td>{o.name}<div className="muted" style={{ fontSize: 12 }}>{o.email}</div></td>
              <td>{o.game_title}</td>
              <td>{o.quantity}</td>
              <td className="gold">${o.amount}</td>
              <td>
                <div className="row" style={{ gap: 6 }}>
                  <button className="btn sm gold" disabled={busy === o.id} onClick={() => confirm(o.id)}>Confirmar</button>
                  <button className="btn sm danger" disabled={busy === o.id} onClick={() => reject(o.id)}>Rechazar</button>
                </div>
              </td>
            </tr>
          ))}
          {orders.length === 0 && <tr><td colSpan="6" className="muted">No hay depósitos pendientes.</td></tr>}
        </tbody>
      </table>
      <CredList creds={creds} />
    </div>
  );
}
