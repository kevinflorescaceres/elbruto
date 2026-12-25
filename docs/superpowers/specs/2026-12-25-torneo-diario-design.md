# Torneo diario

**Qué es:** un torneo al día por eliminación directa. Hoy te inscribes, mañana peleas. Todos los inscritos van en un mismo
cuadro, cada hora se juega una ronda y a cada participante le llega un aviso cuando se jugó la suya.

**Por qué:** la competencia premia atacar mucho durante el día. El torneo da algo distinto: no hay que hacer nada más que
inscribirse, y hay una razón para volver a cada hora.

**Lo que no puede pasar:**

- que se sepa un resultado antes de su hora, por cualquier vía;
- que el premio dé ventaja en combate;
- que con poca gente se vea vacío o roto. Al día juegan entre 4 y 6 personas, así que lo normal serán cuadros de 8 a 12.

Lo decidido por Kevin: eliminación directa, una ronda por hora, inscripción el día anterior, un solo cuadro para todos los
niveles «por el momento», y la opción C (todo resuelto a medianoche, con un reloj que avisa por push). Lo marcado con (P)
es propuesta de Claude.

## Reglas

**Inscripción**

- Abierta todo el día para el torneo del día siguiente. Cierra a medianoche de Chile. Hasta entonces se puede deshacer.
- Vale para un día: hay que inscribirse cada vez.
- (P) Entran hasta dos peleones por persona, de cualquier nivel. Es gratis y no gasta peleas del día. Los bots no entran.
- (P) Una mejora pendiente no impide inscribirse: pelea con lo que tenga a medianoche.
- (P) Con menos de 4 peleones inscritos no hay torneo, y sus inscripciones pasan solas al día siguiente.

**El cuadro**

- (P) El sorteo es al azar. Los dos peleones de una persona van en mitades opuestas: solo se cruzan en la final.
- (P) Si los inscritos no son una potencia de dos, los de menor nivel de cada mitad pasan directo a la segunda ronda. No se rellena con bots.
  Es una ayuda para los nuevos, que en un cuadro único la tienen difícil.
- Todos pelean toda la jornada como estaban a medianoche: nivel, armas y mañas. Cada pelea empieza con la vida completa.
- Las peleas no dan experiencia ni cambian victorias, rachas, rival del día o competencia.

**Horario**

- (P) La final es siempre a las 21:00 de Chile, y el inicio se cuenta hacia atrás:

  | Inscritos | Rondas | Primera ronda |
  | --- | --- | --- |
  | 4 | 2 | 20:00 |
  | 5 a 8 | 3 | 19:00 |
  | 9 a 16 | 4 | 18:00 |
  | 17 a 32 | 5 | 17:00 |
  | 33 a 64 | 6 | 16:00 |

- (P) Los cruces de la primera ronda se ven desde medianoche. Los siguientes, cuando se juega la ronda anterior.

**Premio**

- (P) Una copa para el campeón, junto a su nombre donde hoy sale la cinta, desde su final hasta la final siguiente. Si un día no hay
  torneo, la conserva hasta que haya otro campeón.
- (P) La ficha cuenta cuántas copas ha ganado.

**Aviso**

- En cada ronda, un aviso a cada guardián con algún peleón que peleó en ella. Uno por persona, aunque jueguen sus dos peleones.
  A quien pasó directo no se le avisa esa ronda.
- (P) No cuenta el resultado: «Ya se jugó tu pelea de semifinales. Entra a verla». Al tocarlo abre esa pelea, o el torneo si
  fueron dos.
- (P) Usa la misma suscripción que «Tus peleas han vuelto». La casilla de Opciones pasa a decir que cubre las dos cosas, y al
  inscribirse sin avisos activos se ofrece activarlos ahí mismo.

## Pantallas

**`/torneo`**, con «Torneo» en el menú junto a Competencia. Dos partes:

```
 TORNEO DE HOY           Próxima ronda en 23:10
 [Primera ✓] [Cuartos ✓] [Semifinal] [Final]
   El Tila  n12   vs   Ramona  n9      19:00  Ver
   Nicanor  n7    vs   Baltasar n10    19:00  Ver

 EL DE MAÑANA            Cierra en 5:23:10
   6 inscritos: Eulalia, Ramona, El Tila...
   [cara] El Tila    Inscrito   (Quitar)
   [cara] Ramona     [Inscribir]
```

- En el móvil se ve una ronda a la vez, con solapas; al entrar, la última jugada. En escritorio, el cuadro completo.
- Los cruces propios se destacan. Un puesto sin jugar dice «Por definir».
- El campeón vigente, con su final: después de medianoche el cuadro ya es otro, y quien no la vio la busca aquí.
- Sin torneo hoy: se dice por qué (faltó gente) y manda la inscripción. Sin peleón: el botón de crear uno.
- (P) En la portada de quien ya juega, una línea: inscribirse si no lo ha hecho, o cuándo es su próxima pelea si va en el cuadro.

