# CLAUDE.md

Guía para Claude Code (claude.ai/code) al trabajar con el código de este repositorio.

@AGENTS.md

Lo de arriba (reglas de Next.js y proceso ODD) manda. Aquí van los comandos y la arquitectura. Setup,
despliegue y releases: `README.md`. Porqué de cada decisión: `docs/DECISIONS.md`.

## Comandos

```bash
npm run dev                                  # http://localhost:3000
npm run format:check && npm run lint && npm run typecheck && npm test && npm run build   # lo mismo que el CI
npx vitest run src/lib/bracket.test.ts       # un archivo (-t "nombre" para un solo test)
npm run api:types                            # regenera src/lib/api/schema.d.ts desde $API_URL
npm run seed                                 # datos de prueba; solo contra un backend local
```

- `API_URL` sale de `.env.local`; sin ella se usa el backend dev compartido en Render, que tarda 30-50 s
  en despertar. Los scripts no leen `.env.local`: para generar tipos del backend local,
  `API_URL=http://localhost:8000 npm run api:types`; el seed usa `SEED_API_URL` (por defecto, :8000).
- E2E (necesita Docker y `../Backend`): `npm run e2e:api` levanta una API descartable en :8001 y
  `npm run e2e` hace el build y corre Playwright contra ella en :3200. Apagar antes `npm run dev`:
  comparten `.next/`. En Arch: `PLAYWRIGHT_CHROMIUM_PATH=/usr/bin/chromium npm run e2e`.
- Un solo E2E, con el build ya hecho: `npx playwright test e2e/publico.spec.ts --project=celular`
  (el otro proyecto es `pc`).

## Arquitectura

El navegador nunca llama a la API (FastAPI, repo hermano `../Backend`): todo pasa por el servidor de
Next, en Server Components y Server Actions. Las reglas del torneo (podios, ranking, qué se puede hacer
en cada estado) las decide la API; el frontend las muestra y traduce sus errores.

### Dos caminos hacia la API

- **Sitio público** (`src/app/{torneos,categorias,exhibiciones}`): lee solo con las funciones de
  `src/lib/api/public.ts`, que usan `"use cache"` por unos segundos y tags. `LiveRefresh` vuelve a pedir
  la página cada 5 s durante un torneo en curso; los tiempos de `cacheLife` están calculados para eso y
  para no saturar Render, así que no se cambian por separado.
- **Admin** (`src/app/admin/(panel)`): `getAdminApi()` + `adminAttempt()` de `src/lib/session.ts`, sin
  caché. Cada página y cada acción obtiene ahí su cliente, porque esa es la verificación de sesión;
  `src/proxy.ts` es solo un chequeo optimista y el layout no verifica nada. La excepción es el detalle de
  un ranking, que reutiliza las lecturas públicas.

`attempt()` y `adminAttempt()` devuelven `{ ok, data | error }`. En Server Components se usa eso y se
muestra `error.message` con `ErrorNotice`, no `throw`: en producción Next oculta el mensaje de los errores
lanzados.

### Mutaciones

Las Server Actions viven en el `actions.ts` de cada sección y siguen el mismo patrón: validar el
`FormData`, llamar con `adminAttempt`, devolver el error (con lo tecleado, para no perderlo) o invalidar y
llamar a `refresh()`. Toda mutación que se vea en el sitio público debe expirar sus tags
(`src/lib/api/tags.ts`) con `updateTag`: `categoryTag(id)` si se conoce la categoría, `RESULTS_TAG` si
cambia podios o ranking, `PUBLIC_TAG` para lo demás. Un 409 suele significar que otro celular cambió el
dato antes: hay que mostrar el estado real, no reintentar.

### Ciclo del torneo

`draft → registration_open → weigh_in → in_progress → finished`. El estado decide qué pantallas, botones y
lecturas existen: los inscritos son públicos desde `weigh_in` (antes la API responde 403), y las llaves,
podios y ranking existen desde `in_progress`. Una categoría puede no tener llave (Festival o un solo
inscrito): ver `noBracket()` en `src/lib/categories.ts`. Las llaves de exhibición no tienen categoría,
así que los formularios de combate pueden llegar sin `categoryId`.

### Convenciones que cruzan archivos

- La lógica pura va en `src/lib/*.ts` con su `*.test.ts` al lado; los componentes solo la muestran. No hay
  tests de componentes: lo visual se cubre con E2E o a mano.
- Los tipos de la API se importan de `src/lib/api/types.ts`, no de `schema.d.ts`. Las etiquetas de
  `src/lib/labels.ts` son `Record<Enum, string>`: un valor nuevo en la API rompe el typecheck hasta que se
  traduce.
- Con `cacheComponents` activo, leer `params`, cookies o datos sin caché va dentro de un `<Suspense>`. Lo
  usual es una `page.tsx` mínima con el `<Suspense>` y un componente async que carga los datos.
- Las cinco secciones de la barra inferior del admin se renderizan juntas (`admin-sections.tsx`) para
  deslizar entre ellas en el celular; su `page.tsx` solo indica cuál es la actual. El contenido está en
  `*-screen.tsx`.
- Una pantalla nueva que ocupe todo el celular (sin cabecera ni barra inferior) se agrega a
  `src/lib/phone-screens.ts` y usa `TitleBar` para la salida.
- El modo oscuro depende de la clase `dark` en `<html>`; los lados del combate usan los colores `hong`
  (rojo) y `chung` (azul) de `globals.css`.

### Requisitos de producto

- El sitio público nunca muestra datos personales de los atletas: solo nombre y club (hay menores).
- El sitio público se verifica a 390 px; el admin, a 390 px y a 1280 px.
- Toda acción relevante o destructiva pide confirmación, con una excepción a propósito: el primer
  pesaje se guarda sin confirmar, para que pesar sea rápido (el segundo que descalifica sí confirma).
- Los campos numéricos llevan `inputMode`; los enteros usan `DigitsInput` y el peso,
  `DigitsInput kind="one-decimal"` (un decimal, con punto o coma, como la API).
