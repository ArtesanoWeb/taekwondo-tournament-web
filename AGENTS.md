<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Cómo trabajamos (ODD)

Organic Driven Development: el proceso se ajusta al tamaño real del cambio. Basado en el protocolo de
[Gentle-AI](https://github.com/Gentleman-Programming/gentle-ai) y en
[ODD vs SDD](https://www.webreactiva.com/blog/odd-vs-sdd). El porqué está en `docs/DECISIONS.md`.

1. **Autorizar.** Si el pedido es una pregunta o una revisión, se lee y se responde: no se edita nada.
2. **Explorar** el código en proporción al cambio.
3. **Resolver dudas.** Como máximo una pregunta de producto cuando falta una decisión, y un solo
   desafío a una premisa arriesgada.
4. **Clasificar** por entendimiento, riesgo y si se puede retomar, nunca por cantidad de archivos.
   - **Chico:** se retoma con el pedido original más el `git diff` (un bug acotado, un ajuste de UI, un
     refactor mecánico, las correcciones de una revisión). Se hace en línea, sin documento.
   - **Grande:** varias sesiones, esperas externas (por ejemplo, un cambio del backend) o requisitos
     que no se deben perder. Antes de escribir código se crea `docs/tasks/<funcionalidad>.md`
     (plantilla en `docs/tasks/README.md`).
   - Siempre grande, aunque parezca chico: permisos y sesión del admin, datos personales de atletas
     (hay menores), reglas de resultados (pesaje, llaves, podios, ranking) y cambios incompatibles de la
     API.
5. **Registrar** (solo grande): en el documento, las palabras del pedido **literales** (S1, S2…), las
   tareas y el log. Los subagentes reciben la ruta del documento, nunca un resumen.
6. **Implementar** tarea a tarea. Test primero (RED → GREEN → REFACTOR) cuando hay un test ejecutable:
   lógica en `src/lib/*.test.ts`, flujos en `e2e/`. Si no lo hay, decir por qué y verificar a mano
   (captura en celular). Commits de unas 400 líneas cambiadas como máximo.
7. **Cerrar** con lo verificado (format, lint, typecheck, tests, build y E2E en local), lo que falló o
   quedó pendiente, y el siguiente paso.

Además, en este proyecto:

- Git Flow: una rama por issue desde `develop` y un PR hacia `develop`. Se commitea solo cuando el
  usuario lo pide, después de que lo prueba en su navegador; sus correcciones van en la misma rama,
  un commit por tema. `next.config.ts` (túnel de VS Code) no se commitea.
- El E2E no corre en el CI: correrlo en local (`npm run e2e:api` y `npm run e2e`) antes de cada push.
- Texto visible, documentación y commits en español; identificadores y código en inglés.
