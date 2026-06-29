import React, { useEffect, useRef, useState } from 'react';

const W = 360;
const H = 520;
const GRAVITY = 0.45;
const FLAP = -7.6;
const PIPE_W = 62;
const GAP = 150;
const SPEED = 2.4;
const BIRD_X = 90;
const BIRD_R = 14;

// Flappy Bird en Canvas. Una sola vida.
// Props: onGameOver(score) — se llama una vez al morir. disabled(bool) — bloquea el juego.
export default function FlappyBird({ onGameOver, disabled = false }) {
  const canvasRef = useRef(null);
  const [phase, setPhase] = useState('ready'); // ready | playing | dead
  const [score, setScore] = useState(0);

  // Estado mutable del juego (en refs para no re-renderizar en cada frame)
  const state = useRef({
    y: H / 2,
    vy: 0,
    pipes: [],
    score: 0,
    frame: 0,
    phase: 'ready',
    raf: null,
    reported: false,
  });

  const flap = () => {
    if (disabled) return;
    const s = state.current;
    if (s.phase === 'dead') return;
    if (s.phase === 'ready') {
      s.phase = 'playing';
      setPhase('playing');
    }
    s.vy = FLAP;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const s = state.current;

    const spawnPipe = () => {
      const margin = 60;
      const top = margin + Math.random() * (H - GAP - margin * 2);
      s.pipes.push({ x: W, top, passed: false });
    };

    const reset = () => {
      s.y = H / 2; s.vy = 0; s.pipes = []; s.score = 0; s.frame = 0; s.reported = false;
    };
    reset();

    const die = () => {
      if (s.phase === 'dead') return;
      s.phase = 'dead';
      setPhase('dead');
      if (!s.reported) {
        s.reported = true;
        onGameOver && onGameOver(s.score);
      }
    };

    const update = () => {
      if (s.phase === 'playing') {
        s.frame++;
        s.vy += GRAVITY;
        s.y += s.vy;

        if (s.frame % 95 === 0) spawnPipe();
        if (s.frame === 1) spawnPipe();

        s.pipes.forEach((p) => { p.x -= SPEED; });
        s.pipes = s.pipes.filter((p) => p.x + PIPE_W > -10);

        // Score + colisiones
        for (const p of s.pipes) {
          if (!p.passed && p.x + PIPE_W < BIRD_X - BIRD_R) {
            p.passed = true;
            s.score++;
            setScore(s.score);
          }
          const inX = BIRD_X + BIRD_R > p.x && BIRD_X - BIRD_R < p.x + PIPE_W;
          const hit = s.y - BIRD_R < p.top || s.y + BIRD_R > p.top + GAP;
          if (inX && hit) die();
        }

        // Suelo / techo
        if (s.y + BIRD_R >= H || s.y - BIRD_R <= 0) die();
      }
      draw();
      s.raf = requestAnimationFrame(update);
    };

    const draw = () => {
      // Fondo
      ctx.fillStyle = '#4ec0ca';
      ctx.fillRect(0, 0, W, H);

      // Tuberías
      ctx.fillStyle = '#2ea44f';
      ctx.strokeStyle = '#1e7a37';
      ctx.lineWidth = 3;
      s.pipes.forEach((p) => {
        ctx.fillRect(p.x, 0, PIPE_W, p.top);
        ctx.strokeRect(p.x, 0, PIPE_W, p.top);
        ctx.fillRect(p.x, p.top + GAP, PIPE_W, H - p.top - GAP);
        ctx.strokeRect(p.x, p.top + GAP, PIPE_W, H - p.top - GAP);
      });

      // Suelo
      ctx.fillStyle = '#ded895';
      ctx.fillRect(0, H - 14, W, 14);

      // Pájaro
      ctx.save();
      ctx.translate(BIRD_X, s.y);
      const tilt = Math.max(-0.5, Math.min(1, s.vy / 12));
      ctx.rotate(tilt);
      ctx.fillStyle = '#FFD700';
      ctx.beginPath();
      ctx.arc(0, 0, BIRD_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a1400';
      ctx.beginPath();
      ctx.arc(6, -4, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8830c';
      ctx.fillRect(BIRD_R - 2, -2, 7, 4);
      ctx.restore();

      // Score
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.font = 'bold 36px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(s.score), W / 2, 60);
    };

    s.raf = requestAnimationFrame(update);

    const onKey = (e) => { if (e.code === 'Space') { e.preventDefault(); flap(); } };
    window.addEventListener('keydown', onKey);

    return () => {
      cancelAnimationFrame(s.raf);
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div style={{ position: 'relative', width: W, maxWidth: '100%' }}>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        onMouseDown={flap}
        onTouchStart={(e) => { e.preventDefault(); flap(); }}
        style={{ width: '100%', cursor: disabled ? 'not-allowed' : 'pointer', touchAction: 'none' }}
      />
      {phase === 'ready' && !disabled && (
        <Overlay>
          <div className="center">
            <div style={{ fontSize: 18, fontWeight: 700 }}>🐦 Toca o presiona ESPACIO para volar</div>
            <div className="muted" style={{ marginTop: 8 }}>Una sola vida. ¡Tu mejor puntaje cuenta!</div>
          </div>
        </Overlay>
      )}
      {phase === 'dead' && (
        <Overlay>
          <div className="center">
            <div style={{ fontSize: 22, fontWeight: 800 }}>💀 Fin del juego</div>
            <div className="countdown" style={{ marginTop: 10 }}>{score}</div>
            <div className="muted">puntos · guardado</div>
          </div>
        </Overlay>
      )}
      {disabled && phase === 'ready' && (
        <Overlay>
          <div className="center muted">Ya jugaste tu única oportunidad.</div>
        </Overlay>
      )}
    </div>
  );
}

function Overlay({ children }) {
  return (
    <div style={{
      position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(10,10,15,0.55)', borderRadius: 12, padding: 16,
    }}>
      {children}
    </div>
  );
}
