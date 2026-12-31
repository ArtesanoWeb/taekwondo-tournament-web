# Mesa de control en el admin (#182)

## Specs

- S1: "habilitar a cada competidor cuando pasa por la mesa de inspección" (pedido de Abel del 2026-11-26,
  punto 1 de 5 de la nota de Notion «El día del evento»)
- S2: "dar un horario estimado a cada combate" (ídem, punto 4)
- S3: "poder cambiar esa planificación (orden, área y hora) durante el evento" (ídem, punto 5)
- S4: "Preparar la mesa de control" (usuario, 2026-12-31)

## Qué permite la API

- Cada área tiene su cola. Un combate pasa de «En cola» a «Llamado a inspección» y a «Listo».
- «Listo» se cumple solo, cuando los dos lados están inspeccionados. Nadie lo marca a mano.
- La mesa de inspección es **una sola para todas las áreas**, y puede haber varios combates llamados a la vez.
- Solo se llama un combate con sus dos atletas definidos y sin rounds.
- Deshacer el llamado borra las dos marcas de inspección.
- Reordenar pide la lista completa de pendientes del área; si alguien cambió la cola en el medio, da 422.
- Pasar un combate a otra área lo manda al final de esa cola y conserva su fase.
- La hora estimada se calcula sola. **Sin hora de inicio, ningún combate tiene hora**, y esa hora ya no se puede
  poner ni cambiar con el torneo en curso. Los minutos por combate solo se cambian en preparación.
- La API no exige inspeccionar antes de anotar.

## Propuesta (pendiente de aprobación)

- **Entrada:** una tarjeta «Mesa de control» arriba en la página del torneo, solo en curso.
- **Pantalla `/admin/torneos/[id]/mesa`**, a pantalla completa en el celular, con una pestaña por área y otra
  de «Inspección». Se actualiza sola cada 5 segundos, como la página pública.
- **Pestaña de un área:** arriba, el combate en curso; debajo, la cola en orden, con número, categoría, ronda,
  atletas, clubes, fase y hora estimada. Los terminados quedan plegados al final.
- **Un botón principal por combate, según su fase:**
  - En cola: «Llamar». Si falta un atleta, dice «Espera a su rival» y no tiene botón.
  - Llamado: muestra quién falta inspeccionar.
  - Listo o en combate: «Anotar», con el mismo formulario de rounds y de «No se presentó» de la categoría.
- **Anotar sin inspección:** se puede, desde «Más», y la confirmación lo avisa.
- **«Más» en cada pendiente:** subir, bajar, poner primero, pasar a otra área y deshacer el llamado. Con botones y
  no arrastrando, que en el celular se dispara sin querer.
- **Pestaña «Inspección»:** los combates llamados de todas las áreas, con el área a la que van y un botón grande
  por atleta (rojo y azul). Al marcar los dos, el combate pasa a «Listo».
- **Confirmación:** en lo que cuesta deshacer: pasar a otra área, deshacer el llamado y guardar un round. Llamar,
  inspeccionar, subir y bajar van directo: se repiten cientos de veces en el día y se deshacen con un toque.
- **Hora de los combates:** una tarjeta en la página del torneo para la hora de inicio y los minutos por combate.
  Al iniciar sin hora, la confirmación avisa que no habrá horas estimadas.

**Fuera de alcance:** los roles de mesa e inspector (por ahora entra el admin), poomsae y corregir un resultado.

## Tasks

- [ ] T1 (S2): tarjeta con la hora de inicio y los minutos por combate; aviso al iniciar sin hora
- [ ] T2 (S1): lógica en `src/lib/control-table.ts`, test primero: separar en curso, pendientes y terminados;
      qué acción toca según la fase; quién falta inspeccionar
- [ ] T3 (S1): pestañas por área con la cola; llamar y deshacer
- [ ] T4 (S1): pestaña «Inspección»
- [ ] T5 (S3): subir, bajar, poner primero y pasar a otra área
- [ ] T6 (S4): anotar desde la mesa, compartiendo el formulario de la categoría
- [ ] T7: E2E de cada parte y verificación a 390 y 1280 px

Un PR para T1; otro para T2 a T4; otro para T5; otro para T6. Cada uno con su E2E.

## Riesgos

- **Producción todavía usa la API 0.10**, sin cola ni fases: no publicar hasta que la nueva esté en producción.
- La API deja poner una final antes que sus semifinales: no rompe nada, pero el combate queda esperando.
- Dos personas en la misma cola: ante un 409 o un 422 se muestra el estado real y se pide repetir.
- El punto 5 del pedido incluye cambiar la hora durante el evento. La API recalcula las horas al reordenar, pero no
  deja mover la hora de inicio: si hace falta, es un cambio del backend.
- Comparte con #180 las fases de `labels.ts` y los tipos de la cola: T2 espera ese PR corto. T1 no.

## Log

- L1 (2026-12-31): "Preparar la mesa de control"
