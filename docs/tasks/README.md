# Documentos de funcionalidades grandes (ODD)

Una funcionalidad grande (ver «Cómo trabajamos» en `AGENTS.md`) tiene un solo documento aquí,
`docs/tasks/<funcionalidad>.md`, creado antes de escribir código. Sirve para retomarla en otra
sesión sin perder lo que se pidió. Los cambios chicos no llevan documento.

Reglas:

- **Specs**: las palabras del pedido, **literales** y entre comillas, una por línea (S1, S2…). Si
  algo se decide después, se agrega como una S nueva; no se reescriben las anteriores.
- **Tasks**: una línea por tarea, con las S que cumple y el commit que la cierra.
- **Log**: L1 es el pedido original sin tocar; después, una línea por cambio de rumbo, decisión o
  espera externa, con su fecha.
- A un subagente se le pasa la ruta de este documento, no un resumen.
- Cuando el issue se cierra, el documento queda como registro; no se borra.

## Plantilla

```markdown
# <Funcionalidad> (#<issue>)

## Specs

- S1: "<palabras literales del pedido>"
- S2: "<…>"

## Tasks

- [ ] T1 (S1): <qué se hace> — <commit>
- [ ] T2 (S1, S2): <…>

## Log

- L1 (<fecha>): "<pedido original, sin tocar>"
- L2 (<fecha>): <decisión, cambio o espera externa>
```
