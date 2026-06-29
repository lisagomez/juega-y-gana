# ROADMAP.md — "Juega y Gana"

Trabajo futuro priorizado. Reglas actuales en [`BUSINESS_LOGIC.md`](./BUSINESS_LOGIC.md);
guía técnica en [`CLAUDE.md`](./CLAUDE.md). Marca ítems como hechos con el skill
`/actualizar-docs` cuando se completen.

## ✅ Estado actual — MVP funcional

- Backend Express + SQLite con torneos, boletos/credenciales, scores y leaderboard.
- Registro web por **reserva OXXO** + confirmación del admin, y registro **manual**.
- **Ciclo de vida automático** del torneo (`open → full → live → closed`, 48 h / 48 h).
- Frontend React: home, compra (wizard OXXO), login, lobby con countdown, juego Flappy
  Bird (1 vida), panel admin (torneos, participantes, crear, registro manual, depósitos).
- Emails de credenciales (Nodemailer) con degradado elegante si el envío falla.

---

## 🔴 Fase 1 — Seguridad y antifraude (crítica, antes de cualquier dinero real)

- **Validar el puntaje en el servidor.** Hoy `POST /api/scores` acepta el número del
  cliente. Opciones: simulación determinista con semilla enviada por el server y verificada
  al terminar; o validación de plausibilidad (eventos/tiempo/score máximo por tubería).
- **Sacar secretos del repo**: `server/.env` fuera de control de versiones, `JWT_SECRET`
  fuerte y aleatorio, rotación; usar gestor de secretos en deploy.
- **Auth de admin real**: sustituir la `x-admin-key` compartida por login con usuarios y
  **roles**; expirar sesiones.
- **Rate limiting** en login y envío de score; **validación/sanitización** de todos los inputs.
- App Password de Gmail (o proveedor transaccional: Resend/SendGrid) para que el email funcione.

## 🟠 Fase 2 — Pagos OXXO reales

- Integrar un procesador (**Conekta**, **Mercado Pago** u **OXXO Pay**) para generar
  referencias reales y **conciliación automática** del depósito (webhook), o
- Permitir **subida de comprobante** + verificación asistida.
- **Expiración** de referencias/órdenes pendientes y manejo de pagos vencidos.
- Reembolsos cuando un torneo no se llena o se cancela.

## 🟡 Fase 3 — Operación del torneo

- **Payout al ganador**: flujo y registro del pago del premio.
- **KYC** básico del ganador (identidad) para cumplir y evitar fraude.
- Notificaciones confiables: email transaccional + **WhatsApp** (inicio del torneo, ganador).
- Política oficial de **empates** y de torneos que no se llenan.

## 🟢 Fase 4 — Producto

- Más juegos además de Flappy Bird; assets gráficos y **sonido** reales.
- **Responsive/móvil** afinado (el juego es táctil, falta pulir).
- Historial de torneos y perfil del usuario.
- Paginación/scroll del leaderboard (hoy top 20).

## 🔵 Fase 5 — Calidad e infraestructura

- **Tests** unitarios e integración (lifecycle, registro, scores, OXXO confirm).
- **CI** (build + tests) y **despliegue** (backend + estáticos del cliente).
- **Migraciones** de esquema y **backups** de la BD (la regla "nunca borrar" exige respaldos).
- Logging estructurado y monitoreo.
