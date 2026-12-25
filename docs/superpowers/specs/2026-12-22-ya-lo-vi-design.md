# «Ya lo vi» en «Mientras no estabas»

Aprobado por Kevin el 2026-12-22.

**Intencion:** poder quitar la seccion de la portada una vez leida, hasta que lleguen ataques nuevos.

**Comportamiento**
- Boton «Ya lo vi» en la cabecera de la seccion. La quita entera, tambien lo que hay tras «Ver mas». Sin confirmacion: las peleas siguen en el historial.
- Reaparece solo con ataques posteriores al descarte. Se descarta hasta el `hasta` mostrado, no hasta «ahora»: lo que entre mientras se mira no se pierde.
- Vale en todos los dispositivos del guardian. Sin pulsar nada, todo sigue igual.
- Los rivales con revancha pendiente dejan de excluirse de las recomendadas.
- El modal «Mientras no estabas» es independiente: cerrarlo no quita la seccion.

**Enfoques**
- Elegido: `Keeper.peleasDescartadasHasta`, fecha en el servidor, nula por defecto, que solo avanza.
- En el navegador: sin migracion, pero reapareceria en otro dispositivo.
- Reutilizar `peleasVistasHasta`: se actualiza al mostrar la seccion, asi que desapareceria sin pulsar nada.

**Fuera:** descartar ataques de uno en uno, deshacer, cambiar el modal.

**A criterio de quien lo haga:** foco tras quitar la seccion, y que hacer si falla la red (que la seccion no se pierda en silencio).
