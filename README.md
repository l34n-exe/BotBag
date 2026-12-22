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

Con la sesión de Discord iniciada, selecciona **Agregar bot**, ingresa el ID de aplicación o un enlace OAuth2 de Discord y solicita la previsualización. Revisa los metadatos, elige una categoría y añade notas personales antes de guardar. Para modificar un registro existente, usa **Editar** en su tarjeta.

La base de datos impone unicidad por usuario e ID de aplicación. Si PostgreSQL devuelve el error `23505`, la interfaz muestra **Bot ya registrado** y conserva el formulario para corregirlo.

Al iniciar sesión con Discord (scope `guilds`), el selector de la cabecera carga los servidores donde tienes permisos de administración. Selecciona uno y pulsa **Invitar** en la tarjeta del bot: BotBag abre Discord en una pestaña nueva con los permisos guardados y el servidor de destino bloqueado. La migración `add_bot_permissions` añade el campo decimal de permisos al catálogo. Como BotBag usa Supabase remoto, aplícala al proyecto vinculado con `cd frontend && npx supabase db push --remote`.
