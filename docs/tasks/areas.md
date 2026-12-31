# Áreas de competición en el admin (#176)

## Specs

- S1: "definir cuántas áreas de competición tiene el torneo y a qué área va cada combate" (pedido de
  Abel del 2026-11-26, según la nota de Notion «El día del evento»; es el punto 3 de 5)
- S2: "Preparar las áreas" (usuario, 2026-12-31)

## Qué permite la API (0.11.0)

- Un torneo nace con «Área 1» y «Área 2». Se crean, editan y borran en cualquier estado del torneo.
- Lo que se asigna es la **categoría**, no el combate: cada categoría pelea entera en su área.
- Se asigna por división de edad, género o modalidad, o por categorías sueltas; no las dos cosas a la vez.
- Las categorías sin área se reparten solas al iniciar.
- Con el torneo en curso, reasignar manda los combates pendientes al final de la cola de la otra área.
- Borrar un área pasa sus combates pendientes al área con menos carga. Da 409 si es la única o si tiene
  un combate en curso.

## Propuesta (aprobada)

- **Entrada:** una tarjeta «Áreas» en la página del torneo, junto a la de estructura, hasta que finaliza.
  Dice cuántas áreas hay y cuántas categorías siguen sin área.
- **Pantalla `/admin/torneos/[id]/areas`**, a pantalla completa en el celular, con dos partes:
  1. **Áreas:** lista con color, nombre y cantidad de categorías. Crear y editar en un diálogo; borrar
     con confirmación que explica a dónde van sus combates.
  2. **Reparto:** una fila por división de edad y género («Cadete · Femenino») con un selector de área.
     Si sus categorías están en áreas distintas, dice «Varias áreas». Al abrir la fila se ven sus
     categorías y se cambia una suelta.
- **Colores:** una paleta fija, sin rojo ni azul, que ya son los lados del combate. Si un área ya trae
  otro color, se respeta.
- **Confirmación:** al reasignar con el torneo en curso, porque mueve combates al final de otra cola. Antes
  de iniciar se guarda directo, porque no mueve nada.
- **Festival y poomsae no aparecen en el reparto:** no entran en la cola. Se dice en la pantalla.

**Fuera de alcance:** la cola, llamar e inspeccionar, y las horas estimadas. Van en sus propios issues.

## Tasks

- [x] T1 (S1): lógica en `src/lib/areas.ts`, test primero: agrupar por división y género, detectar «Varias
      áreas», contar las que no tienen área y dejar fuera Festival y poomsae — 4e2bc71
- [x] T2 (S1): pantalla y tarjeta de entrada; crear, editar y borrar áreas — fa90c69
- [x] T3 (S1): reparto por división de edad y género — e7e0c2f
- [x] T4 (S1): cambiar el área de una categoría suelta — e7e0c2f
- [x] T5: E2E en `e2e/admin.spec.ts` y verificación a 390 y 1280 px — e7e0c2f

T1 y T2 van en un PR; T3 a T5, en otro.

## Riesgos

- **Producción todavía usa la API 0.10**, que no tiene áreas. Se puede integrar en `develop`, pero no publicar
  una versión hasta que la API nueva esté en producción.
- La categoría no trae el id de su división de edad: hay que cruzarla con la estructura del torneo.

## Log

- L1 (2026-12-31): "Preparar las áreas"
- L2 (2026-12-31): el agente web lleva las áreas; el de VS Code, la pantalla pública y «Mis combates».
- L3 (2026-12-31): "Apruebo las áreas". La rama sale de la de #174 (tipos de la API) para no esperar su merge.
- L4 (2026-12-31): el agente web corre el E2E en la nube, con el backend `dev` sin Docker (SQLite y seed).
- L5 (2026-12-31): con una API sin áreas (404) la tarjeta no se muestra, así que no rompe la 0.10.
- L6 (2026-12-31): "Seguir con el reparto". El selector no usa `action` en su formulario: React lo resetea al
  terminar y volvía a mostrar el área anterior, aunque la nueva ya estuviera guardada. Lo encontró el E2E.
