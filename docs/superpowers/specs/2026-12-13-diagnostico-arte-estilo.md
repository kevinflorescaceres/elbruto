# Diagnóstico de arte y estilo (Fase 0.1)

2026-12-13. Primer paso del plan «Reglas de arte y estilo nuevas, apariencia elegible y nueva creación de peleón».
Se hicieron críticas de impeccable a 10 pantallas y al arte del peleón. En cada superficie trabajaron dos agentes:
uno revisó el diseño (A) y otro reunió evidencia con el detector, el navegador y medidas (B), a 390 px y a 1440 px.
Las instantáneas de cada crítica están en `apps/web/.impeccable/critique/2026-12-13T18-54-00Z__*.md`. Las capturas
están en el scratchpad de la sesión y no se versionan.

## 1. Notas

| Superficie | Nielsen /40 | Lo peor |
|---|---|---|
| Ficha | 27 | La colección pesa más que el peleón. En móvil, el escenario deja unos 400 px de ventana. |
| Glosario | 27 | Cartel de madera en una página de lectura. No se sabe qué valor de una columna es mejor. |
| Portada y creación | 26 | La vista previa de 72 px. El nacimiento del peleón no tiene ceremonia. La regla del cartel se contradice. |
| Combate | 25 | En móvil la escena ocupa el 25 % de la pantalla. El clímax dura menos de 1 s. Cuatro bandas de madera seguidas. |
| Mejora de nivel | 24 | El premio no tiene escala. Tras confirmar no se cuenta lo ganado. Los fallos no se muestran. |
| Legal, opciones y 404 | 24 | Muro de texto. Lo crítico (perder el peleón) está enterrado. |
| Recuperar peleón | 23 | No detecta el navegador de WhatsApp o Instagram. El retrato de 120 px no basta para decir «es el mío». |
| Ranking | 22 | Dice «98» y enseña 50. Tu puesto aparece sin vecinos. El resaltado propio va al revés. |
| Novedades | 22 | Un changelog de SaaS con 13.615 px en móvil. Verde y rojo marcan el tipo de cambio. |
| Arena y 2v2 | 20 | El rival no se puede comparar. Los bots no van marcados. Cualquier error dice «Aquí no pintas nada». |
| Arte del peleón | 2,6/4 (5 heurísticos aplicables) | Genérico: «un Playmobil con ropa de época». |

Media de las pantallas: 24/40, aceptable. Ninguna rompe nada grave (no hay P0). La nota es plana: hay calidad
técnica pareja y ninguna pantalla con ambición.

## 2. Temas transversales

Aparecen en todas o casi todas las superficies. Son los que la dirección nueva tiene que resolver; parchearlos
pantalla a pantalla no basta.

1. **El marco visual es genérico y la voz es propia.** «RPG de taberna rústico sepia»: madera, pergamino, Alegreya
   y oro. Vale para cualquier juego medieval. La copia (barrio chileno, socarrona) sí es de Camorra. **Choque de
   fondo:** la voz es de barrio chileno actual y la imagen es de taberna de época.
2. **La regla del cartel está muerta.** DESIGN.md dice «madera y oro = lo que se gana». La madera está en la barra,
   en todas las cabeceras (también en legal, opciones, glosario y en la cabecera de un error) y en cuatro bandas
   seguidas en el combate. El único momento que sí se gana, el nacimiento del peleón, no la lleva.
3. **Los colores dicen otra cosa que su papel.** `acento` y `pierde` son el mismo `#7a3a3a`, así que la selección
   se lee como «perdido» (ficha, mejora de nivel, arena). Verde y rojo se usan fuera de Ganó y Perdió: en el tipo de
   novedad (un «ARREGLO» en rojo parece una derrota) y en los números de daño.
4. **El peleón no tiene actitud ni escala.** Está de frente, quieto, con los brazos colgando o cruzados, y todos
   tienen la misma silueta. Se dibuja a 72-90 px y a ese tamaño la cara no se lee. Donde más importa su identidad
   (ranking, arena, aviso de peleas) no aparece.
5. **Los momentos clave son anticlimáticos.** La creación tiene la vista previa a 72 px; el nacimiento, una tarjeta
   plana; la mejora de nivel, 140 px de escenario y silencio al confirmar; el clímax del combate dura menos de 1 s y
   el desplazamiento automático se lo lleva.
6. **El esqueleto es de herramienta de oficina.** El ranking parece una hoja de cálculo, la arena una lista de
   contactos, novedades un changelog y recuperar el peleón un formulario de contraseña.
