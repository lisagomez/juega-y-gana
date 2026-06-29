---
name: actualizar-docs
description: Sincroniza la documentación y la memoria del proyecto "Juega y Gana" con el estado real del código. Úsalo después de agregar o cambiar features, modificar reglas de negocio o el modelo de datos, o completar un ítem del roadmap. Actualiza CLAUDE.md, BUSINESS_LOGIC.md, ROADMAP.md y la memoria del proyecto.
---

# Actualizar documentación — Juega y Gana

Mantén sincronizados los 4 artefactos de conocimiento del proyecto con lo que realmente
hace el código. **La fuente de verdad es el código**, no la documentación previa.

## Alcance

Archivos que este skill mantiene:
- `CLAUDE.md` (raíz) — guía técnica: stack, estructura, comandos, convenciones, gotchas.
- `BUSINESS_LOGIC.md` (raíz) — reglas de negocio, ciclo de vida, modelo de datos, invariantes.
- `ROADMAP.md` (raíz) — estado actual y fases futuras.
- Memoria en `/home/gomez/.claude/projects/-home-gomez-proyectos-juego/memory/` + su `MEMORY.md`.

## Pasos

1. **Detecta qué cambió.** Usa el contexto de la conversación actual y **lee el estado real**
   de `server/` y `client/src/`. La raíz **no** es repo git (sólo `client/` lo es), así que
   no dependas de `git diff` en la raíz; verifica leyendo los archivos. Presta atención a:
   - Rutas nuevas/cambiadas en `server/routes/` y middleware.
   - Reglas en `server/utils/` (credenciales, registro, `tournamentLifecycle.js`).
   - Esquema/seed en `server/db/database.js`.
   - Pantallas/componentes en `client/src/`.
   - Dependencias y scripts en los `package.json`.

2. **Actualiza `CLAUDE.md`** si cambió estructura, comandos, convenciones o aparecieron
   nuevos gotchas. Mantén exactas las rutas de archivo y los comandos (deben funcionar tal cual).

3. **Actualiza `BUSINESS_LOGIC.md`** si cambiaron reglas, el ciclo de vida, el modelo de datos
   o los invariantes. Verifica cada afirmación contra el código (p. ej. la fórmula
   `ceil(prize*3/entry)`, los timings 48 h/96 h, el guard `has_played`, el desempate de `pickWinner`).

4. **Actualiza `ROADMAP.md`**: marca como hechos los ítems completados y agrega los nuevos
   pendientes/riesgos que surgieron.

5. **Actualiza la memoria**: un fichero = un hecho, con frontmatter (`name`, `description`,
   `metadata.type`). **No dupliques** lo que ya vive en el repo/CLAUDE.md; guarda sólo lo no
   obvio (decisiones, riesgos, contexto del usuario). Enlaza con `[[slug]]` y añade/ajusta la
   línea correspondiente en `MEMORY.md`. Borra memorias que hayan quedado falsas.

6. **Coherencia**: asegúrate de que los 4 artefactos no se contradigan entre sí ni con el
   código. Conserva las referencias cruzadas entre documentos.

## Reglas

- Todo en **español** (salvo comandos e identificadores de código).
- No inventes: si no puedes verificar algo en el código, no lo afirmes.
- Respeta los invariantes del proyecto (nunca borrar datos; OXXO = reserva + confirmación admin).
- Al terminar, **resume en pocas líneas** qué archivos actualizaste y por qué.
