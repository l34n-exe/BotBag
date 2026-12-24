# BotBag

BotBag es un inventario privado para que administradores de Discord guarden sus bots favoritos, los organicen por categorías y packs, documenten notas de configuración y los inviten a servidores administrables.

## Stack y diseño

- **Vue 3, TypeScript y Vite:** interfaz reactiva y empaquetado del frontend.
- **CSS:** componentes visuales y diseño adaptable a escritorio y móvil.
- **Supabase Auth y PostgreSQL:** autenticación con Discord y persistencia.
- **Row Level Security (RLS):** limita el acceso a los registros de cada usuario.
- **Discord API:** consulta metadatos de bots y servidores autorizados para administrar.

Las operaciones de dominio están separadas en `src/features`, `src/services` y `src/composables`. Los filtros y validaciones se mantienen como funciones comprobables; las operaciones de packs usan una función RPC de PostgreSQL para guardar el pack y sus bots en una sola transacción, conservando el orden elegido.

## Requisitos

- Node.js `>=22.18.0` (la versión configurada para CI es Node 22).
- npm 10 o compatible.
- Docker Desktop o Docker Engine activo para las pruebas de integración de base de datos.
- Un proyecto Supabase y una aplicación OAuth2 de Discord para ejecutar la autenticación y las operaciones remotas.

## Instalación desde un clon limpio

```sh
git clone https://github.com/l34n-exe/BotBag.git
cd BotBag/frontend
npm ci
cp .env.example .env.local
```

Edita `frontend/.env.local` y asigna las credenciales de tu propio proyecto:

| Variable                        | Descripción                                                                              |
| ------------------------------- | ---------------------------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`             | URL del proyecto Supabase.                                                               |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Clave publicable (anon) de Supabase. Nunca uses una clave `service_role` en el frontend. |

`.env.local` está excluido de Git. `.env.example` contiene solo valores de muestra; no permite conectarse a un proyecto real.

### Configuración inicial de Supabase y Discord

1. En Supabase, habilita Discord como proveedor de autenticación y configura el Client ID y Client Secret de tu aplicación.
2. En Discord Developer Portal, registra como OAuth2 Redirect URL la callback que indica Supabase: `https://<project-ref>.supabase.co/auth/v1/callback`.
3. En Supabase Auth, configura `http://localhost:5173` como Site URL y agrégala a las URLs de redirección permitidas para desarrollo.
4. Desde `frontend/`, inicia sesión y vincula la CLI con tu proyecto:

   ```sh
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push --remote
   npx supabase migration list --remote
   ```

   `db push` aplica las migraciones locales pendientes. `migration list` permite comprobar el estado del historial remoto. La CLI requiere acceso al proyecto; no es necesaria para ejecutar las pruebas unitarias.

5. Inicia la aplicación desde `frontend/`:

   ```sh
   npm run dev
   ```

   Abre la URL que informa Vite (por defecto `http://localhost:5173`).

## Uso y comandos

Ejecuta estos comandos desde `frontend/`:

| Comando                | Propósito                                                         |
| ---------------------- | ----------------------------------------------------------------- |
| `npm run dev`          | Servidor de desarrollo.                                           |
| `npm test`             | Suite automatizada con el test runner integrado de Node.js.       |
| `npm run db:start`     | Inicia el stack local de Supabase en Docker y aplica migraciones. |
| `npm run test:db`      | Ejecuta pruebas pgTAP de packs y políticas RLS en la base local.  |
| `npm run db:stop`      | Detiene los servicios Supabase locales.                           |
| `npm run lint`         | ESLint para TypeScript, JavaScript y componentes Vue.             |
| `npm run format:check` | Verifica formato con Prettier sin modificar archivos.             |
| `npm run build`        | Comprueba tipos y genera el bundle de producción.                 |
| `npm run preview`      | Sirve localmente el bundle ya generado.                           |

### Funcionalidades y validación

