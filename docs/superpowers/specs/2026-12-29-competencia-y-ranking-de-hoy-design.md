# Competencia por puntos y ranking de hoy, separados

**Por qué:** la competencia tiene sus reglas y sus premios; el ranking solo cuenta quién gana más. Decidido por Kevin el
2026-12-29. Las reglas de los puntos son las de `2026-12-23-premios-competencia-design.md` y no cambian.

| | Competencia (`/competencia`) | Ranking de hoy (`/ranking/hoy`) |
| --- | --- | --- |
| Ordena por | puntos, con el +2 por el podio | victorias; si empatan, menos derrotas; luego el más veterano |
| Cuenta | 6 ataques y el gratis, una victoria por rival | todas las peleas, también las defensas |
| Tablas | una por tramo, dos peleones por persona | una sola, sin tope |
| Premios | cintas, podios, logros y aviso de ayer | ninguno |

- En «Jugar»: Mis peleones, Competencia y Ranking (pestañas Hoy / Histórico, en `/ranking`).
- La portada sigue con la competencia. Los bots no salen en el ranking; ganarles sí cuenta.
- `GET /api/ranking/hoy`: 50 filas y la mejor de quien pregunta, aunque no quepa.

**Enfoques:** sacar las dos tablas de `tablasDelDia` se descartó, porque ya no cuentan las mismas peleas. El ranking es una
consulta aparte, como el histórico.

**Después:** más rankings («Los más buscados hoy», «Los que nadie baja») y deslizar entre ellos; destacar al primero del
histórico, con distintivo y gorro; y revisar los premios.

**Al desplegar:** recién pasada la medianoche, con el día anterior ya cerrado (`DiaCerrado`). Novedades fechadas el 2026-12-30.
