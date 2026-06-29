# CLAUDE.md — Guía para sesiones de Claude

Plataforma de **torneos de Flappy Bird con premios en efectivo** ("Juega y Gana").

**Orden de lectura para empezar:** este archivo → [`BUSINESS_LOGIC.md`](./BUSINESS_LOGIC.md) (reglas) → memoria del proyecto (se inyecta sola). Trabajo futuro → [`ROADMAP.md`](./ROADMAP.md) · arranque rápido → [`README.md`](./README.md).

**La fuente de verdad es el código**, no esta documentación: ante cualquier duda, verifica en el archivo citado. Tras cambios relevantes (features, reglas de negocio, modelo de datos), corre el skill **`/actualizar-docs`** para resincronizar docs y memoria.

## Stack

- **Backend** (`server/`): Express 5 · better-sqlite3 · JWT (jsonwebtoken) · bcryptjs · Nodemailer. Puerto **4000**.
- **Frontend** (`client/`): React 19 · React Router 7 · Axios · Create React App (react-scripts 5). Puerto **3000**.
- **BD**: SQLite, archivo `server/db/juega_y_gana.db` (WAL). Se crea y **siembra** sola al primer arranque.

## Estructura

```
server/
  index.js                  Express app, CORS, monta rutas, scheduler del ciclo de vida (30 s)
  db/database.js            Esquema (games, users, transactions, scores, orders) + seed
  middleware/auth.js        auth (JWT) · adminAuth (x-admin-key) · signToken
  routes/                   auth · games · tickets · scores · admin
  utils/
    credentials.js          genera username/password únicos (bcrypt)
    email.js                Nodemailer (Gmail); fallo de email NO rompe el registro
    registration.js         registerBoletos(): crea boletos+credenciales, atómico
    tournamentLifecycle.js  advanceTournaments() · markFullIfNeeded() · pickWinner() · sqlNow()
client/src/
  api/index.js              axios + interceptor (JWT y x-admin-key desde localStorage)
  App.jsx                   router: / login lobby game buy admin
  screens/                  Home · Login · Lobby · Game · BuyTicket · Admin
  components/               FlappyBird.jsx (canvas) · GameCard.jsx
```

## Comandos

```bash
# Backend (terminal 1) — puerto 4000, siembra al primer arranque
cd server && npm install && npm run dev      # o npm start

# Frontend (terminal 2) — puerto 3000
cd client && npm install && npm start

# Build de producción del cliente (sin warnings)
cd client && CI=true npm run build

# Reset de la base de datos (vuelve a sembrar al arrancar)
rm -f server/db/juega_y_gana.db server/db/juega_y_gana.db-*
```

## Convenciones (verificadas en código)

- **UI y textos en español.**
- **NUNCA borrar registros.** Cerrar un torneo o rechazar una orden = cambio de `status`, nunca `DELETE`. Lo respetan todos los `server/utils/*` y rutas.
- IDs con `crypto.randomUUID()` (no se usa el paquete `uuid`).
- **better-sqlite3 es síncrono** — sin async/await para la BD; usa `db.transaction()` para atomicidad.
- **Auth**: usuarios con JWT (`Authorization: Bearer <token>`); admin con header `x-admin-key` (ver `server/middleware/auth.js`). El cliente los inyecta solo en `client/src/api/index.js`.
- **Fechas** en SQL en UTC con formato `'YYYY-MM-DD HH:MM:SS'`; usar `sqlNow(offsetHoras)` de `tournamentLifecycle.js`. La comparación de fechas es lexicográfica (mismo formato).

## Reglas de negocio (resumen — detalle en BUSINESS_LOGIC.md)

- Boleto: entrada $50, premio $1000, `total_spots = ceil(prize*3/entry)` = 60 (3x bruto).
- Cada boleto = un usuario + contraseña **únicos e irrepetibles**.
- Registro: **web/OXXO** (reserva → admin confirma depósito → credenciales) o **manual** (admin, inmediato).
- Ciclo de vida del torneo: `open → full → live → closed`, automático (+48 h para iniciar, +48 h para jugar).
- 1 sola oportunidad de jugar; gana el mayor `score` (desempate: quien lo logró primero).