| Flujo                     | Comportamiento                                                                                            | Validación automatizada                                                                                |
| ------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Inventario                | Previsualiza bots por ID/enlace OAuth2, guarda metadatos, categoría, etiquetas y notas; evita duplicados. | Parseo de entradas, respuesta de metadatos y traducción de errores de guardado.                        |
| Búsqueda                  | Filtra por nombre, descripción, categoría, notas y etiquetas; combina categoría y pertenencia a packs.    | Casos de búsqueda, filtros combinados, limpieza y deduplicación de etiquetas.                          |
| Servidores e invitaciones | Filtra servidores con permisos de administración y genera enlaces OAuth2 con destino y permisos.          | Permisos válidos/insuficientes, datos malformados, token vencido y parámetros de invitación inválidos. |
| Packs                     | Exige nombre y al menos dos bots únicos; persiste la selección en orden y muestra invitación individual.  | Validaciones unitarias y pruebas pgTAP de transacción, orden y errores por bots ajenos.                |
| Aislamiento RLS           | Limita lecturas, modificaciones y eliminaciones al propietario; restringe la RPC a usuarios autenticados. | Pruebas pgTAP con dos usuarios autenticados y un usuario anónimo sobre las tablas reales.              |

Las pruebas de frontend usan respuestas HTTP controladas y cubren casos exitosos y límites sin depender de credenciales externas. Las pruebas de base de datos aplican las migraciones a un Supabase local y verifican RLS/RPC sobre PostgreSQL; no requieren enlazar ni modificar el proyecto remoto. La autenticación Discord real y las llamadas a Discord deben verificarse con la configuración del proyecto.

La suite pgTAP contiene 21 aserciones sobre el RPC, atomicidad, orden de bots, validaciones, aislamiento entre dos propietarios y permisos anónimos. Se ejecutó el archivo contra PostgreSQL local después de aplicar todas las migraciones; las 21 aserciones resultaron `ok`.

## Decisiones de Diseño Asistidas

La IA (GitHub Copilot) se usó como herramienta de apoyo para iterar el estilo visual a partir de referencias, retirar restos de plantilla y consolidar documentación y controles de calidad. La arquitectura funcional del repositorio mantiene los límites observables en el código: lógica de dominio en funciones y servicios, acceso a datos detrás de Supabase y aislamiento por RLS; la creación de packs se delega a una RPC transaccional.

Ejemplos concretos de decisiones durante este cierre:

- **Aceptada:** retirar la migración vacía `20261221170000_add_catalog_owner_policies.sql`. La migración principal de catálogo ya habilita RLS y crea las políticas de propietario para `bots`, `packs` y `pack_bots`; mantener otra migración sin SQL no cambiaba la seguridad y generaba ruido en `db push`.
- **Modificada:** corregir el resultado documentado de `npm test` a 21 tests reales, en vez de contar el archivo de test vacío que Node detectaba como un subtest adicional. El archivo no contenía aserciones; tras quitarlo, la suite da 21 aprobados. Las 21 aserciones pgTAP son un conteo separado, no deben sumarse ni confundirse con los tests de frontend.
- **Descartada:** reescribir con rebase los mensajes históricos con typos. Esos commits ya están publicados en `origin/main`; cambiarlos reescribiría historial compartido y exigiría coordinar un push forzado, un costo innecesario para esta limpieza.

Las sugerencias se contrastaron con el código existente y se conservaron tras ejecutar lint, formato, pruebas y compilación. El rediseño visual también se comprobó en una vista local de escritorio y móvil. La IA no sustituye la configuración de credenciales, la revisión de permisos en el proyecto desplegado ni la decisión final de quien mantiene el repositorio.

El historial previo se conserva intacto; no se reescriben mensajes de commits ya publicados ni se atribuye retroactivamente su autoría.

## Evidencia de calidad

Ejecutado desde `frontend/` con Node.js 22.24.0 y npm 10.9.9:

```text
$ npm run lint
> frontend@0.0.0 lint
> eslint .
```

ESLint terminó con código 0 y sin diagnósticos.

```text
$ npm run format:check
> frontend@0.0.0 format:check
> prettier --check "src/**/*.{css,mjs,ts,vue}" "*.{html,js,json,ts}" "package-lock.json" ".vscode/*.json" "supabase/config.jsonc" "../README.md"
Checking formatting...
All matched files use Prettier code style!
```

```text
$ npm test
1..21
# tests 21
# suites 0
# pass 21
# fail 0
# cancelled 0
# skipped 0
# todo 0
```

Las pruebas pgTAP se ejecutan con Docker activo:

```sh
npm run db:start
npm run test:db
npm run db:stop
```

Resumen de la ejecución local de `packs_rls_test.sql`:

```text
TAP plan: 1..21
Assertions: 21 passed, 0 failed.
```

El workflow `.github/workflows/quality.yml` repite instalación limpia, lint, formato, pruebas unitarias, pruebas pgTAP y build en GitHub Actions para cada push y pull request. La compilación de producción también se verifica con `npm run build`.