**`/torneo/pelea/:id`**, la repetición, pública y para compartir como la del 2v2. Al terminar lleva de vuelta al cuadro. Antes
de su hora responde como si no existiera.

El diseño visual se hace con `/impeccable`, sobre las solapas de madera y la tiza que ya existen.

## Enfoques considerados

- **A. Resolver a medianoche y mostrar por horas.** Lo más simple y nunca queda a medias. No avisa a nadie.
- **B. Resolver cada ronda a su hora.** Permite cambiar de armas entre rondas, pero favorece a quien está conectado todo el día
  y suma casos raros: peleones borrados a mitad de torneo, rondas atrasadas.
- **C. Como A, con un reloj que avisa por push. Elegida por Kevin.** Es más trabajo que A, pero el aviso es lo que hace volver.

## Cómo se construye

**Motor (`packages/engine/src/torneo.ts`).** Funciones puras: sortear el cuadro con una semilla (mitades opuestas y pases
directos), jugarlo entero con `simulate`, y calcular cuántas rondas son. Las constantes (mínimo, por persona, hora de la final)
van ahí. No cambia el combate, así que `ENGINE_VERSION` no sube.

**Tablas nuevas**

- `TorneoInscripcion`: día y peleón, únicos juntos.
- `Torneo`: día (clave), semilla, rondas y `rondasAvisadas`. Con cero rondas, ese día no hubo torneo.
- `TorneoPelea`: día, ronda, puesto, los dos peleones (nulos si se borran), sus copias, ganador, semilla, versión, log y
  `visibleDesde`. Un pase directo es una fila sin rival ni log.

**Resolver (`apps/server/src/torneo.ts`)**

- Se llama a medianoche, al arrancar el servidor y al pedir el torneo, por si el reloj falló. Resuelve los días pendientes
  hasta hoy.
- Se simula fuera de la transacción y se guarda todo de una vez. La fila de `Torneo` es el cerrojo, como `DiaCerrado`: si dos lo
  intentan a la vez, el segundo no guarda nada.
- Pasar las inscripciones al día siguiente ocurre en esa misma transacción.
- La hora de la final se saca del cierre del día (`limitesDelDia`) menos tres horas. La noche en que el reloj se atrasa puede
  correrse una hora; se acepta.

**Que nada se filtre.** Una sola función lee peleas del torneo y siempre filtra por `visibleDesde <= ahora`. La usan el cuadro, la
repetición, la vista previa del enlace, su imagen, la copa y los avisos. El cuadro manda los puestos futuros vacíos, sin pistas
del ganador.

**Reloj (`relojTorneo.ts`).** Un temporizador para la próxima ronda, recalculado desde la base al arrancar y después de resolver.
Antes de enviar sube `rondasAvisadas` con una condición: un reinicio no repite avisos. Si un despliegue pilla una ronda, al
arrancar se avisa si pasó hace menos de una hora; si no, se da por avisada. El envío por lotes y el borrado de suscripciones
caducadas se comparten con el aviso actual.

**Rutas:** `GET /api/torneo`, `POST /api/torneo/inscripcion` y `.../inscripcion/quitar`, `GET /api/torneo/peleas/:id`. Esquemas en
`packages/shared`; las páginas, también en `RUTAS` de `web.ts`.

## Pruebas

- Motor: cuadros de 4 a 65 inscritos; nadie se repite ni se pierde; los dos de una persona no se cruzan antes de la final; misma
  semilla, mismo cuadro.
- Servidor: cierre con dos llamadas a la vez; menos de 4; un segundo antes y después de cada ronda en todas las rutas que leen
  peleas, incluida la imagen; peleón borrado; reinicio sin avisos repetidos.
- e2e: inscribirse y quitarse; un cuadro ya jugado; ver una pelea y volver.

## Entregas

1. **PR 1:** motor, tablas, inscripción, cuadro, repetición y copa.
2. **PR 2:** los avisos y el cambio en Opciones.

Se despliegan juntos. Llevan entrada en novedades y una sección en «Cómo se juega». Al salir se actualizan `plan.md`,
el estado en `CLAUDE.md` y `docs/CONTEXTO-DISENO.md`.

## Fuera de esta entrega

Torneos por tramo, rellenar con bots, inscripción automática, experiencia por ganar, torneos 2v2 y apagar solo los avisos del
torneo. No depende de los puntos de la competencia (`feat/puntos-competencia`, en espera).

## A criterio de quien lo construya

La forma del cuadro en escritorio, el dibujo de la copa (original, `plan.md` §11), los nombres de las primeras rondas y los
textos finales, que siguen la voz del juego.
