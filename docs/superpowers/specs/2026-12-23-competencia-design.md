# Competencia y Ranking por separado

**Por qué:** `/ranking` mezcla en las mismas pestañas las tablas de hoy y la de siempre. Confunde, porque son cosas
distintas, y además la página no atrae.

- **Competencia:** lo de hoy. Empieza de cero cada día, tiene reglas, cierre y podio. El ranking es su marcador.
- **Ranking:** lo de siempre. Acumula, no cierra y no se gana: mide trayectoria.

Lo marcado con (P) es propuesta de Claude. Maquetas: https://claude.ai/artifact/HXQUWMXAjJJabZieQF6qGp

**Lo que no puede pasar:** que las dos páginas se vuelvan a parecer, o que haga falta leer reglas para entender el podio.

## Opciones consideradas

1. **Dos páginas (elegida).** Cada una con su nombre, su aspecto y su entrada en el menú. Cuesta una entrada más.
2. Una página con «Hoy / De siempre» y debajo los tramos: dos filas de botones para llegar a una tabla.
3. Todo seguido en una página: muy larga en el móvil, y tu puesto se pierde.

Para el aspecto, entre «el cajón» y «la pizarra», Kevin eligió el cajón. La pizarra, con sus palitos y pestañas de tiza,
queda guardada para otra ocasión.

## Competencia (`/competencia`)

- Cartel «Competencia de hoy», una frase y cuánto falta para el cierre.
- Pestañas de los dos tramos, como solapas de madera, con cómo vas en cada uno. `?ver=bajo|alto`; sin nada, el tramo
  que ya elige `tramoInicial`.
- **El cajón:** los tres primeros de cuerpo entero en la plaza, con puesto, nombre, ganadas y nivel. Cada uno enlaza a
  su ficha. (P) Primero y segundo celebran; el tercero, en reposo. Sin animación.
- Puesto vacío: «Puesto libre», con lo que falta para subirse. Con la tabla vacía se ven los tres libres.
- **Tu peleón,** justo debajo: puesto, cuánto falta para el podio, ataques que le cuentan y «Pelear», que abre la arena
  con él. (P) Es el último que viste, si es del tramo; si no, el mejor tuyo ahí.
  - (P) Si ya no llega al podio o no le quedan ataques, lo dice y no sale «Pelear».
  - (P) Si no tienes a nadie en el tramo, no sale. Sin peleones, en su lugar va «Crea tu peleón».
- Lista del 4.º al 10.º y el «¿Cómo se sube?» que ya existe.

## Ranking (`/ranking`)

- «Los más temidos», sin pestañas ni reloj.
- El primero, con retrato, nivel, ganadas y perdidas.
- El resto, agrupado por nivel, porque el orden es nivel y después victorias. Cada fila lleva la cara.
- Se mantienen el sello de racha, tu mejor peleón fijo abajo en el móvil y la cuenta de peleones al pie.

## Lo demás que cambia

- **Menú y pie:** «Competencia» antes de «Ranking».
- **Portada:** la tabla de hoy enlaza a `/competencia`. Para quien llega sin cuenta, a `/competencia` o a `/ranking`
  según la tabla que se le enseñe.
- **Pestañas de la arena:** el mismo estilo de solapas (P: en su propio commit). Tienen que caber tres a 360 px. Las de
  la armería se revisan para que no desentonen.
- **API:** `/api/ranking` añade la apariencia, y `mios` de `/api/rankings` añade los ataques que quedan. El motor
  ya calcula ambos datos o los tiene guardados: no hay reglas nuevas ni migración.
- **Ruta nueva** en `main.tsx` y en `RUTAS` del servidor.
- **`?ver=siempre`** desaparece sin redirección: solo existe en el PR #155, sin desplegar.
- **Novedades:** una entrada. (P) La de «Rankings por nivel» del #155 se ajusta para hablar de la competencia.

## Accesibilidad

- El podio es una lista en orden 1, 2, 3 para el lector, aunque en pantalla sea 2, 1, 3.
- Los nombres largos no rompen los escalones a 360 px.
- Las pestañas siguen siendo un filtro (`aria-pressed`) y conservan el foco al cambiar.

## Pruebas

- Unidad: puestos libres, agrupado por nivel y los textos de tu peleón en cada estado.
- API: los dos campos nuevos.
- e2e: del menú a Competencia, cambiar de tramo, pelear desde ahí, y Ranking sin pestañas.
- Capturas a 360 px y escritorio, y revisión con `ux-reviewer`.

## Entrega

Rama `feat/competencia`, encima de `feat/rankings-tramos`. Un PR aparte del #155, y los dos se despliegan juntos para que
nadie vea las tres pestañas de hoy.

## Fuera

- Rachas de podio y defensa: siguen en sus PRs, ahora dentro de Competencia.
- Podios ganados en el Ranking: cuando existan las rachas de podio.
- La pizarra.
