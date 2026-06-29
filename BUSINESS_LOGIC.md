# BUSINESS_LOGIC.md — Reglas de negocio de "Juega y Gana"

Reglas oficiales del producto, contrastadas contra el código. Si el código y este
documento difieren, **gana el código** — y hay que corregir el documento (o el código).
Para mantenerlo sincronizado usa el skill `/actualizar-docs`.

---

## 1. Modelo de negocio

Torneos de un clon de **Flappy Bird** con premio en **efectivo**. Los usuarios compran
boletos; cuando el torneo se llena, todos juegan y el mayor puntaje gana el premio.

## 2. Economía del boleto

- Entrada por defecto: **$50**. Premio por defecto: **$1000**.
- Lugares: `total_spots = ceil(prize * 3 / entry_price)` → con los valores por defecto = **60**.
- Esto asegura **3x bruto** sobre el premio (60 × $50 = $3000 recaudados vs $1000 de premio).
- Implementado en `POST /api/games` (`server/routes/games.js`).

## 3. Boleto = credencial única

- Cada boleto genera **un usuario + una contraseña únicos e irrepetibles**.
- Username: `BIRD-` + 4 caracteres + 1 dígito (alfabeto sin caracteres ambiguos). Unicidad
  garantizada consultando la BD antes de asignarlo.
- Password: 8 caracteres alfanuméricos; se guarda **hasheado con bcrypt** (nunca en claro).
- Implementado en `server/utils/credentials.js`.

## 4. Modalidades de registro

Las dos pasan por `registerBoletos()` (`server/utils/registration.js`), que crea
usuarios + transacciones e incrementa `filled_spots` de forma **atómica** (`db.transaction`).

1. **Web / OXXO (auto-servicio):**
   - `POST /api/tickets/reserve` → crea una **orden `pending`** con una referencia OXXO y el
     monto. **No** genera credenciales todavía.
   - El cliente deposita en OXXO con esa referencia.
   - El admin valida el depósito: `POST /api/admin/orders/:id/confirm` → genera las
     credenciales, las envía por email y marca la orden `confirmed`.
   - Rechazo: `POST /api/admin/orders/:id/reject` → orden `rejected` (no se borra).
2. **Manual (WhatsApp / Messenger):**
   - `POST /api/tickets/manual` (admin) → genera credenciales **de inmediato** (el admin ya
     validó el pago por otro medio) y las envía por email.

> El pago OXXO es **en efectivo y offline**: no hay procesador (Stripe se descartó). La
> validación del depósito es **manual** por el admin.

## 5. Ciclo de vida del torneo

Estados y disparadores (lógica en `server/utils/tournamentLifecycle.js`):

| Estado   | Significado                | Pasa al siguiente cuando… |
|----------|----------------------------|---------------------------|
| `open`   | A la venta                 | `filled_spots >= total_spots` → `full` (programa `start_date=+48h`, `end_date=+96h`) |
| `full`   | Lleno, cuenta regresiva    | `now >= start_date` (48 h) → `live` |
| `live`   | En juego (48 h)            | `now >= end_date` (48 h) → `closed` (elige ganador) |
| `closed` | Terminado, con ganador     | — |

- La transición a `full` ocurre dentro de `registerBoletos` vía `markFullIfNeeded()`.
- Las transiciones `full→live` y `live→closed` las hace `advanceTournaments()`: corre con un
  scheduler cada 30 s (`server/index.js`) **y** al consultar `GET /api/games[/:id]`.
- **Override manual del admin**: `PATCH /api/games/:id/activate` (fuerza `live`, `end=+48h`)
  y `PATCH /api/games/:id/close` (cierra y elige ganador ya).

## 6. Reglas de juego

- **Una sola oportunidad**: un usuario sólo puede enviar puntaje si `has_played = 0`. Al
  enviarlo se marca `has_played = 1` (atómico). Reintentos → `409`.
- Sólo se acepta puntaje si el torneo está `live`.
- **Gana** el mayor `score`; desempate: el `created_at` más antiguo (`pickWinner`).
- Implementado en `server/routes/scores.js` y `pickWinner()` del lifecycle.

## 7. Invariantes (no negociables)