7. **La composición en escritorio está sin resolver.** Tarjetas de 830 px medio vacías, columnas de 612 px pegadas
   a la izquierda, líneas de 82 a 112 caracteres (legal, novedades, glosario) y un marcador de combate de borde a
   borde junto a una columna central: dos rejillas en la misma pantalla.
8. **Faltan los estados que no son el feliz.** En arena, mejora de nivel y ranking, cualquier error se muestra igual
   («Aquí no pintas nada», «Nada que elegir»). Los fallos se pierden fuera de la vista. Los vacíos no ofrecen salida.
9. **Hay objetivos táctiles de 15 px.** Todos los enlaces «← Volver» miden unos 15 px de alto, «Opina» 34 px (y con
   animación) y «2v2» 24 px de ancho.
10. **Los modales están mal resueltos.** Hay dos implementaciones distintas. El fondo hace scroll en los tres. La
    única salida del modal de novedades queda a 2.207 px en móvil. No hay botón de cerrar arriba. Hay ids
    duplicados porque se montan dos `Opinar`. **Esto es la base del modal de creación.**

## 3. El peleón (para la dirección nueva y para el editor)

- **El mundo es propio:** oficios, chuzo, botija, mandil y una paleta terrosa. El riesgo de §11 es bajo. Solo la
  estructura (chibi cabezón con perro) recuerda al género, y conviene alejar la silueta.
- **El dibujo es genérico:** contorno negro grueso, rasgos de emoji (`><`, `x x`) y el aspecto de un kit de avatares
  planos. Está optimizado para «no romperse», no para tener carácter. La variedad existe en los datos y apenas se ve.
- **Mejor arte del juego:** los 8 escenarios y `og.png`. El og tiene pose dinámica, diagonal y un borde claro que
  despega a los peleones del fondo, y demuestra cuánto ganan con actitud y separación. Es un candidato a norte.
- **Medidas** (B):
  - El contorno se pierde en el pelo negro (1,04:1), en el castaño (1,61:1) y en 6 de las 8 ropas (por debajo de 3:1).
  - Hay pieles casi iguales: la 7 y la 8 (ΔE 4,4) y la 0 y la 6 (ΔE 4,8). Cuatro de las cinco pieles nuevas caen
    encima de las antiguas.
  - **No hay piel oscura** y la causa es el estilo: los rasgos van en tinta oscura sobre la piel.
  - Con deuteranopía, las ropas 0, 2 y 5 (marrón, verde y oliva) se ven iguales, igual que la 1 y la 4 (azul y
    violeta) y los pelos 2 y 5.
  - Ningún rango del motor supera las variantes dibujadas. Los duplicados que hay son decisiones: piel retirada,
    faja igual al jubón, tres marcas vacías y barba en mujer.
  - Solo hay 432 siluetas. Lo que se lee de un vistazo da unas 1.650 combinaciones, no los millones que dicen los
    documentos.
  - En la ficha, el retrato SVG se cambia por el de Pixi a los 400 ms y se nota el salto.

**Qué campo se distingue a 72 px** (importa para el editor: una opción que no se ve es un error):

| Fuerte | Débil o nulo |
|---|---|
| pelo, barba (salvo patillas), color de pelo (salvo negro y castaño), cejas (solo a 72 px; a 40 px no) | complexión (solo cambia el ancho del torso), cabeza (la cuadrada, sí; el resto, no), boca (la mellada es igual a la 0 en reposo), faja, color de ropa, marca (3 vacías), sexo (solo se lee por el pelo; un hombre con melena se lee como mujer) |

Conclusión: **hoy un editor de 13 campos tendría 5 o 6 que apenas cambian el retrato.** La dirección nueva tiene que
decidir entre pocos campos muy distintos o muchos sutiles, y a qué tamaño vive el peleón (40 px en listas, unos 100
en combate, 300 en la ficha).

## 4. Inventario de reglas

**Viven en 6 sitios, más 2 de estado:** `PRODUCT.md`, `apps/web/DESIGN.md`, `.impeccable/design-full.md`,
`ARTE-Y-TOKENS.md`, `.claude/rules/arte.md`, `docs/CONTEXTO-DISENO.md`, `plan.md` §11 y `.impeccable/surfaces/*`.

