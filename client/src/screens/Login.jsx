import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

export default function Login() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/api/auth/login', { username: username.trim(), password });
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      navigate('/lobby');
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 420 }}>
      <h1>Ingresar con tu boleto</h1>
      <p className="subtitle">Usa el usuario y contraseña que recibiste por correo.</p>

      <form className="card" onSubmit={submit}>
        {error && <div className="error" style={{ marginBottom: 12 }}>{error}</div>}
        <div className="field">
          <label>Usuario</label>
          <input
            className="mono"
            placeholder="BIRD-XXXX0"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoCapitalize="characters"
          />
        </div>
        <div className="field">
          <label>Contraseña</label>
          <input
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <button className="btn block" disabled={loading}>
          {loading ? 'Verificando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
