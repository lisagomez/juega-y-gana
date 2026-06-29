import React from 'react';
import { BrowserRouter, Routes, Route, Link, useNavigate } from 'react-router-dom';
import Home from './screens/Home';
import Login from './screens/Login';
import Lobby from './screens/Lobby';
import Game from './screens/Game';
import BuyTicket from './screens/BuyTicket';
import Admin from './screens/Admin';

function Nav() {
  const navigate = useNavigate();
  const loggedIn = !!localStorage.getItem('token');

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/');
  };

  return (
    <nav className="nav">
      <Link to="/" className="brand">🐦 Juega y <span>Gana</span></Link>
      <div className="links">
        <Link to="/">Torneos</Link>
        <Link to="/buy">Comprar</Link>
        {loggedIn ? (
          <>
            <Link to="/lobby">Mi lobby</Link>
            <button className="btn ghost sm" onClick={logout}>Salir</button>
          </>
        ) : (
          <Link to="/login">Ingresar</Link>
        )}
        <Link to="/admin">Admin</Link>
      </div>
    </nav>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Nav />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/lobby" element={<Lobby />} />
        <Route path="/game" element={<Game />} />
        <Route path="/buy" element={<BuyTicket />} />
        <Route path="/admin" element={<Admin />} />
      </Routes>
    </BrowserRouter>
  );
}
