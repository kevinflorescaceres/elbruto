# Rotura en el impacto Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que los trozos del arma rota salgan en el contacto del golpe, no al acabar el movimiento.

**Architecture:** Solo `apps/web/src/fightScene.ts` (`planFight`). El `weaponLost` rota en mano mete sus moves en el beat del contacto, como ya hace `damage`.

**Tech Stack:** TypeScript, vitest.

**Spec:** `docs/superpowers/specs/2026-12-04-rotura-en-impacto-design.md`

## Global Constraints

- Motor sin cambios; `ENGINE_VERSION` igual.
- Textos de jugador con tildes; comentarios sin tildes.

## Review Focus

- Rotura tras parada (`block`): los trozos van en el beat de la parada.
- Rotura tras un `skill` entre el dano y el `weaponLost` (Aguante, Resuello): se salta el skill y va al `hit`.
- `weaponLost` sin golpe previo (log suelto): conserva el comportamiento de hoy (beat propio con `weapon` punos).
- Agotada y lanzada: sin cambios (tests existentes).

---

### Task 1: Trozos en el beat del contacto

**Files:**
- Modify: `apps/web/src/fightScene.ts` (`case 'weaponLost'`)
- Test: `apps/web/src/fightScene.test.ts`

- [ ] **Step 1: Tests que fallan** — `it('el arma se rompe en el contacto: los trozos van en el beat del golpe')`: log `turn, attack A->B banqueta, hit, damage, weaponLost rota`; el beat `hit` contiene `{kind:'toss', id:'A', weapon:'banqueta', rota:true}` y el float `¡Crac!`; el beat `weaponLost` existe y no tiene moves. Mismo caso con `block` en vez de `hit/damage`, y con un `skill` de B entre `damage` y `weaponLost`.
- [ ] **Step 2:** `pnpm vitest run apps/web/src/fightScene.test.ts` — FAIL.
- [ ] **Step 3:** En `weaponLost` rota sin vuelo: buscar hacia atras en `crudos` saltando `skill`/`damage`; si el primero es `hit` o `block`, empujar ahi `toss` + float (sin `weapon` punos) y `push(event, [])`. Si no, lo de hoy.
- [ ] **Step 4:** tests de web pasan; `pnpm lint`, `pnpm typecheck`.
- [ ] **Step 5:** Ver en `/dev/combate/:semilla` una rotura; ajustar origen de los trozos en `timeline.ts` si salen lejos de la mano.
- [ ] **Step 6:** Commit `fix(web): el arma se rompe en el impacto, no al acabar el golpe`.