**Contradicciones y reglas rotas:**
1. La regla de un único punto de corte en 48rem está rota: hay 24rem, 30rem y uno por alto (PR #97 y #99).
2. «La apariencia está congelada y el sexo no se cambia» (en `arte.md`, ARTE §1.5, PRODUCT y `schema.prisma`) choca
   con la apariencia elegible.
3. `.impeccable/` figura como estado local, pero `design-full.md` y `surfaces/` están versionados.
4. Los tokens están en dos sitios: ARTE Parte 2 repite DESIGN.md y además decide cosas propias (ranking y ficha en
   móvil).
5. Las cifras de variedad no cuadran (79,6 M frente a 9,95 M) y ninguna está al día (la medida dice unos 446 M de
   looks distintos en hombres, 74 M en mujeres y unos 1.650 legibles).
6. CONTEXTO-DISENO pide que no se fíen de partes de él mismo.
7. `plan.md` §11 cuenta 10 armas, 10 mañas y 3 bichos; el catálogo ya tiene más.
8. Briefs desfasados: el de legal dice «sin correo» (ya hay cuentas y push) y pide «68 caracteres», que con 68ch en
   Alegreya Sans dan unos 85 reales.
9. Un comentario falso en `Home.tsx:39`: dice «empiezan con arma» y en la portada no llevan ninguna.

**Mezclas de tipo:** `arte.md` junta técnica, dirección de dibujo y reglas de producto. ARTE §1.4 junta reglas de
dibujo durables con una bitácora de pruebas.

**Hay que conservar:** §11 (contenido original), «nunca un tratamiento solo para unas pieles», «la apariencia
guardada no cambia cuando cambia el arte», los textos del e2e como contrato y los dos renderers más el texto en
sincronía.

**Propuesta de reparto (se decide en 0.3):**
- `PRODUCT.md`: producto.
- `DESIGN.md` y `design-full.md`: todo el sistema de interfaz, con las decisiones por pantalla y un listón de calidad.
- `ARTE.md` (renombrado desde ARTE-Y-TOKENS): solo el peleón; la bitácora va a un anexo.
- `.claude/rules/arte.md`: solo técnica.
- **Retirar `docs/CONTEXTO-DISENO.md`**: impeccable ya carga el contexto vivo, y lo que sirva pasa a los otros
  documentos.

## 5. Fallos que no dependen de la dirección

Son errores, no gusto. Pueden salir en un PR aparte sin esperar a 0.2:

- `Novedades.tsx`: `<Opinar/>` va dentro de un `<p>`. Es HTML inválido, da 10 errores de React y deja ids duplicados,
  así que el segundo «Opina» queda sin etiquetas. Lo mismo pasa con dos `Opinar` en cualquier página (`useId`).
- Modales: el fondo hace scroll en los tres. Falta `overscroll-behavior` y bloquear el `body`.
- Ranking: dice «98 peleones» y enseña 50 sin avisar (la API no tiene offset).
- Ficha: el historial se corta en 20 aunque la API da `nextCursor`.
- Arena: cualquier error de carga (también 429 y 404) dice «Aquí no pintas nada». El error al pelear sale arriba,
  fuera de la vista y sin `role=alert`.
- Mejora de nivel: el fallo al guardar no se muestra. El bicho baja la vida (Mastín −15) y no lo dice.
- Parejas deshabilitadas (2v2): el motivo no se alcanza con teclado y «Nivel N» queda a 3,1:1.
- Barra fija: tapa filas con foco en el ranking (WCAG 2.4.11).
- `Cuenta.tsx:97`: el campo `aria-invalid` no tiene `describedby` al error. `Entrar.tsx:78`: «Pedir otro enlace»
  lleva a una vista que no lo ofrece.
- Los enlaces «← Volver» y «Opina» no llegan a 24 o 44 px de alto.
- Opciones dice «luchadores» y que «todo se guarda en el navegador», pero el push va al servidor.

## 6. Consecuencias para el plan

- **Modal de creación:** se necesita antes un componente `Modal` único, con cabecera y cerrar, cuerpo con scroll, pie
  fijo con la acción, el fondo bloqueado, `useId` y una regla de foco inicial.
- **Editor de apariencia:** las opciones dependen del arte nuevo. La tabla de §3 dice qué campos fallan hoy, y la
  paleta tiene que separar las pieles y no colapsar con daltonismo.
- **Fase 1 (motor, shared y servidor):** no depende del look y podría salir antes.

## 7. Decisiones de Kevin (puerta 0.1, 2026-12-13)

- **Mundo:** la Fase 0.2 explora las dos líneas con mocks: al menos una dirección de barrio chileno actual y otra
  que renueve la taberna. Se elige viéndolas.
- **Peleón:** redibujo de fondo: proporciones, complexiones que cambien la silueta, pose con actitud y rasgos que
  funcionen en todas las pieles. Los peleones guardados conservan su `appearance` mediante un mapeo.
- **Fallos de §5:** van en un PR aparte, ya y en paralelo a 0.2. Ese PR no toca el look.
- **Orden:** la Fase 1 de apariencia elegible va después de la Fase 0, como en el plan.
