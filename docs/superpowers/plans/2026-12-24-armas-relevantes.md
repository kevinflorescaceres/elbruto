# Armas más relevantes: plan

**Objetivo:** entregar un arma a nivel 3 y otra a nivel 5, y que ninguna sea mala elección.
**Diseño:** `docs/superpowers/specs/2026-12-24-armas-relevantes-design.md`. **Rama:** `feat/motor-9`. Se ejecuta en una
sesión, sin subagentes y sin commitear hasta que Kevin lo pida.

## Restricciones

- Las reglas viven en `packages/engine`; el servidor solo guarda. `ENGINE_VERSION` sigue en 9 (no está desplegado).
- Textos del jugador con tildes; comentarios sin ellas.

## Casos que más fácil fallan

- La mejora de nivel 5 ofrece una de las dos armas a elegir: no debe pasar (`reservadas`).
- Nivel 5 con todas las clases ya tomadas: siguen saliendo dos armas distintas.
- Página abierta desde antes del despliegue: elegir sin arma responde 400 y no gasta la mejora.
- Peleón con mejora pendiente al desplegar: la migración no le da el arma que le ofrecen.
- Doble envío: la segunda petición responde 404 y no suma dos veces.

## 1. Motor (`brute.ts`, `catalog.ts`, `simulate.ts`, `sensacion.ts`, `bots.ts`)

- `puntosDeArma(brute): 1 | 2`: 2 si ya tiene dos o más.
- `armaSorpresa(brute): string | null` (solo nivel 3), `armasAElegir(brute): [string, string] | null` (solo nivel 5).
- `entregarArma(brute): Brute`, para `growTo`, `growBot` y las medidas: a nivel 5 coge la primera de las dos.
- `addXp` devuelve también `arma: string | null` y el peleón ya con ella.
- `rollLevelUpOptions(brute, reservadas = [])` no ofrece las reservadas y las cuenta como una más al pesar.
- Peso 17 desde la tercera; partida por defecto `azar`; puños con `comboRate` 22.
- Tests: `brute.test.ts`, `manejo.test.ts`, huella de `simulate.dorado.test.ts`. Después, `pnpm balance --completo`.

## 2. Servidor (`schema.prisma`, `routes.ts`, `packages/shared/src/api.ts`)

- `LevelUpChoice.armas String[] @default([])` y `recibida String?`.
- `levelUpSchema` suma `armas: string[]` y `recibida: string | null`; `levelUpBody`, `armaIndex?: 0 | 1`.
- Migración: columnas, punto extra desde la tercera y entregas de los niveles 3 y 5.
- Tests: subir a 3 entrega; subir a 5 exige `armaIndex` y suma arma y mejora.

## 3. Web (`LevelUp.tsx`)

- Arma recibida arriba; a nivel 5, primer grupo «Elige un arma» y segundo «Elige tu mejora». Confirma con los dos.
- Cada arma dice los puntos que trae.

## 4. Documentos

- `combate.md`, `plan.md` §6, `.claude/rules/combate.md`, `docs/historia-motores.md`.