## Gotchas (importantes)

- `react-scripts` venía como `0.0.0` (placeholder roto que no arranca) → fijado en `^5.0.1`.
- `EMAIL_PASS` requiere una **App Password** de Gmail (no la contraseña normal). Si el envío falla, el registro **igual funciona** y las credenciales se muestran en el panel admin.
- `JWT_SECRET`, `ADMIN_KEY`, `EMAIL_PASS` y demás están en `server/.env` en **texto plano** → aceptable sólo en dev. Endurecer antes de producción (ROADMAP Fase 1).
- ⚠️ **Anti-trampa pendiente**: `POST /api/scores` confía en el `score` que envía el cliente; un usuario podría falsificarlo. Riesgo conocido y máxima prioridad (ROADMAP Fase 1).
- El ciclo de vida avanza por un scheduler cada 30 s en `index.js` **y** al consultar `GET /api/games` / `/api/games/:id` (auto-reparable sin esperar el intervalo).

## Datos de prueba (seed)

- 3 torneos: uno **abierto** (48/60), uno **en vivo**, uno **cerrado** con ganador.
- Usuarios demo con contraseña **`demo1234`** y usernames **deterministas**: `BIRD-LVA1` (torneo en vivo), `BIRD-CLA1` (torneo cerrado / ganador). Otros visibles en el panel admin.
- Panel admin en `/admin`, clave por defecto **`admin_juegaygana_2025`** (`ADMIN_KEY` en `server/.env`).

## Cómo verificar cambios (loop del agente)

```bash
# 1) Backend: arranca y prueba los endpoints clave
cd server && npm run dev            # log: "🚀 API … escuchando en http://localhost:4000"
curl -s localhost:4000/api/health
curl -s localhost:4000/api/games | head -c 400
curl -s -X POST localhost:4000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"username":"BIRD-LVA1","password":"demo1234"}'      # → token + user
curl -s localhost:4000/api/admin/stats -H 'x-admin-key: admin_juegaygana_2025'

# 2) Frontend: debe compilar SIN warnings
cd client && CI=true npm run build

# 3) Ciclo de vida sin esperar 48 h: adelanta fechas en la BD y consulta /api/games
#    (desde server/, para resolver better-sqlite3). Dispara advanceTournaments():
node -e "require('better-sqlite3')('db/juega_y_gana.db').prepare(\"UPDATE games SET start_date=datetime('now','-1 min') WHERE status='full'\").run()"
curl -s localhost:4000/api/games >/dev/null   # full→live; repite con end_date para live→closed
```

## Tareas comunes (dónde tocar)

| Quiero…                              | Toca… |
|--------------------------------------|-------|
| Nueva ruta/endpoint                  | crea `server/routes/<x>.js`, móntala en `server/index.js`, protégela con `auth`/`adminAuth` (`server/middleware/auth.js`) |
| Cambiar reglas del ciclo de vida     | `server/utils/tournamentLifecycle.js` (+ actualizar `BUSINESS_LOGIC.md`) |
| Cambiar economía/lugares del boleto  | `server/routes/games.js` (fórmula `ceil(prize*3/entry)`) |
| Generación de credenciales           | `server/utils/credentials.js` |
| Lógica de registro/boletos           | `server/utils/registration.js` (`registerBoletos`, atómico) |
| Cambiar el esquema de BD             | `server/db/database.js` — **aditivo, nunca `DROP`/`DELETE`**; respeta el seed |
| Nueva pantalla                       | `client/src/screens/` + ruta en `client/src/App.jsx`; llamadas vía `client/src/api/index.js` |
| El juego (física, score)             | `client/src/components/FlappyBird.jsx` → `onGameOver(score)` |
| Mapeo endpoint → archivo de ruta     | prefijo `/api/<auth\|games\|tickets\|scores\|admin>` ⇒ `server/routes/<igual>.js` |

> Después de cualquiera de estas tareas, corre **`/actualizar-docs`** para mantener `CLAUDE.md`, `BUSINESS_LOGIC.md`, `ROADMAP.md` y la memoria al día.