- **Nunca se eliminan registros.** Cerrar/rechazar = cambiar `status`.
- El username es **único** en toda la BD.
- No se exceden los `total_spots` (validado en `registerBoletos` y en `reserve`).

## 8. Modelo de datos (`server/db/database.js`)

- `games` — `id, title, prize, entry_price, total_spots, filled_spots, status, start_date, end_date, winner_username, created_at`.
- `users` — `id, username, password(hash), name, email, game_id, boleto_number, score, has_played, registered_via, created_at`.
- `transactions` — `id, user_id, game_id, amount, status, method, reference, order_id, created_at`.
- `scores` — `id, user_id, game_id, score, played_at`.
- `orders` — reservas OXXO: `id, name, email, game_id, quantity, amount, reference, status(pending|confirmed|rejected), method, created_at, confirmed_at`.

## 9. Riesgos y decisiones abiertas

- ⚠️ **Score sin validar**: el servidor confía en el `score` enviado por el cliente
  (falsificable). Máxima prioridad — ver [`ROADMAP.md`](./ROADMAP.md) Fase 1.
- **OXXO sin verificación bancaria**: el depósito se confirma a mano; no hay conciliación
  automática con un estado de cuenta.
- Secretos en texto plano en `server/.env` (sólo apto para dev).

## 10. Verificación de reglas (agent-first)

Cada regla con el **endpoint** que la implementa y un **test** copy-paste para comprobarla.
Asume backend en `localhost:4000` y BD sembrada (`cd server && npm run dev` la primera vez).
Setup de variables reutilizables:

```bash
S=http://localhost:4000; AK='admin_juegaygana_2025'
# id del torneo abierto y de un torneo lleno (si existe):
OPEN=$(curl -s $S/api/games | node -pe "JSON.parse(require('fs').readFileSync(0,'utf8')).games.find(g=>g.status==='open').id")
```

| Regla (§) | Endpoint | Test / comprobación |
|---|---|---|
| Lugares `= ceil(prize*3/entry)` (§2) | `POST /api/games` | `curl -s -X POST $S/api/games -H "x-admin-key: $AK" -H 'Content-Type: application/json' -d '{"title":"T","prize":1000,"entry_price":50}'` → `total_spots:60` |
| Credencial única `BIRD-XXXX0` + bcrypt (§3) | `POST /api/tickets/manual` | `credentials[].username` cumple `^BIRD-[A-Z2-9]{4}\d$`; en la BD `users.password` es hash bcrypt (`$2…`), nunca texto plano |
| OXXO: reservar **no** da credenciales (§4) | `POST /api/tickets/reserve` | `curl -s -X POST $S/api/tickets/reserve -H 'Content-Type: application/json' -d "{\"name\":\"A\",\"email\":\"a@a.com\",\"gameId\":\"$OPEN\",\"quantity\":1}"` → `order.status:"pending"` y **sin** `credentials` |
| OXXO: confirmar genera credenciales (§4) | `POST /api/admin/orders/:id/confirm` | confirmar la orden anterior (con `$AK`) → devuelve `credentials[]` y la orden pasa a `confirmed` |
| Registro manual inmediato (§4) | `POST /api/tickets/manual` | con `$AK` → devuelve `credentials[]` al instante |
| Ciclo de vida `open→full→live→closed` (§5) | `GET /api/games` + scheduler | al llenarse: `status:"full"` con `start_date`/`end_date`; adelantar fechas (ver `CLAUDE.md` › "Cómo verificar") → `live`, luego `closed` |
| Una sola oportunidad (§6) | `POST /api/scores` | segundo envío del mismo usuario (Bearer JWT) → **`409`** |
| Gana el mayor `score` (§6) | `GET /api/scores/:gameId` · `PATCH /api/games/:id/close` | leaderboard ordenado desc; al cerrar, `winner_username` = primer lugar |
| Nunca borrar — rechazo = `status` (§7) | `POST /api/admin/orders/:id/reject` | la orden queda `status:"rejected"` y **sigue existiendo** en `GET /api/admin/orders?status=rejected` |
| No exceder lugares (§7) | `POST /api/tickets/reserve` | `quantity` > disponibles → **`400`** |

> Mantén esta tabla sincronizada con el código vía `/actualizar-docs`. Si un test falla, **gana el código**: corrige la regla documentada o el bug, según corresponda.
