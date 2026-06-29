# 🐦 Juega y Gana

[![CI](https://github.com/lisagomez/juega-y-gana/actions/workflows/ci.yml/badge.svg)](https://github.com/lisagomez/juega-y-gana/actions/workflows/ci.yml)

Plataforma de torneos de **Flappy Bird** con premios en dinero.
Los usuarios compran boletos; cada boleto es un par **usuario + contraseña únicos**.
Cuando un torneo se llena, inicia 48 hrs después y hay 48 hrs para jugar — **una sola
oportunidad**. El mayor puntaje gana.

> **Pagos:** depósito en **OXXO** (no se usa Stripe). El cliente reserva su boleto en la
> web y el administrador confirma el depósito desde su panel; ahí se generan y envían las
> credenciales. También existe registro **manual** (WhatsApp/Messenger) hecho por el admin.

### 🔄 Ciclo de vida automático del torneo

```
open ──(se llena)──► full ──(+48 hrs)──► live ──(+48 hrs)──► closed
abierto             lleno              en vivo            cerrado
(comprando)      (cuenta regresiva)  (48 hrs de juego)  (elige ganador)
```

- Al **llenarse** los lugares, el torneo pasa a `full` y se programa el inicio a **48 hrs**.
- Un proceso en el backend (cada 30 s, y al consultar `/api/games`) lo pasa a `live`
  automáticamente al cumplirse esas 48 hrs, y lo **cierra eligiendo ganador** (mayor
  puntaje) tras las 48 hrs de juego. No requiere acción del admin.
- El admin conserva botones **Activar / Cerrar** en el panel como override manual.

---

## 📦 Stack

| Capa     | Tecnología |
|----------|------------|
| Backend  | Express 5 · better-sqlite3 · JWT · bcryptjs · Nodemailer |
| Frontend | React 19 · React Router 7 · Axios (Create React App) |
| BD       | SQLite (archivo `server/db/juega_y_gana.db`) |

> ⚠️ **Nunca se eliminan registros.** Cerrar/rechazar sólo cambia un estado; los datos
> permanecen en la base.

---

## 🚀 Arranque

Necesitas **dos terminales** (backend y frontend).

### 1) Backend (puerto 4000)

```bash
cd server
npm install        # sólo la primera vez
npm run dev        # nodemon · o "npm start" para producción
```

Al arrancar por primera vez se crea la BD y se insertan **datos de prueba**:
- 1 torneo **abierto** (60 lugares, 48 llenos, premio $1000, entrada $50)
- 1 torneo **en vivo**
- 1 torneo **cerrado** con ganador

### 2) Frontend (puerto 3000)

```bash
cd client
npm install        # sólo la primera vez
npm start
```

Abre <http://localhost:3000>.

---

## 🔑 Accesos de prueba

- **Usuarios demo:** cualquiera de los `BIRD-...` que aparecen en el panel de admin →
  contraseña **`demo1234`**.
- **Panel admin:** ruta `/admin`, clave por defecto **`admin_juegaygana_2025`**
  (variable `ADMIN_KEY` en `server/.env`).

---

## 🗺️ Rutas del frontend

| Ruta      | Pantalla |
|-----------|----------|
| `/`       | Home — grid de torneos |
| `/buy`    | Compra (wizard 4 pasos, depósito OXXO) |
| `/login`  | Ingreso con boleto |
| `/lobby`  | Estado del torneo, countdown, leaderboard |
| `/game`   | Flappy Bird (1 vida) |
| `/admin`  | Panel: torneos · participantes · crear · registro manual · depósitos OXXO |

---

## 🔌 API (puerto 4000)

```
POST   /api/auth/login                 Login con boleto → JWT
GET    /api/auth/me                    Datos del usuario autenticado
GET    /api/games                      Listar torneos (público)
GET    /api/games/:id                  Un torneo
POST   /api/games                      Crear torneo (admin) · spots = ceil(prize*3/entry)
PATCH  /api/games/:id/activate         Pasar a 'live' (+48 hrs) (admin)
PATCH  /api/games/:id/close            Cerrar y elegir ganador (admin)
POST   /api/tickets/reserve            Reserva OXXO (crea orden pendiente)
POST   /api/tickets/manual             Registro manual inmediato (admin)
POST   /api/scores                     Guardar puntaje (1 sola vez)
GET    /api/scores/:gameId             Leaderboard top 20
GET    /api/admin/stats                Ingresos, participantes, torneos
GET    /api/admin/users                Todos los usuarios
GET    /api/admin/transactions         Todas las transacciones
GET    /api/admin/orders?status=...    Reservas OXXO (pendientes por defecto)
POST   /api/admin/orders/:id/confirm   Confirmar depósito → genera credenciales + email
POST   /api/admin/orders/:id/reject    Rechazar reserva
```

Endpoints de admin: header `x-admin-key: <ADMIN_KEY>`.
Endpoints de usuario: header `Authorization: Bearer <token>`.

---

## ✉️ Envío de correos

Usa Gmail vía Nodemailer (`EMAIL_USER` / `EMAIL_PASS` en `server/.env`). Gmail **ya no
acepta la contraseña normal**: debes generar una *App Password*
(<https://myaccount.google.com/apppasswords>) y ponerla en `EMAIL_PASS`. Si el envío
falla, el registro **igual funciona** y las credenciales se muestran en el panel para
compartirlas a mano.
