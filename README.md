# BotBag
BotBag resuelve la necesidad para administradores individuales de Discord al ofrecer un "bolso" donde los bots favoritos se centralizan, se clasifican por categorías o kits temáticos, se documentan con notas personales de configuración y se despliegan en cualquier servidor administrable mediante enlaces OAuth2 generados en un solo clic. 

## Stack tecnológico

| Categoría | Tecnología | Uso |
| --- | --- | --- |
| Lenguaje y tipado | TypeScript | Mantiene contratos estrictos entre las respuestas de Discord, los modelos de Supabase y la interfaz. |
| Frontend | Vue 3 con Composition API y `<script setup>` | Construye el inventario reactivo, el buscador y los modales de gestión. |
| Build y desarrollo | Vite | Proporciona un servidor de desarrollo rápido y empaquetado optimizado. |
| Estilos | Tailwind CSS | Permite crear tarjetas responsivas y estados interactivos para la interfaz del inventario. |
| Persistencia | Supabase (PostgreSQL) | Almacena el catálogo personal de bots, packs y notas de configuración. |
| Seguridad de datos | Row Level Security (RLS) | Restringe a nivel de base de datos el acceso de cada usuario a sus propios registros. |
| Autenticación | Supabase Auth con Discord OAuth2 | Gestiona el inicio de sesión y solicita los scopes `identify` y `guilds`. |
| Integración con Discord | Discord Developer Portal y REST API | Proporciona credenciales OAuth2, servidores administrables mediante `GET /users/@me/guilds` y metadatos de bots mediante `GET /applications/{id}/rpc`. |
| Entorno de desarrollo | Visual Studio Code y GitHub Copilot | Herramientas de codificación y asistencia para el desarrollo del proyecto. |

## Guardar y editar bots

Con la sesión de Discord iniciada, selecciona **Agregar bot**, ingresa el ID de aplicación o un enlace OAuth2 de Discord y solicita la previsualización. Revisa los metadatos, elige una categoría, añade etiquetas separadas por comas y notas personales antes de guardar. Para modificar un registro existente, usa **Editar** en su tarjeta.

La base de datos impone unicidad por usuario e ID de aplicación. Si PostgreSQL devuelve el error `23505`, la interfaz muestra **Bot ya registrado** y conserva el formulario para corregirlo.

La búsqueda del inventario encuentra coincidencias en nombre, descripción, categoría, notas y etiquetas. Los filtros de categoría y pack se pueden combinar con la búsqueda y entre sí.

Al iniciar sesión con Discord (scope `guilds`), el selector de la cabecera carga los servidores donde tienes permisos de administración. Selecciona uno y pulsa **Invitar** en la tarjeta del bot: BotBag abre Discord en una pestaña nueva con los permisos guardados y el servidor de destino bloqueado.

## Packs y despliegue secuencial

Abre **Mis packs**, crea un pack con nombre y selecciona al menos dos bots. La creación del pack y sus relaciones se ejecuta en una transacción con RLS; se conserva el orden de selección. En el detalle, cada bot tiene su propio botón **Invitar**, que usa el servidor seleccionado en la cabecera.

## Aplicar cambios de esquema de Supabase

Con el proyecto vinculado en la CLI, aplica las migraciones pendientes desde `frontend/`:

```sh
npx supabase db push --remote
npx supabase migration list --remote
```

La primera instrucción aplica solo las migraciones pendientes; la segunda permite confirmar que los archivos locales coinciden con el historial remoto. La migración [20261223001611_add_bot_tags.sql](./frontend/supabase/migrations/20261223001611_add_bot_tags.sql) agrega las etiquetas persistentes a `bots`.
